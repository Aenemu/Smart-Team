// Keep raw text and arbitrary operation names out of receipts.
const noteErrors={changed:'CONFLICT',full:'LIMIT',missing:'MISSING',invalid:'FORMAT'}
function takeNoteResult(role) {
  const issue=role.stNoteIssue, result=role.stNoteResult
  const operation=role.stNoteOperation || result
  delete role.stNoteOperation
  delete role.stNoteIssue
  delete role.stNoteResult
  if(!issue && !result)return
  const op=['ADD','SET','CLEAR','UNDO','EDIT','DELETE'].includes(operation)?operation:'UNKNOWN'
  const status=issue ? (Object.hasOwn(noteErrors,issue)?noteErrors[issue]:'FORMAT') :
    result==='SAME'?'SAME':'OK'
  return '<ST_RESULT:'+op+':'+status+'>'
}
function noteFeedbackCode(text) {
  if(stIsQuiet(text))return ''
  const match=/^<ST_FEEDBACK:(CONFLICT|LIMIT|MISSING|FORMAT|OTHER)>$/.exec(text.trim())
  return match ? match[1] : 'OTHER'
}
async function showNoteFault(deps,role,code,operation) {
  if(!code)return
  const labels={CONFLICT:'版本衝突',LIMIT:'容量超限',MISSING:'缺少資料',FORMAT:'格式錯誤',OTHER:'其他故障或回執格式無效',FAILED:'未能確認操作結果'}
  const site=role.modelSource==='external'?'外部智能體':role.name
  await recordNoteFault(role,operation,code)
  await deps.sendError(site+' · 備忘錄回報：'+labels[code])
}
function prepareNoteReceipt(deps,db,chat,role,id) {
  const result=takeNoteResult(role)
  if(!result)return
  const frame=deps.runtimeFrames.getByRole(chat.id,role.id)
  const source=db.messagesById[id]
  const attempt=deps.newId('attempt')
  role.stPending={feedback:true,noteOp:result.split(":")[1],message:id,attempt}
  role.replyAttemptId=attempt
  role.lastPromptMessageId=id
  role.status='thinking'
  role.updatedAt=deps.now()
  source.deliveryStatus[role.id]='pending'
  refreshDeliveryStatus(source)
  return {roleId:role.id,chatSite:role.chatSite,tabId:frame?.tabId,frameId:frame?.frameId,
    message:{type:'TEAM_SEND_PROMPT',chatId:chat.id,roleId:role.id,messageId:id,replyAttemptId:attempt,
      noteReceipt:true,content:result+'\n#ST'+otQuietToken(attempt).slice(7)}}
}
function isPrivateFrame(deps,role,chat,request,sender) {
  const frame=deps.runtimeFrames.getByRole(chat.id,role.id)
  return !!frame?.ready && frame.tabId===sender.tab?.id && frame.frameId===sender.frameId &&
    !rr(role) && !!request.replyAttemptId && role.replyAttemptId===request.replyAttemptId
}
async function externalNoteReceipt(deps,client,delivery,result,signal) {
  const role={modelSource:'external'}
  let code
  try {
    // Each external request is stateless. Supply only the corresponding response token.
    const status=result.slice(0,-1).split(':').at(-1)
    const token=['OK','SAME'].includes(status)?'<ST_QUIET>':'<ST_FEEDBACK:'+status+'>'
    const input={model:delivery.model,prompt:result+'\nReply only '+token,abortSignal:signal}
    let text=''
    if(typeof client.complete==='function') text=(await client.complete(input)).content
    else for await(const chunk of abortableChunks(client.stream(input),signal)) text+=chunk
    code=noteFeedbackCode(text)
  } catch { code='FAILED' }
  if(!signal.aborted) await showNoteFault(deps,role,code,result.split(":")[1]).catch(()=>{})
}
