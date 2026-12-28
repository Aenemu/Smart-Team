// Persist only plain data in chat.otWave so a suspended background page can resume.
function drawReplyGroups(roles, size, random = Math.random) {
  const buckets = new Map()
  for (const {id} of roles) {
    const number = 1 + Math.floor(random() * size)
    if (!buckets.has(number)) buckets.set(number, [])
    buckets.get(number).push(id)
  }
  return [...buckets].sort(([a],[b]) => a-b).map(([number, ids]) => ({number, ids}))
}

function startReplySchedule(chat, message, eligible, all) {
  const auto = chat.autoChat !== false && !message.orchestrationRunId
  if (!eligible.length || !(auto || chat.randomReplies || chat.supplementReplies)) return eligible
  const ids = eligible.map(role => role.id)
  const groups = chat.randomReplies ? drawReplyGroups(eligible, all.length) : [{number:0, ids}]
  const wave = {
    messageId:message.id, groups, index:0, ids, size:all.length,
    drawAgain:!!chat.supplementReplies
  }
  if (auto) Object.assign(wave, {
    auto:true, round:1, limit:Number.isInteger(chat.autoLimit)?Math.min(10,Math.max(2,chat.autoLimit)):5, calls:[], next:[], requests:[],
    members:all.map(role => role.id).filter(id => id !== message.senderRoleId)
  })
  chat.otWave = wave
  return eligible.filter(role => groups[0].ids.includes(role.id))
}

function replyGroupFinished(store, chat) {
  const wave = chat.otWave
  if (!wave) return false
  const message = store.messagesById[wave.messageId]
  return !message || wave.groups[wave.index].ids.every(id => {
    const role = store.rolesById[id]
    return !role || role.chatId !== chat.id || role.status === 'stopped' ||
      ['received','error'].includes(message.deliveryStatus?.[id])
  })
}

function deferReply(wave, roleId) {
  if (!wave?.groups[wave.index].ids.includes(roleId)) return
  wave.deferred ??= []
  if (wave.deferred.includes(roleId)) return
  wave.deferred.push(roleId)
  const last = wave.groups.at(-1)
  if (last.deferred && wave.index < wave.groups.length-1) last.ids.push(roleId)
  else wave.groups.push({number:0, ids:[roleId], deferred:true})
}

// Wait for the entire tied group. Preserve each caller, but schedule a target only once.
function applyReplyRequests(wave) {
  const remaining = wave.groups.slice(wave.index+1)
  const pending = new Set(remaining.flatMap(group => group.ids))
  const promoted = new Set()
  for (const request of wave.requests.splice(0)) {
    if (!request.broadcast && pending.has(request.to)) {
      wave.calls.push(request)
      if (!wave.deferred?.includes(request.to)) promoted.add(request.to)
    } else if (wave.round < wave.limit) {
      wave.next.push(request)
    }
  }
  if (!promoted.size) return
  for (const group of remaining) group.ids = group.ids.filter(id => !promoted.has(id))
  wave.groups.splice(wave.index+1, remaining.length,
    {ids:[...promoted],number:0}, ...remaining.filter(group => group.ids.length))
}

function startNextReplyRound(wave, message, roles, chat, random = Math.random) {
  const available = new Set(roles.filter(role => role.chatId === chat.id && role.status !== 'stopped').map(role => role.id))
  const calls = wave.auto ? wave.next.splice(0).filter(request => available.has(request.to)) : []
  const called = new Set(calls.map(request => request.to))
  const extras = wave.drawAgain ? wave.ids.filter(id =>
    !called.has(id) && available.has(id) && message.deliveryStatus[id] === 'received' && random() < 0.5
  ) : []
  wave.drawAgain = false
  if (!called.size && !extras.length) return false
  if (wave.auto) {
    wave.deferred = []
    wave.round++
    wave.calls = calls
  }
  wave.second = true
  wave.startSeq = chat.nextMessageSeq
  wave.groups = [
    ...[...called].map(id => ({ids:[id],number:0})),
    ...drawReplyGroups(extras.map(id => ({id})), wave.size, random)
  ]
  wave.index = 0
  return true
}

function moveToNextReplyGroup(wave, message, roles, chat) {
  wave.index++
  return wave.index < wave.groups.length || startNextReplyRound(wave, message, roles, chat)
}
