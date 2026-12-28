const stVaults=new WeakMap()
async function stTransaction(db,fn,records={}){
  const vault={records}
  stVaults.set(db,vault)
  try{
    return await fn(db)
  }finally{stVaults.delete(db)}
}
// Owner keys are persisted. Renaming a member or moving between rooms must not change them.
function stOwner(store, role) {
  if (rr(role)) return JSON.stringify(['external', role.externalModelId])
  return JSON.stringify(['web', role.chatSite || store.settings.defaultChatSite, role.chatGptGptsUrl || ''])
}
function stNote(store, role) {
  return stVaults.get(store)?.records[stOwner(store, role)] ?? {version:0, text:''}
}
// IDs are scoped to a single revision so a deleted row cannot retarget a stale edit.
function noteRows(note,keyword=''){
  const rows={}
  if(!note.text)return rows
  const needle=keyword.toLowerCase()
  note.text.split('\n').forEach((line,index)=>{
    if(line.toLowerCase().includes(needle))rows['v'+note.version+'.'+(index+1)]=line
  })
  return rows
}
function stSaveNote(db,role,note){
  const vault=stVaults.get(db)
  if(!vault||!note)return
  const key=stOwner(db,role)
  const prev=stNote(db,role)
  delete role.stNoteResult
  delete role.stNoteIssue
  role.stNoteOperation=note.op
  const operationId=role.replyAttemptId
  if(operationId && prev.operations?.includes(operationId)){
    role.stNoteResult='SAME'
    return
  }
  if(note.op==='INVALID'){
    role.stNoteIssue='invalid'
    return
  }
  if(role.stNoteOwner!==key||role.stNoteVersion!==prev.version){
    role.stNoteIssue='changed'
    return
  }
  let text
  if(note.op==='EDIT'||note.op==='DELETE'){
    if(note.version!==prev.version){role.stNoteIssue='changed';return}
    const lines=prev.text?prev.text.split('\n'):[]
    if(!Number.isSafeInteger(note.line)||note.line<1||note.line>lines.length){
      role.stNoteIssue='missing'
      return
    }
    if(note.op==='DELETE')lines.splice(note.line-1,1)
    else lines[note.line-1]=note.text
    text=lines.join('\n')
  }else if(note.op==='UNDO'){
    if(typeof prev.previous!=='string'){
      role.stNoteIssue='missing'
      return
    }
    text=prev.previous
  }else if(note.op==='CLEAR'){
    text=''
  }else if(note.op==='SET'){
    text=note.text
  }else if(note.op==='ADD'){
    if(prev.text.split('\n').includes(note.text)){role.stNoteResult='SAME'; return}
    text=prev.text?prev.text+'\n'+note.text:note.text
  }else return
  if(text===prev.text){role.stNoteResult='SAME'; return}
  if(Array.from(text).length>1500){
    role.stNoteIssue='full'
    return
  }
  const record={text,version:prev.version+1}
  if(operationId)record.operations=[...(prev.operations||[]),operationId].slice(-32)
  // Keep one recovery copy. Undo consumes it and never toggles between versions.
  if(note.op!=='UNDO')record.previous=prev.text
  vault.records[key]=record
  role.stNoteResult=note.op
  if(note.op!=='UNDO')role.stNoteVersion=record.version
  delete role.stNoteIssue
}


// Filter public output only. Never put the match or the private contents in diagnostics.
function publicNoteText(db,role,text,afterRead=false){
  if(!text || !stVaults.has(db))return text
  const memo=stNote(db,role)
  const flat=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\u200b\u2060*_\x60]/g,'')
  const value=flat(text)
  const lines=[memo.text,memo.previous].filter(Boolean).flatMap(t=>t.split('\n')).map(flat).filter(Boolean)
  const key=/(?:^|[^a-z0-9])v\d+\.[1-9]\d*(?!\.\d|\w)/i.test(text)
  const context=afterRead||/備忘|备忘|條目|条目|private note|memo|ST_RESULT/i.test(text)
  const reflected=lines.some(line=>(line.length>=8||context||value===line)&&value.includes(line))
  const payload=/["\u201c]v\d+\.\d+["\u201d]\s*:|ST_RESULT:(READ|SEARCH):OK[^\n]*\n\s*\{/i.test(text)
  if(!payload && !reflected && !(key&&context))return text
  if(typeof logTeamEvent==='function')logTeamEvent(role,'privateBlocked')
  return ''
}
