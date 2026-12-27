// Per-chat state is committed with the prompt. Make a new prompt for each batch
// inside the serialized store update, after the previous replies have landed.
function otDraw(roles,size,random=Math.random){
  const groups=new Map()
  for(const role of roles){
    const number=1+Math.floor(random()*size)
    if(!groups.has(number))groups.set(number,[])
    groups.get(number).push(role.id)
  }
  return [...groups].sort((a,b)=>a[0]-b[0]).map(([number,ids])=>({number,ids}))
}
function otFirst(chat,message,eligible,all){
  if(!(chat.randomReplies||chat.supplementReplies)||!eligible.length)return eligible
  const ids=eligible.map(role=>role.id)
  const groups=chat.randomReplies?otDraw(eligible,all.length):[{number:0,ids}]
  chat.otWave={messageId:message.id,groups,index:0,ids,size:all.length,drawAgain:!!chat.supplementReplies}
  return eligible.filter(role=>groups[0].ids.includes(role.id))
}
function otInstruction(input){
  const wave=input.chat.otWave
  if(wave?.second&&wave.messageId===input.userMessage.id){
    return input.store.settings.language==='en'
      ? 'Optional follow-up. Read the replies above. Only add useful new information or a necessary correction. Do not repeat, greet, or acknowledge. If you have nothing new, use the silence marker below.'
      : '現在是補充回合。先看本輪已有的回答。只有新的資訊、不同觀點或必要更正才補充。不要重複、寒暄或湊字數，沒必要補充就直接使用下方的閉言標記。'
  }
  return Ck(input.userMessage,input.store.settings.language)
}
function otFinished(store,chat){
  const wave=chat.otWave
  if(!wave)return false
  const message=store.messagesById[wave.messageId]
  return !message||wave.groups[wave.index].ids.every(id=>{
    const role=store.rolesById[id]
    return !role||role.chatId!==chat.id||role.status==='stopped'||
      ['received','error'].includes(message.deliveryStatus?.[id])
  })
}
function otNext(store,chat,e){
  const wave=chat.otWave
  const msg=store.messagesById[wave.messageId]
  const now=e.now()
  const roles=Zt(store,chat)
  if(msg){
    for(const id of wave.groups[wave.index].ids){
      if(['pending','sent'].includes(msg.deliveryStatus[id]))msg.deliveryStatus[id]='error'
    }
    Pt(msg)
    for(;;){
      if(++wave.index>=wave.groups.length){
        if(!wave.drawAgain)break
        wave.drawAgain=false
        const chosen=wave.ids.filter(id=>msg.deliveryStatus[id]==='received'&&
          store.rolesById[id]?.chatId===chat.id&&Math.random()<0.5)
        if(!chosen.length)break
        wave.second=true
        wave.startSeq=chat.nextMessageSeq
        wave.groups=otDraw(chosen.map(id=>({id})),wave.size)
        wave.index=0
      }
      const sites=[],external=[]
      for(const id of wave.groups[wave.index].ids){
        const role=roles.find(r=>r.id===id)
        if(!role||!(rr(role)?bf(store,role):OR(role,e.runtimeFrames.getByRole(chat.id,id),now))){
          msg.deliveryStatus[id]='error'
          continue
        }
        try{
          MR(role,now,e.log)
          const messages=Br(store,chat).filter(item=>item.seq<=msg.seq||
            (item.sourceMessageId===msg.id&&item.status==='received'&&item.type==='assistant'))
          const plan=wo({store,chat,role,userMessage:msg,roles,messages,reference:msg.references?.[0],
            timestamp:now,newId:e.newId,runtimeFrames:e.runtimeFrames})
          if(plan.delivery)sites.push(plan.delivery)
          else if(plan.externalDelivery)external.push(plan.externalDelivery)
          else throw Error('無法建立回覆任務')
          msg.deliveryStatus[id]='pending'
          Object.assign(role,{status:'thinking',lastPromptMessageId:msg.id,replyAttemptId:plan.replyAttemptId,updatedAt:now})
        }catch(err){
          msg.deliveryStatus[id]='error'
          e.log.warn('order:skip',{roleId:id,reason:String(err)})
        }
      }
      Pt(msg)
      if(sites.length||external.length){
        chat.status='running'
        chat.updatedAt=now
        return {sites,external,messageId:msg.id}
      }
    }
  }
  delete chat.otWave
  chat.status=e.getChatStatusFromRoles(store,chat)
  chat.updatedAt=now
}
let otOrderServices
function otHandlers(e){
  e.externalModelRuns=AR()
  otOrderServices=e
  return [...pR(e),{type:'OT_SET_ORDER',handler:async req=>{
    const {store}=await W(db=>{
      const chat=ce(db,req.chatId)
      if(req.cancelId&&req.cancelId===chat.otWave?.messageId){
        const wave=chat.otWave
        const message=db.messagesById[wave.messageId]
        if(message&&!wave.second){
          for(const group of wave.groups.slice(wave.index+1)){
            for(const id of group.ids)delete message.deliveryStatus[id]
          }
          Pt(message)
        }
        delete chat.otWave
        chat.status=e.getChatStatusFromRoles(db,chat)
      }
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
async function otAdvance(state){
  const e=otOrderServices
  while(state){
    const chat=Object.values(state.chatsById).find(c=>otFinished(state,c))
    if(!chat)break
    const {store,result}=await W(db=>{
      const current=db.chatsById[chat.id]
      if(!current||current.otWave?.messageId!==chat.otWave.messageId||!otFinished(db,current))return
      return otNext(db,current,e)
    })
    state=store
    await e.broadcastStoreUpdated(store)
    if(result){
      await Promise.all([yR(e,chat.id,result.messageId,result.sites),
        ...result.external.map(plan=>ia(e,e.externalModelClient,e.externalModelRuns,plan))])
      state=await Nn()
    }
  }
  return state
}
async function rm(req,sender){
  const res=await otRoute(req,sender)
  if(res?.store&&['TEAM_ROLE_REPLY','TEAM_ROLE_ERROR','GROUP_ROLE_STOP_REPLY','GROUP_MESSAGE_SEND','OT_COLLECT','GROUP_ROLE_DELETE','GROUP_STORE_GET'].includes(req.type)){
    const started=req.type==='GROUP_MESSAGE_SEND'&&res.store.chatsById[req.chatId]?.otWave
    res.store=await otAdvance(started?await Nn():res.store)
  }
  return res
}
