// A note lookup continues the same seat. Only the bound frame receives the note.
function stReadRequest(text) {
  const input=text.trimEnd()
  const start=input.lastIndexOf('\n')+1
  const line=input.slice(start)
  if(/^(?: {4}| {0,3}\t)/.test(line))return null
  const body=input.slice(0,start).trimEnd()
  const raw=line.replace(/^[\s\u200b\u2060]+|[\s\u200b\u2060]+$/g,'')
    .replace(/^(?:<|&lt;)ST_MEMO:(READ|SEARCH:[^<>\r\n]+?)(?:>|&gt;)$/,'<ST_MEMO:$1>')
    .replace(/^<ST_MEMO:READ[\u200b\u2060\ufeff]+>$/,'<ST_MEMO:READ>')
  const read=raw==='<ST_MEMO:READ>'||(!body&&raw==='ST_MEMO:READ')
  const keyword=/^<ST_MEMO:SEARCH:([^<>\r\n]+)>$/.exec(raw)?.[1].trim()
  if(!read&&!keyword)return null
  if(body){
    const prefix=stMemoLine(body)
    if(prefix.inFence||prefix.invalid||prefix.note||prefix.body!==body||
       /^\s*(?:<|&lt;)?ST[_:](?:SEND:|QUIET\b|DEFER\b|RESULT:|FEEDBACK:)/mi.test(body))return null
  }
  return read?{op:'READ',body}:{op:'SEARCH',keyword,body}
}
function prepareNoteRead(deps,db,chat,role,request,sender,query) {
  const source=db.messagesById[request.messageId]
  const frame=deps.runtimeFrames.getByRole(chat.id,role.id)
  const pending=role.stPending
  if (!source || !pending || !frame?.ready || frame.tabId!==sender.tab?.id || frame.frameId!==sender.frameId ||
      rr(role) || !request.replyAttemptId || pending?.attempt!==request.replyAttemptId ||
      pending.message!==source?.id || pending.receipt?.owner!==stOwner(db,role) ||
      source.orchestrationRunId || source.orchestrationKind) return {ignored:true,reason:'note-source-mismatch'}
  if (pending.read) return null
  const note=stNote(db,role)
  const attempt=deps.newId('attempt')
  const rows=noteRows(note,query.keyword)
  const result='<ST_RESULT:'+query.op+':'+(Object.keys(rows).length?'OK>\n'+JSON.stringify(rows):'EMPTY>')
  const content=result+'\n#ST'+otQuietToken(attempt).slice(7)
  role.stPending={...pending,attempt,read:true,noteOp:query.op,receipt:{...pending.receipt,version:note.version}}
  role.replyAttemptId=attempt
  role.updatedAt=deps.now()
  source.deliveryStatus[role.id]='pending'
  refreshDeliveryStatus(source)
  return {lookup:{roleId:role.id,tabId:frame.tabId,frameId:frame.frameId,chatSite:role.chatSite,
    message:{type:'TEAM_SEND_PROMPT',chatId:chat.id,roleId:role.id,messageId:source.id,replyAttemptId:attempt,content}}}
}
async function deliverPrivatePrompt(deps,plan,reply) {
  const {chatId,roleId,messageId,replyAttemptId}=plan.message
  try {
    const frame=deps.runtimeFrames.getByRole(chatId,roleId)
    if(!frame?.ready || frame.tabId!==plan.tabId || frame.frameId!==plan.frameId) throw Error('binding changed')
    // Keep the existing limiter slot. Never retry private data on a replacement frame.
    await deps.sendPrompt(plan)
    const store=await loadRecentStore()
    logTeamEvent(store.rolesById[roleId],plan.message.noteReceipt?"receipt":"lookup")
    return {ok:true,lookup:true,message:reply,store}
  } catch (err) {
    const {store,result}=await mutateStore(db=>{
      const role=db.rolesById[roleId],chat=db.chatsById[chatId],msg=db.messagesById[messageId]
      if(!role||!chat||!msg||Qr(db,chat,role,messageId,replyAttemptId)) return false
      if(composerFailure(err?.message)){
        finishComposerFailure(deps,db,chat,role,messageId,err.message,deps.now())
        return 'composer'
      }
      msg.deliveryStatus[roleId]='error'
      refreshDeliveryStatus(msg)
      role.status=plan.message.noteReceipt?'ready':'error'
      delete role.stPending
      delete role.replyAttemptId
      delete role.lastPromptMessageId
      chat.status=deps.getChatStatusFromRoles(db,chat)
      return true
    })
    if(result){
      logTeamEvent(store.rolesById[roleId],"error")
      await deps.promptDeliveryLimiter?.complete(chatId,messageId,roleId)
      await deps.broadcastStoreUpdated(store)
      if(result!=='composer')await deps.sendError(plan.message.noteReceipt?'備忘錄操作已處理，但回執未送達。':'備忘錄查閱未送達，請確認原始對話視窗。')
    }
    return {ok:true,lookup:true,message:reply,store}
  }
}
