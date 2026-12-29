function stMemoLine(value){
  // Parse on line boundaries. An inline example is not a private suffix.
  const lines=(value||'').trimEnd().split(/\r?\n/)
  let fence='',note,seen=false,invalid=false
  const visible=[]
  for(let i=0;i<lines.length;i++){
    const line=lines[i]
    const edge=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if(fence){
      if(edge&&edge[1][0]===fence[0]&&edge[1].length>=fence.length&&!edge[2].trim())fence=''
      visible.push(line)
      continue
    }
    if(edge)fence=edge[1]
    const raw=line.trim()
    // A reflected private read may include the note on the next line.
    if(/^(?:<|&lt;)?ST_RESULT:(?:READ|SEARCH):OK(?:>|&gt;)?$/i.test(raw))break
    if (/^(?:<|&lt;)?ST[_:](?:FEEDBACK|RESULT):/i.test(raw)){
      if(!raw.includes('>')&&!raw.includes('&gt;'))break
      continue
    }
    if(/^(?: {4}| {0,3}\t)/.test(line)&&/^(?:<|&lt;)ST[_:]MEMO:/.test(raw)){visible.push(line);continue}
    if (/^&lt;ST_MEMO:/i.test(raw)) { invalid=true; continue }
    if (/^ST[_:]MEMO:/i.test(raw)) { invalid=true; continue }
    // Discard legacy private lines without running or forwarding them.
    if(/^\[\[MEMO:/i.test(raw)&&!fence){
      if(!raw.includes(']]'))break
      continue
    }
    if(!/^<ST[_:]MEMO:/i.test(raw)){
      visible.push(line)
      continue
    }
    // Hide unfinished private lines during streaming, including split payloads.
    const match=raw.match(/^<ST[_:]MEMO:([^<>]*)>$/)
    if(!match){
      invalid=true
      if(!raw.includes('>'))break
      continue
    }
    if(seen)invalid=true
    seen=true
    const rest=lines.slice(i+1).join('\n').trim()
    if(rest&&!stIsQuiet(rest)&&!/^<ST[_:](QUIET|DEFER|SEND:[^<>\r\n]+)>$/.test(rest))invalid=true
    const action=/^(ADD|SET):(.+)$/.exec(match[1])
    const row=/^(EDIT|DELETE):v(0|[1-9]\d{0,15})\.([1-9]\d{0,3})(?::(.+))?$/.exec(match[1])
    if(row && (row[1]==='EDIT'?row[4]?.trim():row[4]===undefined)){
      note={op:row[1],version:Number(row[2]),line:Number(row[3]),text:row[4]?.trim()}
    }else if(action&&action[2].trim())note={op:action[1],text:action[2].trim()}
    else if(['CLEAR','UNDO'].includes(match[1]))note={op:match[1]}
    else invalid=true
  }
  let body=visible.join('\n').trimEnd()
  // A partial copy ending at an inline code opener may precede the full reply.
  // Only discard it when the whole prefix repeats through that exact opener.
  if(seen&&/<ST[_:]MEMO:/.test(body)){
    const flat=s=>s.replace(/\s+/g,'').replace(/\\`/g,'`')
    const start=flat(body).slice(0,16)
    const at=body.search(/<ST[_:]MEMO:/)
    if(start.length===16&&at>0){
      const prefix=body.slice(0,at)
      const boundary=prefix.search(/\\?`(?=[^\n`]{12,})/)
      if(boundary>=16){
        const from=prefix[boundary]==='\\'?boundary+2:boundary+1
        const repeated=prefix.slice(from)
        if(flat(repeated).startsWith(start)&&flat(repeated)===flat(prefix.slice(0,from))){
          body=body.slice(from).trimStart()
        }
      }
    }
  }
  return {body,inFence:!!fence,invalid,note:invalid?undefined:note}
}
// Some site renderers drop angle brackets. Only accept a standalone silence marker.
function stIsQuiet(body){
  const tag=body.trim().replace(/[\u200b\u2060\ufeff]/g,'').trim()
  if(/^(?:ST[_:]QUIET|<ST[_:]QUIET>|&lt;ST[_:]QUIET&gt;)$/i.test(tag))return true
  // Gemini may link the marker. Markdown conversion sometimes links the URL again.
  const link=/^\[ST:QUIET\]\\?\((.+)\\?\)$/i.exec(tag)
  if(!link)return false
  const target=link[1].replace(/\\$/,'')
  const nested=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(target)
  const search=/^https:\/\/(?:www\.)?google\.com\/search\?q=ST(?::|%3A)QUIET$/i
  return nested?search.test(nested[1])&&search.test(nested[2]):search.test(target)
}
// Interpret only a single, unquoted terminal directive outside Markdown fences.
function stTerminal(text) {
  const lines=text.trimEnd().split(/\r?\n/)
  let fence='',earlier=false
  for (let i=0;i<lines.length;i++) {
    const line=lines[i]
    const edge=/^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line)
    if(fence){
      if(edge&&edge[1][0]===fence[0]&&edge[1].length>=fence.length&&!edge[2].trim())fence=''
      continue
    }
    if(edge){fence=edge[1];continue}
    const tag=/^ {0,3}<ST[_:]((?:SEND|FIRST):([^<>\r\n]{1,512})|QUIET|DEFER)>[ \t]*$/.exec(line)
    if(!tag)continue
    if(i!==lines.length-1){earlier=true;continue}
    if(earlier)return null
    return {body:lines.slice(0,i).join('\n').trimEnd(),targets:tag[2],kind:tag[1]}
  }
  return null
}
function stVisible(value){
  const body=stMemoLine(value).body
  if(stIsQuiet(body))return ''
  const terminal=stTerminal(body)
  return terminal ? terminal.body : body
}

