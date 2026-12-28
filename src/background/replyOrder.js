function cancelQueuedReplies(store, chat) {
  const wave = chat.otWave
  const message = store.messagesById[wave.messageId]
  // A deferred member can already have a completed delivery in this round.
  if (message?.deliveryStatus && !wave.second) {
    for (const group of wave.groups.slice(wave.index+1)) {
      for (const id of group.ids) {
        if (message.deliveryStatus[id] === 'pending') delete message.deliveryStatus[id]
      }
    }
    refreshDeliveryStatus(message)
  }
  delete chat.otWave
}

let replyOrderServices
function createReplyHandlers(e){
  e.externalModelRuns=createExternalModelRunRegistry()
  replyOrderServices=e
  return [...createMessageHandlers(e),{type:'OT_SET_ORDER',handler:async req=>{
    const {store}=await mutateStore(db=>{
      const chat=requireStoredChat(db,req.chatId)
      if(req.cancelId&&req.cancelId===chat.otWave?.messageId){
        cancelQueuedReplies(db,chat)
        chat.status=e.getChatStatusFromRoles(db,chat)
      }
      if(typeof req.auto==='boolean'){
        if(req.auto!==chat.autoChat)for(const id of chat.roleIds)if(db.rolesById[id])delete db.rolesById[id].stSession
        chat.autoChat=req.auto
      }
      if(Number.isInteger(req.limit))chat.autoLimit=Math.max(2,Math.min(10,req.limit))
      if(typeof req.random==='boolean')chat.randomReplies=req.random
      if(typeof req.publisherId==='string'){
        if(req.publisherId&&!chat.roleIds.includes(req.publisherId))throw Error('請重新選擇本群成員')
        chat.publisherId=req.publisherId
      }
      if(typeof req.supplement==='boolean')chat.supplementReplies=req.supplement
    })
    await e.broadcastStoreUpdated(store)
    return {ok:true,store}
  }}]
}
async function advanceReadyChats(state){
  const e=replyOrderServices
  while(state){
    const chat=Object.values(state.chatsById).find(c=>replyGroupFinished(state,c))
    if(!chat)break
    const {store,result}=await mutateStore(db=>{
      const current=db.chatsById[chat.id]
      if(!current||current.otWave?.messageId!==chat.otWave.messageId||!replyGroupFinished(db,current))return
      return advanceReplySchedule(db,current,e)
    })
    state=store
    await e.broadcastStoreUpdated(store)
    if(result){
      await Promise.all([sendPromptDeliveries(e,chat.id,result.messageId,result.sites),
        ...result.external.map(plan=>sendExternalModelDelivery(e,e.externalModelClient,e.externalModelRuns,plan))])
      state=await loadStore()
    }
  }
  return state
}
async function routeMessage(req,sender){
  const empty=req.type==='TEAM_ROLE_REPLY'&&req.messageId&&req.replyAttemptId&&
    !readReplyImageSources(req.images).length&&typeof req.content==='string'&&
    !req.content.replace(/[\s\u200b\u2060\ufeff]/g,'')
  if(empty)req={...req,type:'TEAM_ROLE_ERROR',reason:'網頁回覆擷取為空，請核對原始視窗後重試。'}
  const res=await otRoute(req,sender)
  const role=res?.store?.rolesById?.[req.roleId]
  if(role && res.ok && !res.lookup){
    if(req.type==='TEAM_SEND_ACK' && !res.ignored)logTeamEvent(role,'sent')
    if(req.type==='TEAM_ROLE_REPLY')logTeamEvent(role,res.ignored?'stale':'received')
    if(req.type==='TEAM_ROLE_ERROR' && !res.ignored)logTeamEvent(role,empty?'emptyReply':'error')
  }
  if(res?.store&&!res.duplicate&&['TEAM_ROLE_REPLY','TEAM_ROLE_ERROR','GROUP_ROLE_STOP_REPLY','GROUP_MESSAGE_SEND','OT_COLLECT','GROUP_ROLE_DELETE','GROUP_STORE_GET'].includes(req.type)){
    const started=req.type==='GROUP_MESSAGE_SEND'&&res.store.chatsById[req.chatId]?.otWave
    res.store=await advanceReadyChats(started?await loadRecentStore():res.store)
  }
  return res
}
