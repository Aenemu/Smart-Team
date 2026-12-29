function stReportHint(msg,chat,en,role,messages=[],fresh=false){
  if(!msg.stTask)return ''
  const w=chat.otWave?.messageId===msg.id?chat.otWave:null
  const g=w?.groups?.[w.index]
  if(w?.activePoll||g?.poll||g?.offer)return ''
  // A vote, silence, text acknowledgement or failed write is not a saved file.
  const saved=role && messages.some(m=>m?.stFile?.id && m.type==='assistant' &&
    m.status==='received' && m.chatId===chat.id && m.sourceMessageId===msg.id && m.roleId===role.id)
  const status=saved?(en?
    'Your report is saved. Only submit a necessary correction or new information. Otherwise output only <ST_QUIET>.':
    '你已提交本任務。僅在必要更正或有新內容時補交，否則只回 <ST_QUIET>。'):''
  if(saved&&!fresh)return status+' '+(en?
    'Use separate <ST_REPORT> and <ST_END_REPORT> lines for Markdown. Keep reports and notes out of public text.':
    '補交用 <ST_REPORT> 和 <ST_END_REPORT> 各佔一行。標記外公開，勿洩露成果或備忘錄。')
  const rules=en?
    'Task report: put Markdown between <ST_REPORT> and <ST_END_REPORT> on separate lines. Save locally for the issuer. Anything outside is public; do not repeat the report. No private notes or commands.':
    '【任務回報】Markdown 全文放在 <ST_REPORT> 與 <ST_END_REPORT> 之間，標記各佔一行。文件存於本機交給發布者。標記外公開，勿重述成果。文件內禁放備忘錄與控制指令。'
  return [status,rules,!saved&&(en?'If nothing to deliver, output only <ST_QUIET>.':'無成果時只回 <ST_QUIET>。')].filter(Boolean).join('\n')
}
function stSplitReport(text){
  const lines=String(text??'').replace(/\r\n?/g,'\n').split('\n')
  const outside=[],blocks=[]
  let block=null,invalid=false,seen=false
  for(const line of lines){
    const raw=line.replace(/[\u200b\u2060\ufeff]/g,'').replace(/\\_/g,'_').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').trim()
    const marker=/^(?:<(ST_REPORT|ST_END_REPORT|\/ST_REPORT)>|(ST_REPORT|ST_END_REPORT|\/ST_REPORT))$/i.exec(raw)
    if(!marker){
      if(/(?:<\s*\/?\s*|\b)ST_(?:END_)?REPORT\b/i.test(raw)){invalid=true;seen=true}
      ;(block??outside).push(line)
      continue
    }
    seen=true
    if((marker[1]||marker[2]).toUpperCase()==='ST_REPORT'){
      if(block)invalid=true
      block=[]
    }else{
      if(!block||!block.join('\n').trim())invalid=true
      else blocks.push(block.join('\n'))
      block=null
    }
  }
  if(!seen)return null
  const body=blocks.join('\n\n')
  if(invalid||block||!body||body.length>512000||/\bST[_:](?:MEMO|RESULT|FEEDBACK|QUIET|SEND|FIRST|DEFER)\b/i.test(body))return {invalid:true}
  const summary=outside.join('\n').trim()
  return {body,summary:summary.includes(body.trim())?'':summary}
}
async function stCollectReport(store,role,meta,text,afterRead=false){
  const task=store.messagesById[meta.sourceMessageId]
  if(!task?.stTask||task.chatId!==meta.chatId)return text
  const parsed=stSplitReport(text)
  if(!parsed)return text
  if(parsed.invalid||publicNoteText(store,role,parsed.body,true)!==parsed.body||afterRead){
    return '【任務文件未儲存，請檢查回報格式及私人資料】'
  }
  meta.stFile={id:crypto.randomUUID(),format:'md'}
  try{await stFileIO(meta,parsed.body)}
  catch{delete meta.stFile;return '【任務文件未儲存，本機儲存失敗】'}
  return parsed.summary? '【MD】\n'+parsed.summary:'【MD】'
}
function stTaskFiles(store,chatId,sourceId){
  if(!store.messagesById[sourceId]?.stTask)return []
  return store.chatsById[chatId].messageIds.map(id=>store.messagesById[id]).filter(m=>
    m?.stFile && !m.stFile.cleared && m.chatId===chatId && m.status==='received' && m.type==='assistant' && m.sourceMessageId===sourceId)
}
async function stAttachReports(result,store,chatId,sourceId,files){
  if(!store.messagesById[sourceId]?.stTask)return result
  result.reports=[]
  for(const m of files??stTaskFiles(store,chatId,sourceId)){
    const id=m.id
    const doc={id:m.stFile.id,format:m.stFile.format==='md'?'md':'txt',name:stFileName(m),messageId:id,roleId:m.roleId,roleName:m.roleName}
    try{const text=await stFileIO(m);if(typeof text==='string')doc.text=text;else doc.error='missing'}
    catch{doc.error='unavailable'}
    result.reports.push(doc)
  }
  return result
}

