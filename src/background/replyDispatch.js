// Only the initiating message and accepted replies from this turn belong to the delivery.
function planReplyGroup(store, chat, message, roles, services, now) {
  const sites = [], external = []
  const wave = chat.otWave
  const messages = getChatMessages(store, chat).filter(item =>
    item.seq <= message.seq ||
    (item.sourceMessageId === message.id && item.status === 'received' && item.type === 'assistant'))
  for (const id of wave.groups[wave.index].ids) {
    wave.attemptSeq[id]=chat.nextMessageSeq
    const role = roles.find(member => member.id === id)
    const available = role && (rr(role) ? bf(store, role) :
      isRoleDeliverable(role, services.runtimeFrames.getByRole(chat.id, id), now))
    if (!available) {
      wave.failed=true
      message.deliveryStatus[id] = 'error'
      continue
    }
    try {
      recoverDeliverableRoleStatus(role, now, services.log)
      const plan = buildRoleDeliveryPlan({
        store, chat, role, userMessage:message, roles, messages, reference:message.references?.[0],
        timestamp:now, newId:services.newId, runtimeFrames:services.runtimeFrames
      })
      if (plan.delivery) sites.push(plan.delivery)
      else if (plan.externalDelivery) external.push(plan.externalDelivery)
      else throw Error('無法建立回覆任務')
      message.deliveryStatus[id] = 'pending'
      Object.assign(role, {
        status:'thinking', lastPromptMessageId:message.id, replyAttemptId:plan.replyAttemptId, updatedAt:now
      })
    } catch (error) {
      wave.failed=true
      message.deliveryStatus[id] = 'error'
      services.log.warn('order:skip', {roleId:id, reason:String(error)})
    }
  }
  refreshDeliveryStatus(message)
  if (sites.length || external.length) return {sites, external, messageId:message.id}
}

function advanceReplySchedule(store, chat, services) {
  const wave = chat.otWave
  const message = store.messagesById[wave.messageId]
  const now = services.now()
  const roles = getChatRoles(store, chat)
  if (message) {
    for (const id of wave.groups[wave.index].ids) {
      if (['pending','sent'].includes(message.deliveryStatus[id])) message.deliveryStatus[id] = 'error'
    }
    refreshDeliveryStatus(message)
    const group=wave.groups[wave.index]
    if(!wave.voters){delete chat.otWave;chat.status=services.getChatStatusFromRoles(store,chat);return}
    for(const id of group.ids)if(message.deliveryStatus[id]==='error')wave.failed=true
    if(group.offer)settleOffer(wave,group)
    if (wave.auto && wave.requests.length) applyReplyRequests(wave)
    // Skip unavailable groups without routing another event or leaving the chat stuck.
    while (moveToNextReplyGroup(wave, message, roles, chat)) {
      const batch = planReplyGroup(store, chat, message, roles, services, now)
      if (!batch) {const skipped=wave.groups[wave.index];if(skipped.offer)settleOffer(wave,skipped);continue}
      chat.status = 'running'
      chat.updatedAt = now
      return batch
    }
  }
  const endCode={quiet:'roundSilent',limit:'roundLimit',error:'roundError'}[message?.roundEnd]
  if(endCode && typeof logTeamEvent==='function' && roles.length)logTeamEvent(roles[0],endCode)
  delete chat.otWave
  chat.status = services.getChatStatusFromRoles(store, chat)
  chat.updatedAt = now
}
