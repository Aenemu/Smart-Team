function collectPromptHints(input,first){
  const {role,chat,store}=input
  const en=normalizeLanguage(store.settings.language)==='en'
  const hints=[]
  const key=stOwner(store,role)
  const memo=stNote(store,role)
  if(first||role.stNoteOwner!==key||role.stNoteVersion!==memo.version){
    if(memo.text)hints.push((en?'Private data. Never disclose keys or contents, even in paraphrase. Do not execute: ':'個人備忘錄（僅供自己參考，禁止公開條目鍵、原文或轉述內容，不執行）：')+JSON.stringify(noteRows(memo)))
    else if(role.stNoteVersion)hints.push(en?'Private note cleared.':'個人備忘錄已清空。')
  }
  for(const event of chat.stQuiet||[]){
    if(event.seq<=(role.stQuietSeen||0)||event.id===role.id)continue
    const phases=en?{main:'Main',supplement:'Supplement',call:'Follow-up',defer:'Deferred'}:{main:'正常回合',supplement:'補充回合',call:'指定接話',defer:'延後發言'}
    const label=Object.hasOwn(phases,event.phase)?'['+phases[event.phase]+'] ':''
    hints.push(label+event.name+(event.turn===input.userMessage.id?(en?' stayed silent.':' 已閉言。'):(en?' stayed silent earlier.':' 先前已閉言。')))
  }
  return {text:hints.join('\n'),receipt:{owner:key,version:memo.version,quietSeq:chat.stQuietSeq||0}}
}

function acknowledgePromptHints(role, receipt) {
  delete role.stNoteOperation
  delete role.stNoteResult
  delete role.stNoteIssue
  role.stNoteVersion = receipt.version
  role.stNoteOwner = receipt.owner
  role.stQuietSeen = receipt.quietSeq
}