function stReply(db,chat,role,id,text,hasImages=false,alreadySpoke=false,afterRead=false){
  if(typeof text!=='string')return text
  const msg=db.messagesById[id]
  if(!msg||msg.orchestrationRunId||msg.orchestrationKind)return stIsQuiet(text)?'<ST_QUIET>':stMemoLine(text).body
  const schedule=chat.otWave?.messageId===id?chat.otWave:null
  if(msg.cancelledPoll||scheduleControl(schedule,role,text))return '<ST_QUIET>'
  const parsed=stMemoLine(text.trimEnd())
  if(parsed.invalid&&typeof logTeamEvent==='function'){
    const incomplete=/^\s*<ST[_:]MEMO:[^>\r\n]*$/m.test(text)
    const mixed=/^\s*<ST[_:]MEMO:[^>\r\n]+>\s*\n\s*\S/m.test(text)
    logTeamEvent(role,incomplete?'partialTag':mixed?'mixedReceipt':'badSyntax')
  }
  const publicBody=publicNoteText(db,role,parsed.body,afterRead)
  if(publicBody!==parsed.body){
    // Do not forward a blocked reply to other members or interpret a trailing handoff.
    parsed.body=''
  }
  stSaveNote(db,role,parsed.invalid?{op:'INVALID'}:parsed.note)
  const terminal=stTerminal(parsed.body)
  const body=terminal && !terminal.targets && terminal.body ? terminal.body : parsed.body
  const w=stActive(chat,id)
  if(!hasImages&&terminal?.kind==='DEFER'&&!terminal.body){
    deferReply(w,role.id)
    return '<ST_QUIET>'
  }
  if(!hasImages&&!/^(?: {4}| {0,3}\t)/.test(body)&&(stIsQuiet(body)||otQuietMatch(body,role.replyAttemptId))){
    if(alreadySpoke)return '<ST_QUIET>'
    schedule?.quiet?.push(role.id)
    const wave=chat.otWave?.messageId===id?chat.otWave:null
    const phase=wave?.groups?.[wave.index]?.deferred?'defer':wave?.calls?.some(call=>call.to===role.id)?'call':'main'
    if(typeof logTeamEvent==='function')logTeamEvent(role,'quiet_'+phase)
    chat.stQuietSeq=(chat.stQuietSeq||0)+1
    chat.stQuiet=[...(chat.stQuiet||[]),{seq:chat.stQuietSeq,id:role.id,name:role.name,turn:id,phase}].slice(-32)
    return '<ST_QUIET>'
  }
  if(!body.trim()&&!hasImages)return '<ST_QUIET>'
  if(hasImages&&stIsQuiet(body))return ''
  const result=stFinish(db,chat,role,id,body)
  if(schedule&&(hasImages||result!=='<ST_QUIET>'))schedule.spoke=true
  return hasImages&&result==='<ST_QUIET>'?'':result
}
