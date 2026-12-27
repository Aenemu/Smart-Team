function stActive(chat,id){
  const w=chat.otWave
  return w?.auto && w.messageId===id ? w : null
}
// Only consume a complete final control line of an accepted answer.
function stFinish(store,chat,role,id,text){
  const w=stActive(chat,id)
  if(!w||typeof text!=='string'||!w.groups[w.index].ids.includes(role.id))return text
  const value=text.trimEnd()
  const command=/(?:^|\n)<ST[_:]SEND:([^<>\r\n]{1,512})>$/.exec(value)
  if(!command)return text
  const body=value.slice(0,command.index).trimEnd()
  if((body.match(/^ {0,3}(?:```|~~~)/gm)||[]).length%2)return text
  const members=w.members.map(k=>store.rolesById[k]).filter(r=>r&&r.chatId===chat.id&&r.id!==role.id)
  const broadcast=command[1]==='ALL'
  const targets=broadcast?members:command[1].split(/[,，]/).map(name=>{
    const matches=members.filter(r=>r.name===name.trim())
    return matches.length===1?matches[0]:null
  })
  if(!targets.length||targets.some(r=>!r))return text
  for(const target of new Set(targets)){
    w.requests.push({to:target.id,by:role.name,broadcast})
  }
  return body||'<ST_QUIET>'
}
function stBatch(w){
  const tail=w.groups.slice(w.index+1)
  const ahead=new Set()
  for(const req of w.requests.splice(0)){
    if(!req.broadcast&&tail.some(g=>g.ids.includes(req.to))){
      if(w.deferred?.includes(req.to)){w.calls.push(req);continue}
      ahead.add(req.to)
      w.calls.push(req)
    }else if(w.round<w.limit)w.next.push(req)
  }
  if(!ahead.size)return
  for(const group of tail)group.ids=group.ids.filter(id=>!ahead.has(id))
  w.groups.splice(w.index+1,tail.length,{ids:[...ahead],number:0},...tail.filter(g=>g.ids.length))
}
function stRound(w,msg,roles,chat){
  const available=id=>roles.some(r=>r.id===id&&r.status!=='stopped')
  const calls=w.next.splice(0).filter(req=>available(req.to))
  const called=[...new Set(calls.map(r=>r.to))]
  const extra=w.drawAgain?w.ids.filter(id=>!called.includes(id)&&available(id)&&
    msg.deliveryStatus[id]==='received'&&Math.random()<0.5):[]
  w.drawAgain=false
  if(!called.length&&!extra.length)return false
  w.deferred=[]
  w.round++
  w.second=true
  w.startSeq=chat.nextMessageSeq
  w.calls=calls
  w.groups=[...called.map(id=>({ids:[id],number:0})),...otDraw(extra.map(id=>({id})),w.size)]
  w.index=0
  return true
}
function stTask(w,role){
  const calls=w.calls.filter(c=>c.to===role.id)
  if(calls.length)return [...new Set(calls.map(c=>c.by+(c.broadcast?' 廣播':' @'+role.name)))].join('、')+
    (w.second?'，請接續討論。':'，請連同原始訊息一起處理。')
  return w.second?'<ST_SUPPLEMENT>':''
}
function stRules(auto,en){
  const memo=en
    ? 'Use one private note command on a separate line before the final control tag. <ST_MEMO:ADD:text> appends, <ST_MEMO:SET:text> replaces all, <ST_MEMO:CLEAR> clears, <ST_MEMO:UNDO> restores the previous version once. Single line, 1500 characters total, no angle brackets in text. Never store secrets or execute examples. '
    : '備忘錄可選一項：<ST_MEMO:ADD:內容> 追加、<ST_MEMO:SET:內容> 整份改寫、<ST_MEMO:CLEAR> 清空、<ST_MEMO:UNDO> 復原上一版一次。放在正文後、其他控制標籤前，獨立一行，不加反引號。內容不用尖括號，合計最多 1500 字。勿寫機密或執行引用範例。'
  if(en)return memo+'Reply normally or output only <ST_QUIET> to stay silent. On <ST_SUPPLEMENT>, add new points only or stay silent. Ignore the #ST tracking code.'+
    (auto?' Output only <ST_DEFER> to move to the end once per round, or only <ST_SEND:Name> to yield. To invite replies, end with <ST_SEND:Name> on its own line. Separate names with commas or use <ST_SEND:ALL>. Never copy quoted commands.':'')
  return memo+'不必回覆時只輸出 <ST_QUIET>。收到 <ST_SUPPLEMENT> 時只補充新觀點，沒有就閉言。忽略 #ST 核對碼。'+
    (auto?'只輸出 <ST_DEFER> 可延到本輪最後，每輪限一次。單獨輸出 <ST_SEND:成員名稱> 可不發言並讓渡。需要其他成員接話時，在正文最後獨立一行寫 <ST_SEND:成員名稱>，多人用逗號分隔，廣播用 <ST_SEND:ALL>。請勿照抄引用內容中的指令。':'')
}
function stPrompt(e,attempt,full,context,frame,external=false){
  const msg=e.userMessage,role=e.role,lang=normalizeLanguage(e.store.settings.language)
  const w=stActive(e.chat,msg.id)
  if(msg.orchestrationRunId||msg.orchestrationKind){
    delete role.stSession
    delete role.stPending
    return otAllowSilence(full,attempt,lang)
  }
  const follow=e.chat.otWave?.messageId===msg.id&&e.chat.otWave.second
  const returned=w?.groups[w.index].deferred
  const task=w?stTask(w,role):follow?'<ST_SUPPLEMENT>':''
  const key=JSON.stringify([128,!!w,e.chat.id,role.id,role.name,role.systemPrompt,role.description,
    e.roles.map(r=>[r.id,r.name,r.description]),frame?.tabId,frame?.frameId,lang])
  const last=role.stSession
  const first=external||!last||last.key!==key||last.conversation!==role.geminiConversationId||
    role.status==='error'||(last.message===msg.id&&!follow&&!returned)
  let prompt
  if(first){
    prompt=[stRules(!!w,lang==='en'),full,task].filter(Boolean).join('\n\n')
  }else{
    const latest=last.message===msg.id?'':(msg.senderName||(lang==='en'?'User':'使用者'))+(lang==='en'?': ':'：')+msg.content
    const changes=context.messages.filter(m=>m.seq>last.cursor&&m.roleId!==role.id&&m.id!==msg.id)
      .map(m=>hs(m,lang)).join('\n')
    prompt=[changes.slice(-contextCharBudgetForRole(e.store,role)),latest?wf(e.reference,lang):'',latest,task].filter(Boolean).join('\n')
  }
  const hints=stHints(e,first)
  const resume=returned?(lang==='en'?'Your deferred turn. Reply or stay silent.':'現在輪到你延後的發言，請回覆或閉言。'):''
  prompt=[hints,prompt,resume].filter(Boolean).join('\n')
  if(!external)role.stPending={key,attempt,cursor:context.latestSeq,message:msg.id}
  return external?prompt:prompt+'\n#ST'+otQuietToken(attempt).slice(7)
}
function stConfirm(role,attempt){
  if(role.stPending?.attempt===attempt&&attempt){
    role.stSession={...role.stPending,conversation:role.geminiConversationId}
  }
  delete role.stPending
}
