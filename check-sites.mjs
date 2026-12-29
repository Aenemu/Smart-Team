import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const src=fs.readFileSync('dist/'+process.argv[2]+'/content.js','utf8')
const pos=src.indexOf('window[Tt] ||')
assert.ok(pos>0)
const run=new vm.Script(src.slice(0,pos)+'return {site:x,session:w,tracker:H,reader:otFrameReader}})()')
{
 const extract=vm.runInNewContext(src.slice(src.indexOf('function otClaudeBody('),src.indexOf('return {createClaudeAdapter,'))+';otClaudeBody')
 const note='正在準備範例資料。'
 const paragraphs=['範例的第一段','範例的第二段','第三段','第四段']
 const block=(sel,text)=>({sel,text,contains(){return false},closest(){return null},querySelector(){return null},remove(){this.removed=true}})
 const test=(parts,expected)=>{
   const list=[block('.text-text-400',note),block('[role="status"]','Preparing example data'),...parts.map(t=>block('.standard-markdown',t)),block('time','上午12:18')]
   const el={closest(){return null},cloneNode(){return this},matches(){return false},querySelectorAll(s){return list.filter(n=>!n.removed&&s.split(',').includes(n.sel))}}
   assert.equal(extract(el,n=>n.text),expected)
   assert.ok(list.filter(n=>n.sel!=='.standard-markdown').every(n=>n.removed))
 }
 test([], '')
 test(paragraphs,paragraphs.join('\n\n'))
 test([note],note)
 test(['OTQUIET123456789ABCDE'],'OTQUIET123456789ABCDE')
 console.log('PASS Claude status only, four paragraphs, same wording in answer, timestamps and silence')
}
for(const [hostname,userCSS,bodyCSS] of [
 ['chat.deepseek.com','[data-message-author-role="user"]','[data-virtual-list-item-key] .ds-message .ds-markdown:not(.ds-think-content .ds-markdown)'],
 ['chatgpt.com','[data-user-message-bubble]','[data-chatgpt-assistant-response][data-final-response] [data-response-body]'],
 ['gemini.google.com','[data-testid="user-prompt-content"]','section[data-test-id="model-response"][data-turn-status="settled"] [data-model-response-turn-id]']
]){
 for(const quiet of [false,true]){
  let time=0,seq=0,question,answer,settled=false
  const timers=new Map(),replies=[]
  const turn={chatId:'room',roleId:'agent',messageId:'message',replyAttemptId:'attempt-123456789abcde',marker:'OTQUIET123456789ABCDE'}
  const expected=quiet?turn.marker:'測試成功'
  const element=(text,selector)=>({
    nodeType:1,tagName:'DIV',textContent:text,isConnected:true,childNodes:[{nodeType:3,textContent:text}],
    contains(el){return this===el},getAttribute(){return null},closest(css){return css==='[data-virtual-list-item-key]'?this:null},
    matches(css){return css.split(',').map(s=>s.trim()).includes(selector)},
    querySelectorAll(){return []},compareDocumentPosition(){return 4},cloneNode(){return this}
  })
  const document={
    querySelectorAll(css){
      const out=[]
      if(question?.matches(css))out.push(question)
      if(settled&&answer?.matches(css))out.push(answer)
      return out
    },
    querySelector(css){
      if(css.includes('latest-turn-exchange')&&answer)return {getAttribute:()=>settled?'settled':'streaming'}
      return this.querySelectorAll(css)[0]||null
    }
  }
  function setTimeout(f,ms){timers.set(++seq,{f,at:time+ms});return seq}
  const clearTimeout=k=>timers.delete(k)
  const ctx={document,location:{hostname,href:'https://'+hostname+'/',search:''},URL,console,
   Node:{TEXT_NODE:3,ELEMENT_NODE:1,DOCUMENT_FRAGMENT_NODE:11},window:{setTimeout,clearTimeout},
   Date:{now:()=>time},setTimeout,clearTimeout,chrome:{runtime:{onMessage:{addListener(){}},sendMessage(msg,cb){
     if(msg.type==='TEAM_ROLE_REPLY')replies.push(msg)
     cb({ok:true})
   }}}}
  const {site,session,tracker,reader}=run.runInNewContext(ctx)
  async function advance(until){
    while(timers.size){
      const [id,entry]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]
      if(entry.at>until)break
      timers.delete(id);time=entry.at;entry.f()
      await new Promise(r=>setImmediate(r))
    }
    time=until
  }
  session.assignRole({chatId:turn.chatId,roleId:turn.roleId})
  tracker.capturePromptReplyBaseline(turn.messageId)
  session.startPrompt(turn.messageId,turn.replyAttemptId)
  reader.start('本機測試'+turn.marker)
  site.otState.clicked=site.otState.confirmed=true
  tracker.startReplyPolling(turn.messageId,turn.replyAttemptId)
  question=element('本機測試'+turn.marker,userCSS)
  answer=element('未完成',bodyCSS)
  await advance(6500)
  assert.equal(replies.length,0)
  assert.notEqual(reader.query(turn).stage,'done')
  settled=true
  answer=element(expected,bodyCSS)
  assert.equal(site.getResponseContainers().length,1)
  assert.equal(site.findResponseContainer(answer),answer)
  assert.equal(reader.query(turn).stage,'stable')
  await advance(14500)
  assert.equal(reader.query(turn).content,expected)
  assert.deepEqual(replies.map(m=>m.content),[expected])
  for(const key of ['chatId','roleId','messageId','replyAttemptId'])assert.equal(replies[0][key],turn[key])
  console.log('PASS compiled script, new site markup, both paths, no partial output',hostname,quiet?'quiet':'normal')
 }
}
