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

function startReplySchedule(chat,message,eligible,all) {
  if(chat.directKey)return eligible
  if(!eligible.length || message.orchestrationRunId || message.orchestrationKind)return eligible
  const auto=chat.autoChat!==false
  if(!auto&&!chat.randomReplies&&!chat.supplementReplies&&chat.pollOrder===false)return eligible
  const ids=eligible.map(r=>r.id)
  const w=chat.otWave={
    messageId:message.id, ids, size:all.length, auto, round:1, loop:!!chat.supplementReplies,
    limit:Number.isInteger(chat.autoLimit)?Math.min(10,Math.max(2,chat.autoLimit)):5,
    members:all.map(r=>r.id).filter(id=>id!==message.senderRoleId),
    random:!!chat.randomReplies, poll:chat.pollOrder!==false,
    attemptSeq:{}, startSeq:chat.nextMessageSeq
  }
  beginRound(w,ids)
  return eligible.filter(r=>w.groups[0].ids.includes(r.id))
}
function beginRound(w,ids,random=Math.random){
  Object.assign(w,{index:0, calls:[], requests:[], deferred:[], extra:[], offered:[], quiet:[],
    failed:false, spoke:false, voters:ids, votes:{}, activePoll:w.poll})
  const base=w.random?drawReplyGroups(ids.map(id=>({id})),w.size,random):[{ids:[...ids],number:0}]
  w.base=base
  w.groups=w.activePoll?[{ids:[...ids],poll:true}]:base
}
function finishPoll(w){
  w.activePoll=false
  // Base groups already follow the draw. Preserve that order within each priority.
  const weights={'FIRST:2':2,'FIRST:1':1,FIRST:1,WAIT:0,DEFER:-1,'DEFER:1':-1,'DEFER:2':-2}
  const groups=[]
  for(const priority of [2,1,0,-1,-2]){
    for(const base of w.base){
      const ids=base.ids.filter(id=>(weights[w.votes[id]]??0)===priority)
      if(!ids.length)continue
      // All +2 voters speak together, even across different draws.
      if(priority===2 && groups.length){groups[0].ids.push(...ids);continue}
      groups.push({number:priority===2?0:base.number,ids,priority,
        ...(priority>0?{early:true}:priority<0?{deferred:true}:{})})
    }
  }
  w.groups=groups
  w.deferred=groups.filter(g=>g.deferred).flatMap(g=>g.ids)
  w.index=0
}
function deferReply(w,id){
  if(!w||w.deferred.includes(id)||!w.groups[w.index]?.ids.includes(id))return
  w.deferred.push(id)
  const last=w.groups.at(-1)
  if(last.deferred && last.priority===undefined && w.index<w.groups.length-1)last.ids.push(id)
  else w.groups.push({ids:[id],deferred:true})
}
function replyGroupFinished(db,chat){
  const w=chat.otWave
  if(!w||w.paused)return false
  const msg=db.messagesById[w.messageId]
  return !msg||!w.groups[w.index]||w.groups[w.index].ids.every(id=>{
    const r=db.rolesById[id]
    return !r||r.chatId!==chat.id||r.status==='stopped'||['received','error'].includes(msg.deliveryStatus?.[id])
  })
}
// Only one additional invitation per recipient per round. Keep original turns ahead of follow-ups.
function applyReplyRequests(w){
  const rest=w.groups.slice(w.index+1)
  const promoted=new Set(),offers=[],tail=new Set()
  for(const req of w.requests.splice(0)){
    if(req.offer){
      offers.push({ids:[req.to],offer:req})
      continue
    }
    if(rest.some(g=>!g.offer&&g.ids.includes(req.to))){
      w.calls.push(req)
      if(!req.broadcast&&!w.extra.includes(req.to)&&!w.deferred.includes(req.to))promoted.add(req.to)
    }else if(!w.extra.includes(req.to)||tail.has(req.to)){
      w.calls.push(req)
      tail.add(req.to)
    }
  }
  for(const group of rest)if(!group.offer)group.ids=group.ids.filter(id=>!promoted.has(id))
  w.extra.push(...tail)
  w.groups.splice(w.index+1,rest.length,...offers,...(promoted.size?[{ids:[...promoted]}]:[]),
    ...rest.filter(g=>g.ids.length),...[...tail].map(id=>({ids:[id],follow:true})))
}
function settleOffer(w,group){
  const req=group.offer
  const turns=[]
  if(group.accepted){
    const target=req.to
    // Letting someone go first moves their pending slot; a transfer can also go to a previous speaker.
    for(const g of w.groups.slice(w.index+1))if(!g.offer)g.ids=g.ids.filter(id=>id!==target)
    turns.push({ids:[target],from:req.by,kind:req.offer})
  }
  if(!group.accepted||req.offer==='FIRST')turns.push({ids:[req.owner],returned:true})
  w.groups.splice(w.index+1,0,...turns)
}
function startNextReplyRound(w,msg,roles,chat,random=Math.random){
  const silent=!w.failed&&!w.spoke&&w.voters.every(id=>w.quiet.includes(id))
  if(!w.loop||silent||w.round>=w.limit){
    msg.roundEnd=silent?'quiet':w.failed?'error':w.loop?'limit':'single'
    return false
  }
  const ids=w.ids.filter(id=>roles.some(r=>r.id===id&&r.chatId===chat.id&&r.status!=='stopped'))
  if(!ids.length){msg.roundEnd='error';return false}
  w.round++
  w.startSeq=chat.nextMessageSeq
  beginRound(w,ids,random)
  return true
}
function moveToNextReplyGroup(w,msg,roles,chat){
  if(w.activePoll){finishPoll(w);return true}
  while(++w.index<w.groups.length)if(w.groups[w.index].ids.length)return true
  return startNextReplyRound(w,msg,roles,chat)
}