// Pending placeholders may finish out of order. A sequence number alone can skip a late file.
function stWaitRole(view,chatId,until){
  if(until==='first'||until==='all')return
  const match=/^(role|name):(.+)$/.exec(until)
  if(!match)throw Error('請指定 first、role:ID 或 name:名稱')
  const choices=view.chatsById[chatId].roleIds.filter(id=>
    match[1]==='role'?id===match[2]:view.rolesById[id]?.name===match[2])
  if(choices.length!==1)throw Error('無法唯一識別等待成員，請確認成員 ID')
  return choices[0]
}
function stWaitSelection(payload,view,result,lockedRole){
  const {chatId,messageId,until='all',after=''}=payload
  const task=view.messagesById[messageId]
  const ended=!!task.interrupted || (!result.pendingRoleIds.length&&!result.waveActive)
  if(until==='all'&&!after)return {ended,ready:ended}
  if(!task.stTask)throw Error('此訊息不是可交件的任務')
  if(typeof after!=='string'||after.length>65536)throw Error('無效的續等進度')
  const files=stTaskFiles(view,chatId,messageId)
  const seen=new Set(after?after.split(','):[])
  const ids=new Set(files.map(m=>m.stFile.id))
  for(const id of seen)if(!ids.has(id))throw Error('進度不屬於本任務或文件已移除，請重新讀取任務')
  const role=lockedRole??stWaitRole(view,chatId,until)
  const available=files.filter(m=>!seen.has(m.stFile.id)&&(!role||m.roleId===role))
  const next=available.slice(0,1)
  if(next.length)seen.add(next[0].stFile.id)
  return {ready:ended||!!next.length,ended:ended&&available.length<=1,role,files:next,cursor:[...seen].join(',')}
}

// A CLI reader has seen only the replies returned to it. Never advance the web prompt cursor.
async function stMarkTaskRead(chatId,sourceId,replies){
  const ids=new Set(replies.filter(r=>r.status==='received').map(r=>r.messageId))
  if(!ids.size)return
  const {store,result}=await mutateStore(db=>{
    const chat=db.chatsById[chatId],source=db.messagesById[sourceId]
    if(!chat||source?.chatId!==chatId||!source.stTask)return false
    let changed=false
    for(const id of ids){
      const m=db.messagesById[id]
      if(m?.chatId!==chatId||m.sourceMessageId!==sourceId||m.status!=='received'||m.stCliRead)continue
      m.stCliRead=true
      if(source.senderRoleId)m.stCliReadBy=source.senderRoleId
      changed=true
    }
    if(changed && db.viewState?.chatHasNewMessageById?.[chatId]){
      const cursor=db.viewState.chatReadSeqById?.[chatId]||0
      if(!chat.messageIds.some(id=>{
        const m=db.messagesById[id]
        return m?.seq>cursor&&!m.stCliRead&&m.type==='assistant'&&m.status==='received'
      }))delete db.viewState.chatHasNewMessageById[chatId]
    }
    return changed
  })
  if(result)await broadcastStoreUpdated(store)
}

function stReportKeys(remove){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('smart-team-private-reports',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('txt')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('txt',remove?'readwrite':'readonly'),files=tx.objectStore('txt')
      const keys=remove?null:files.getAllKeys()
      if(remove)for(const key of remove)files.delete(key)
      tx.oncomplete=()=>{db.close();resolve(keys?.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
async function stManageReports(req,sender){
  if(sender.url?.split(/[?#]/)[0]!==extensionApi.runtime.getURL('team.html'))return {ok:false}
  const pattern=/^report-([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.(?:txt|md)$/i
  if(req.op!=='delete'||!Array.isArray(req.ids)||!req.ids.length||!req.ids.every(id=>typeof id==='string'&&pattern.test('report-'+id+'.md')))throw Error('無效的文件識別碼')
  const ids=new Set(req.ids)
  const db=await loadStore(),chat=db.chatsById[req.chatId]
  if(!chat||chat.id!==req.chatId)throw Error('找不到指定對話')
  const allowed=new Set(chat.messageIds.map(id=>db.messagesById[id]).filter(m=>m?.chatId===chat.id&&!m.stFile?.cleared).map(m=>m.stFile?.id))
  if([...ids].some(id=>!allowed.has(id)))throw Error('文件清單已變更，請重新開啟任務文件。')
  const keys=(await stReportKeys()).filter(key=>ids.has(key[4]))
  if(keys.some(key=>key[0]!==chat.id)||Object.values(db.messagesById).some(m=>m.chatId!==chat.id&&ids.has(m.stFile?.id)))throw Error('文件與其他對話共用，已取消刪除。')
  await nm.reportFiles('delete',[...ids].flatMap(id=>['report-'+id+'.md','report-'+id+'.txt']))
  await stReportKeys(keys)
  const {store}=await mutateStore(db=>{
    for(const m of Object.values(db.messagesById)){
      if(m.chatId===chat.id&&m.stFile&&ids.has(m.stFile.id))m.stFile={cleared:true}
    }
  })
  await broadcastStoreUpdated(store)
  return {ok:true,store}
}
