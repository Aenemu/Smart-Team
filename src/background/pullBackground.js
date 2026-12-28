async function otCollect(request,sender){
  if(sender.url?.split(/[?#]/)[0]!==extensionApi.runtime.getURL('team.html'))return {ok:false}
  const read=request.pageView ? loadRecentStore : loadStore
  const before=await read()
  const stages={}
  let updated=false
  await Promise.all(Object.values(before.rolesById).map(async role=>{
    const {id:roleId,chatId,lastPromptMessageId:messageId,replyAttemptId}=role
    if(role.modelSource==='external'||!messageId||!replyAttemptId||role.status==='stopped')return
    const chat=before.chatsById[chatId]
    if(!chat||Qr(before,chat,role,messageId,replyAttemptId))return
    const binding=frameRegistry.getByRole(chatId,roleId)
    if(!binding?.ready||binding.tabId!==(sender.tab?.id??request.hostTabId)){stages[roleId]='binding';return}
    const ids={roleId,chatId,messageId,replyAttemptId}
    let timer
    try{
      const data=await Promise.race([
        sendRoleMessage(binding.tabId,binding.frameId,{type:'OT_READ_TURN',...ids,marker:otQuietToken(replyAttemptId)}),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(null),3000)})
      ])
      stages[roleId]=data?.stage||'frame'
      if(data?.stage!=='done'||!data.content||Object.keys(ids).some(k=>data[k]!==ids[k]))return
      if(frameRegistry.getByRole(chatId,roleId)?.frameId!==binding.frameId)return
      const result=await routeMessage({type:'TEAM_ROLE_REPLY',...ids,content:data.content,conversationId:data.conversationId,conversationUrl:data.conversationUrl},{...sender,frameId:binding.frameId,tab:{id:binding.tabId}})
      if(!result?.ok||result.ignored)stages[roleId]='changed'
      else { updated=true; sendRoleMessage(binding.tabId,binding.frameId,{type:'OT_TURN_COMMITTED',...ids}).catch(()=>{}) }
    }catch{stages[roleId]='frame'}finally{clearTimeout(timer)}
  }))
  if(await settleInterruptedSeats(before,stages))updated=true
  return {ok:true,store:updated ? await read() : before,stages}
}

// A resumed page may have no content-script session. First try to collect an existing
// answer. After five minutes of inactivity, release that seat without replaying it.
function interruptedSeats(store,stages,now){
  const lost=[]
  for(const role of Object.values(store.rolesById)){
    const id=role.lastPromptMessageId
    const msg=store.messagesById[id]
    if(!id||!role.replyAttemptId||!msg||msg.orchestrationRunId||msg.orchestrationKind||
       !['pending','sent'].includes(msg.deliveryStatus?.[role.id])||
       !(now-role.updatedAt>=300000))continue
    const stage=stages[role.id]
    if(role.modelSource==='external'){
      if(replyOrderServices.externalModelRuns.active(role.chatId,role.id,role.replyAttemptId))continue
    }else if(!['binding','frame','baseline','different','confirm','missing','unchanged','count','answer','read','changed'].includes(stage))continue
    lost.push({chatId:role.chatId,roleId:role.id,id,attempt:role.replyAttemptId,updated:role.updatedAt})
  }
  return lost
}
async function settleInterruptedSeats(before,stages){
  const now=replyOrderServices.now()
  const lost=interruptedSeats(before,stages,now)
  if(!lost.length)return false
  const {result}=await mutateStore(db=>{
    const done=[]
    for(const seat of lost){
      const role=db.rolesById[seat.roleId],chat=db.chatsById[seat.chatId]
      if(!role||!chat||role.updatedAt!==seat.updated||role.replyAttemptId!==seat.attempt||
         Qr(db,chat,role,seat.id,seat.attempt))continue
      const msg=db.messagesById[seat.id]
      if(role.modelSource==='external'){
        if(replyOrderServices.externalModelRuns.active(role.chatId,role.id,role.replyAttemptId))continue
        const partial=findPendingAssistantAfterPrompt(db,chat,role,seat.id)
        if(partial){partial.status='error';partial.content||='回覆中斷，請確認後再試。'}
      }
      const receipt=role.stPending?.feedback
      msg.deliveryStatus[role.id]=receipt?'received':'error'
      refreshDeliveryStatus(msg)
      done.push({...seat,role,op:role.stPending?.noteOp})
      delete role.stPending
      delete role.lastPromptMessageId
      delete role.replyAttemptId
      delete role.stSession
      role.status=receipt?'ready':'error'
      chat.status=replyOrderServices.getChatStatusFromRoles(db,chat)
      role.updatedAt=chat.updatedAt=now
    }
    return done
  })
  for(const seat of result){
    logTeamEvent(seat.role,'interrupted')
    await replyOrderServices.promptDeliveryLimiter?.complete(seat.chatId,seat.id,seat.roleId)
    if(seat.op)await showNoteFault(replyOrderServices,seat.role,'FAILED',seat.op)
  }
  return !!result.length
}
