function cancelQueuedReplies(store, chat) {
  const wave = chat.otWave
  const message = store.messagesById[wave.messageId]
  // A deferred member can already have a completed delivery in this round.
  if (message?.deliveryStatus) {
    for (const group of wave.groups.slice(wave.index+1)) {
      for (const id of group.ids) {
        if (message.deliveryStatus[id] === 'pending') delete message.deliveryStatus[id]
      }
    }
    refreshDeliveryStatus(message)
  }
  if(message && (wave.groups[wave.index]?.poll||wave.groups[wave.index]?.offer))message.cancelledPoll=true
  delete chat.otWave
}

let replyOrderServices
function createReplyHandlers(e){
  e.externalModelRuns=createExternalModelRunRegistry()
  replyOrderServices=e
  return [...createMessageHandlers(e),{type:'OT_SET_ORDER',handler:async req=>{
    const {store}=await mutateStore(db=>{
      const chat=requireStoredChat(db,req.chatId)
      if(typeof req.pause==="boolean"){
        if(!chat.otWave || req.waveId!==chat.otWave.messageId)throw Error("本輪已結束")
        chat.otWave.paused=req.pause
      }
      if(req.cancelId&&req.cancelId===chat.otWave?.messageId){
        cancelQueuedReplies(db,chat)
        chat.status=e.getChatStatusFromRoles(db,chat)
      }
      if(typeof req.auto==='boolean'){
        if(req.auto!==chat.autoChat)for(const id of chat.roleIds)if(db.rolesById[id])delete db.rolesById[id].stSession
        chat.autoChat=req.auto
      }
      if(typeof req.poll==='boolean')chat.pollOrder=req.poll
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
  if(res?.store&&req.type==='OT_SET_ORDER'&&req.pause===false)res.store=await advanceReadyChats(res.store)
  if(res?.store&&!res.duplicate&&['TEAM_ROLE_REPLY','TEAM_ROLE_ERROR','GROUP_ROLE_STOP_REPLY','GROUP_MESSAGE_SEND','OT_COLLECT','GROUP_ROLE_DELETE','GROUP_STORE_GET'].includes(req.type)){
    const started=req.type==='GROUP_MESSAGE_SEND'&&res.store.chatsById[req.chatId]?.otWave
    res.store=await advanceReadyChats(started?await loadRecentStore():res.store)
  }
  return res
}

function interruptRound(db,chat,now){
  const stops=[]
  if (db.activeOrchestrationRunIdByChatId?.[chat.id]) throw Error('請先停止編排任務')
  for(const role of getChatRoles(db,chat)){
    const id=role.lastPromptMessageId, msg=db.messagesById[id]
    if(!msg || !['pending','sent'].includes(msg.deliveryStatus?.[role.id]))continue
    stops.push({roleId:role.id,messageId:id,replyAttemptId:role.replyAttemptId,external:rr(role)})
    msg.deliveryStatus[role.id]='error'
    msg.interrupted=true
    refreshDeliveryStatus(msg)
    for(const mid of [...chat.messageIds]){
      const pending=db.messagesById[mid]
      if(pending?.sourceMessageId===id && pending.roleId===role.id && pending.status==='pending'){
        delete db.messagesById[mid]
        chat.messageIds=chat.messageIds.filter(key=>key!==mid)
      }
    }
    role.stUndelivered=true
    role.status='ready'
    role.updatedAt=now
    delete role.stPending
    delete role.lastPromptMessageId
    delete role.replyAttemptId
  }
  if(chat.otWave){
    const old=db.messagesById[chat.otWave.messageId]
    if(old){
      old.interrupted=true
      for(const id of Object.keys(old.deliveryStatus))if(['sent','pending'].includes(old.deliveryStatus[id]))delete old.deliveryStatus[id]
      refreshDeliveryStatus(old)
    }
    delete chat.otWave
  }
  return stops
}
async function stopInterrupted(deps,runs,chatId,stops=[]){
  await Promise.allSettled(stops.map(async ({external,...job})=>{
    await deps.promptDeliveryLimiter?.complete(chatId,job.messageId,job.roleId)
    if(external)return runs.abort(chatId,job.roleId,job.replyAttemptId)
    const frame=deps.runtimeFrames.getByRole(chatId,job.roleId)
    if(frame?.ready) await Promise.race([deps.sendRoleMessage(frame.tabId,frame.frameId,
      {type:'TEAM_STOP_GENERATION',chatId,...job}),new Promise(resolve=>setTimeout(resolve,800))])
  }))
}
