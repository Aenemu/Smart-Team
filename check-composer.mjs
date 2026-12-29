import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const base='dist/'+process.argv[2]+'/'
const code=fs.readFileSync(base+'content.js','utf8')
const part=(from,to)=>{const a=code.indexOf(from),b=code.indexOf(to,a);assert(a>=0&&b>a,from);return code.slice(a,b)}
const body=part('function otComposer(adapter)','// src/content/session.js').trim().replace(/;$/, '')
for(const id of ['chatgpt','gemini','claude','grok','deepseek']){
 let now=0,writing=false,after=false
 const turn={messageId:'m',replyAttemptId:'a',chatId:'c',roleId:id,marker:'OTQUIET0123456789ABCD'}
 const user={closest:()=>null,textContent:'previous',compareDocumentPosition:()=>after?4:2}
 const answer={closest:()=>null,contains:()=>true,textContent:'old',cloneNode(){return {textContent:this.textContent,querySelectorAll:()=>[]}}}
 let questions=[user],answers=[answer]
 const document={querySelectorAll:q=>q.startsWith('button')?[]:q.includes('user')?questions:answers}
 const otState={confirmed:false}
 const reader=vm.runInNewContext(part('function otReader(','const otFrameReader=')+';otReader',{Date:{now:()=>now},document})(
   {id,otState,readResponseText:node=>node.textContent,isGenerating:()=>writing,getConversationSnapshot:()=>({})},
   {getActivePrompt:()=>turn,getAssignedRole:()=>turn,getAssignedChatId:()=>turn.chatId})
 const prefix='這是正在測試的群聊訊息，為了確認長訊息被摺疊時仍然能辨認，需要多寫一些文字。'
 reader.start(prefix+turn.marker)
 assert.equal(reader.query(turn).stage,'confirm')
 user.textContent='test '+turn.marker
 assert.equal(reader.query(turn).stage,'answer')
 after=true;writing=true;answer.textContent='收到'
 assert.equal(reader.query(turn).stage,'writing')
 writing=false
 assert.equal(reader.query(turn).stage,'stable')
 now+=4000;answer.textContent='收到了。'
 assert.equal(reader.query(turn).stage,'stable')
 now+=4000
 assert.equal(reader.query(turn).content,'收到了。')
 assert.equal(reader.query({...turn,replyAttemptId:'b'}).stage,'changed')
 user.textContent=prefix+'顯示更多'
 assert.equal(reader.query(turn).stage,'stable')
 now+=4000
 assert.equal(reader.query(turn).content,'收到了。')
 user.textContent=prefix+'OTQUIET11111111111111'
 assert.equal(reader.query(turn).stage,'different')
 user.textContent='#ST012345\u200b6789 ABCD'
 assert.equal(reader.query(turn).stage,'stable')
 questions=[]
 reader.start(prefix+turn.marker)
 assert.equal(reader.query(turn).stage,'confirm')
 const extra={...answer,textContent:'新的回答',contains(el){return this===el}}
 answer.contains=el=>el===answer
 answers.push(extra)
 assert.equal(reader.query(turn).stage,'confirm')
 otState.confirmed=true
 assert.equal(reader.query(turn).stage,'stable')
 now+=4000
 assert.equal(reader.query(turn).content,'新的回答')
 answers.push({...extra,textContent:'再一則'})
 assert.equal(reader.query(turn).stage,'count')
 console.log('PASS missing prompt, folded prompt, broken marker, stale and multiple replies '+id)
 console.log('PASS pull reader rejects previous turn, streaming and stale attempts '+id)
}
assert(code.includes('x = otComposer(Et())'))
assert(code.includes('noRetry: true'))
const sentence='請以「Claude」身分回覆。你可以參考、補充或反駁其他成員觀點。請使用中文回覆，除非使用者明確要求其他語言。'
const payload='多行訊息\n\n'+sentence+'\n確認這一行。'
function fixture(id,tag,attrs,options={}){
 let now=0, clicks=0, submitted='',stops=0,pasteCount=0,selected,active
 const document={activeElement:null,getSelection:()=>sel,createRange:()=>({selectNodeContents(el){selected=el}}),execCommand:(cmd,_,value)=>{if(!options.blockInsert){active.textContent=value;return true}return false},createElement:tag=>new El(tag)}
 const sel={removeAllRanges(){},addRange(){this.anchorNode=selected;this.focusNode=selected}}
 const is=(e,s)=>s.split(',').some(selector=>{
   const p=selector.trim()
   if(p==='[contenteditable]:not([contenteditable="false"])')return e.hasAttribute('contenteditable')&&e.attrs.contenteditable!=='false'
   if(p==='input:not([type="text"])')return e.tag==='input'&&e.attrs.type!=='text'
   if(p.startsWith('.'))return e.attrs.class?.split(' ').includes(p.slice(1))
   if(p.startsWith('#'))return e.id===p.slice(1)
   const m=p.match(/^([a-z0-9-]*)\[([\w-]+)(?:="([^"]*)")?\]$/)
   return m?(!m[1]||e.tag===m[1])&&e.hasAttribute(m[2])&&(m[3]===undefined||e.attrs[m[2]]===m[3]):e.tag===p
 })
 class El{
   constructor(tag,attrs={}){Object.assign(this,{tag,attrs,id:attrs.id,isConnected:true,value:'',textContent:'',children:[],childNodes:[],nodeType:1})}
   get innerText(){return this.textContent.replaceAll('\n','\n\n')}
   getAttribute(k){return this.attrs[k]??null}
   hasAttribute(k){return k in this.attrs}
   matches(s){return is(this,s)}
   closest(s){return this.matches(s)?this:this.parentElement?.closest(s)}
   querySelectorAll(s){return this.children.filter(el=>el.matches(s))}
   querySelector(s){return this.querySelectorAll(s)[0]}
   getBoundingClientRect(){return this.attrs.hide?{width:0,height:0}:{width:160,height:40}}
   getRootNode(){return this.root||document}
   focus(){active=this;this.getRootNode().activeElement=this}
   contains(el){return el===this}
   dispatchEvent(ev){if(ev.type==='paste'){pasteCount++;if(options.paste)this.textContent=ev.clipboardData.getData('text/plain')}return true}
   append(child){this.children.push(child)}
   replaceChildren(...els){this.children=this.childNodes=els;this.textContent=els.map(e=>e.textContent).join('\n')}
 }
 const el=new El(tag,attrs),send=new El('button',{'aria-label':options.label||'傳送訊息'}),form=new El('form')
 const decoy=new El('textarea',{'aria-label':'Search messages'}), hidden=new El(tag,{...attrs,hide:true})
 const voice=new El('button',{'aria-label':'Send voice message'})
 voice.click=()=>assert.fail('voice was clicked')
 form.children=[el,voice,send];el.parentElement=voice.parentElement=send.parentElement=form
 const stop=new El('button',{'aria-label':'停止生成'})
 stop.click=()=>stops++
 send.click=()=>{clicks++;submitted=el.value||el.textContent;if(!options.stuck){el.value=el.textContent='';form.children=[el,stop]}}
 const host=new El('rich-textarea')
 const list=s=>now<(options.delay||0)?[]:form.querySelectorAll(s)
 if(options.shadow){
    host.shadowRoot={host,querySelectorAll:list}
    el.root=host.shadowRoot
 }
 document.querySelectorAll=s=>s==='*'?[host]:[hidden,decoy].filter(e=>e.matches(s)).concat(options.shadow?[]:list(s))
 class DataTransfer{setData(k,v){this[k]=v}getData(k){return this[k]}}
 class Ev{constructor(type,values){this.type=type;Object.assign(this,values)}}
 const scope={we:()=>!options.standalone,w:{getAssignedRole:()=>({roleId:id})},document,DataTransfer,ClipboardEvent:Ev,InputEvent:Ev,Event:Ev,HTMLInputElement:El,HTMLTextAreaElement:El,getComputedStyle:()=>({}),Date:{now:()=>now},setTimeout:(cb,ms)=>{now+=ms;queueMicrotask(cb)}}
 const driver=vm.runInNewContext(body+';otComposer',scope)({id})
 return {driver,el,decoy,hidden,summary:()=>({clicks,submitted,stops,pasteCount,now})}
}
for(const [id,tag,attrs,opts] of [
 ['chatgpt','textarea',{id:'prompt-textarea'},{label:'送出',delay:9800}],
 ['chatgpt','div',{id:'prompt-textarea',contenteditable:'plaintext-only'},{label:'Send prompt'}],
 ['gemini','div',{contenteditable:''},{shadow:true,paste:true}],
 ['gemini','div',{contenteditable:'true',class:'ql-editor'},{paste:true}],
 ['claude','div',{contenteditable:'true','data-testid':'chat-input'},{paste:true}],
 ['claude','div',{contenteditable:'true',class:'ProseMirror'},{blockInsert:true,label:'送信'}],
 ['deepseek','textarea',{name:'search',placeholder:'傳送訊息給 DeepSeek'},{}],
 ['grok','textarea',{'aria-label':'Ask Grok'},{label:'Submit'}]
]){
 const f=fixture(id,tag,attrs,opts)
 await f.driver.fillAndSend(payload)
 assert.equal(f.summary().submitted,payload)
 assert.equal(f.summary().clicks,1)
 assert.equal(f.hidden.textContent+f.decoy.value,'')
 assert.equal(await f.driver.stopGenerating(),true)
 assert.equal(f.summary().stops,1)
}
console.log('PASS simulated native, rich text, multiline, open shadow root, delayed fields, localized send and stop')
for(const [id,tag,attrs,opts] of [
 ['chatgpt','div',{id:'prompt-textarea',contenteditable:'true'},{paste:true}],
 ['chatgpt','div',{id:'prompt-textarea',contenteditable:'true'},{blockInsert:true}],
 ['chatgpt','textarea',{id:'prompt-textarea'},{}],
 ['gemini','div',{class:'ql-editor',contenteditable:'true'},{paste:true}],
 ['claude','div',{'data-testid':'chat-input',contenteditable:'true'},{}],
 ['deepseek','textarea',{name:'search',placeholder:'傳送訊息給 DeepSeek'},{}],
 ['grok','textarea',{'aria-label':'Ask Grok'},{}]
]){
 const f=fixture(id,tag,attrs,opts)
 const field=tag==='textarea'?'value':'textContent'
 const old='私人手寫草稿，不能混入群聊。'
 f.el[field]=old
 await assert.rejects(f.driver.fillAndSend(payload,false),/草稿/)
 assert.equal(f.el[field],old)
 await f.driver.fillAndSend(payload)
 assert.equal(f.summary().submitted,payload)
 assert.equal(f.summary().clicks,1)
}
{
 const mk=()=>fixture('claude','textarea',{'data-testid':'chat-input'})
 const retry=mk()
 let resets=0
 await retry.driver.fillAndSend(payload,true,()=>{
   if(retry.el.value && resets<2){retry.el.value='';resets++}
   return true
 })
 assert.equal(resets,2)
 assert.equal(retry.summary().clicks,1)
 assert.equal(retry.summary().submitted,payload)
 const fail=mk()
 let attempts=0
 await assert.rejects(fail.driver.fillAndSend(payload,true,()=>{
   if(fail.el.value){attempts++;fail.el.value=''}
   return true
 }),/沒有完整保留/)
 assert.equal(attempts,3)
 assert.equal(fail.summary().clicks,0)
 const cancel=mk()
 await assert.rejects(cancel.driver.fillAndSend(payload,true,()=>{
   cancel.el.value=''
   return cancel.summary().now<350
 }),/取消/)
 assert.equal(cancel.summary().clicks,0)
 console.log('PASS lost input retries at most three fills, one click, cancellation stops retries')
}
const standalone=fixture('chatgpt','textarea',{id:'prompt-textarea'},{standalone:true})
standalone.el.value='一般分頁的草稿'
await assert.rejects(standalone.driver.fillAndSend(payload),/保留/)
assert.equal(standalone.el.value,'一般分頁的草稿')
const changed=fixture('chatgpt','div',{id:'prompt-textarea',contenteditable:'true'},{paste:true})
changed.el.textContent='原本的文字'
await assert.rejects(changed.driver.fillAndSend(payload,true,()=>{
 if(changed.summary().now>=150)changed.el.textContent=payload+'手寫新文字'
 return true
}),/未傳送/)
assert.equal(changed.summary().clicks,0)
console.log('PASS automatic replacement of handwritten drafts, manual mode and concurrent edits protected')
for(const id of ['chatgpt','gemini','claude','grok','deepseek']){
 let now=0,count=0,assigned=0
 const timers=new Map(), rows=[],messages=[]
 const setTimeout=(fn,ms)=>{timers.set(++count,{fn,due:now+ms});return count}
 const clearTimeout=k=>timers.delete(k)
 const sandbox={Date:{now:()=>now},setTimeout,clearTimeout,window:{setTimeout,clearTimeout}}
 const {Fe,createReplyObserver}=vm.runInNewContext(part('// src/content/replyTimeout.ts','// src/content/logger.js')+part('// src/content/roleSession.ts','// src/content/sites/waitForElement.ts')+';({Fe,createReplyObserver})',sandbox)
 const log={debug(){},warn(){},info(){}}
 const siteAdapter={id,getConversationId:()=>id,getConversationSnapshot:()=>({}),getResponseContainers:()=>rows,readResponseText:r=>r.text,isGenerating:()=>false,readResponseTextFromCopy(){assert.fail('clipboard')}}
 const roleSession=Fe({log,siteAdapter,onAssigned(){assigned++}})
 const role={roleId:id,chatId:'chat'}
 roleSession.assignRole(role)
 const handler=createReplyObserver({siteAdapter,log,roleSession,sendRuntimeMessage:async msg=>{
   messages.push(msg)
   if(messages.length===1)throw Error('transient')
   return {ok:true}
 }})
 handler.capturePromptReplyBaseline('test')
 roleSession.startPrompt('test','attempt')
 handler.startReplyPolling('test','attempt')
 roleSession.assignRole({...role})
 assert.equal(assigned,1)
 rows.push({text:'嗯，收到了。',contains:()=>false})
 for(let j=0;j<12&&timers.size;j++){
   const [key,{fn,due}]=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0]
   timers.delete(key);now=due;fn()
   await new Promise(r=>setImmediate(r))
 }
 assert.equal(messages.length,2)
 assert.equal(messages[1].type,'TEAM_ROLE_REPLY')
 assert.equal(messages[1].content,rows[0].text)
 assert.equal(messages[1].replyAttemptId,'attempt')
 assert.equal(roleSession.getActivePrompt(),undefined)
 console.log('PASS repeated frame assignment, short reply and report retry '+id)
}
const disabled=fixture('gemini','textarea',{'aria-label':'message'},{label:'Share'})
await assert.rejects(disabled.driver.fillAndSend(payload),/按鈕/)
assert.equal(disabled.summary().clicks,0)
const stuck=fixture('grok','textarea',{'aria-label':'Ask Grok'},{stuck:true})
await assert.rejects(stuck.driver.fillAndSend(payload),/未能確認/)
assert.equal(stuck.summary().clicks,1)
const cancel=fixture('chatgpt','textarea',{id:'prompt-textarea'},{delay:1500})
await assert.rejects(cancel.driver.fillAndSend(payload,true,()=>cancel.summary().now<600),/取消/)
assert.equal(cancel.summary().clicks,0)
const missing=fixture('gemini','textarea',{'aria-label':'Search messages'})
await assert.rejects(missing.driver.fillAndSend(payload),/找不到可用的對話輸入框/)
assert.equal(missing.summary().clicks,0)
console.log('PASS missing editor, unrelated controls, cancellation, no double click after uncertain submission')
const stopCode=part('function handleStopGenerationMessage(','function handleSendPromptMessage(')
let clears=0
const stop=vm.runInNewContext(stopCode+';handleStopGenerationMessage',{y:{info(){}},x:{otState:{clicked:true},stopGenerating:async()=>false},w:{getActivePrompt:()=>({messageId:'one'}),clearActivePrompt(){clears++}},H:{clearPromptReplyBaseline(){},clearReplyPolling(){}}})
assert.equal((await new Promise(cb=>stop({messageId:'old'},cb))).ok,false)
assert.equal(clears,0)
assert.equal((await new Promise(cb=>stop({messageId:'one'},cb))).localOnly,true)
assert.equal(clears,1)
console.log('PASS stale stop ignored, local cancellation when no remote stop is available')



// A virtual clock exercises the actual compiled observer and reporting code.
function replyFixture() {
  let now=0, serial=0, notify, generating=false, deliver=async()=>({ok:true})
  const timers=new Map(), rows=[], messages=[], errors=[]
  const setTimeout=(fn,ms)=>{timers.set(++serial,{fn,due:now+ms});return serial}
  const clearTimeout=id=>timers.delete(id)
  const sandbox={Date:{now:()=>now},setTimeout,clearTimeout,window:{setTimeout,clearTimeout},
    document:{body:{}},MutationObserver:class {
      constructor(fn){this.fn=fn}
      observe(){notify=this.fn}
      disconnect(){notify=undefined}
    }}
  const {Fe,createReplyObserver}=vm.runInNewContext(
    part('// src/content/replyTimeout.ts','// src/content/logger.js')+
    part('// src/content/roleSession.ts','// src/content/sites/waitForElement.ts')+
    ';({Fe,createReplyObserver})',sandbox)
  const log={debug(){},warn(){},info(){}}
  const siteAdapter={
    getConversationId:()=> 'room',getConversationSnapshot:()=>({}),getResponseContainers:()=>rows,
    readResponseText:row=>row.text,readResponseImages:row=>row.images || [],
    readResponseMarkdown:row=>row.markdown,isGenerating:()=>generating
  }
  const roleSession=Fe({log,siteAdapter})
  roleSession.assignRole({roleId:'r',chatId:'c'})
  const handler=createReplyObserver({siteAdapter,roleSession,log,
    sendRuntimeMessage:async msg=>{messages.push(msg);return deliver(msg)},
    reportRoleError:(...args)=>errors.push(args)})
  handler.startReplyReporting()
  async function tick(ms){
    const end=now+ms
    for(;;){
      const event=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0]
      if(!event||event[1].due>end)break
      const [id,{fn,due}]=event
      timers.delete(id);now=due;fn()
      await new Promise(resolve=>setImmediate(resolve))
    }
    now=end
  }
  return {rows,messages,errors,tick,roleSession,timers,
    start(attempt){handler.capturePromptReplyBaseline('msg');roleSession.startPrompt('msg',attempt);handler.startReplyPolling('msg',attempt)},
    row(text){return {text,contains:()=>false,isConnected:true}},
    notify(){notify?.([])},writing(value){generating=value},respond(fn){deliver=fn}}
}
{
 const f=replyFixture()
 f.rows.push(f.row('嗯'))
 f.start('one')
 f.rows[0]=f.row('嗯')
 f.notify()
 await f.tick(5000)
 assert.equal(f.messages.length,0)
 f.rows.push(f.row('嗯'))
 f.notify()
 await f.tick(5000)
 assert.equal(f.messages.length,1)
 assert.equal(f.messages[0].content,'嗯')
 assert.equal(f.timers.size,0)
 console.log('PASS old remounted row ignored, newly appended identical response reported once')
}
{
 const f=replyFixture()
 f.start('two')
 f.writing(true)
 f.rows.push(f.row('partial'))
 await f.tick(6000)
 f.writing(false)
 f.notify()
 await f.tick(2000)
 assert.equal(f.messages.length,0)
 f.rows[0].text='final'
 f.rows[0].markdown='**final**'
 f.notify()
 await f.tick(2500)
 assert.equal(f.messages.length,0)
 await f.tick(2000)
 assert.equal(f.messages.length,1)
 assert.equal(f.messages[0].content,'**final**')
 assert.equal(f.messages[0].contentFormat,'markdown')
 console.log('PASS streaming pause and changed final body restart stability checks')
}
{
 const f=replyFixture()
 let release
 f.respond(()=>new Promise(resolve=>{release=resolve}))
 f.start('old')
 f.rows.push(f.row('old'))
 await f.tick(4500)
 f.start('new')
 release({ok:true})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(f.roleSession.getActiveReplyAttemptId(),'new')
 f.respond(async()=>({ok:true}))
 f.rows.push({...f.row(''),images:[{sourceUrl:'image-a'}]})
 await f.tick(1500)
 f.rows[1].images=[{sourceUrl:'image-b'}]
 await f.tick(2600)
 assert.equal(f.messages.length,2)
 assert.equal(f.messages[1].images[0].sourceUrl,'image-b')
 assert.equal(f.messages[1].replyAttemptId,'new')
 console.log('PASS late report cannot clear newer attempt, image-only reply waits for final source')
}
{
 const f=replyFixture()
 f.start('timeout')
 await f.tick(119500)
 f.rows.push(f.row('last second'))
 await f.tick(600)
 assert.equal(f.messages.length,0)
 await f.tick(4000)
 assert.equal(f.messages.length,1)
 assert.equal(f.messages[0].content,'last second')
 assert.equal(f.errors.length,0)
 assert.equal(f.timers.size,0)
 console.log('PASS response arriving at timeout is checked before acceptance')
}

{
 const f=replyFixture()
 f.respond(async()=>({ok:false}))
 f.start('reject')
 f.rows.push(f.row('stable'))
 await f.tick(9000)
 assert.equal(f.messages.length,3)
 assert.equal(f.errors.length,1)
 assert.equal(f.errors[0][4],'reject')
 assert.equal(f.timers.size,0)
 console.log('PASS rejected reports have a bounded retry count and release timers')
}
{
 const read=vm.runInNewContext(part('// src/content/replyTimeout.ts','// src/content/logger.js')+';readReplyForResync')
 const rows=['original','unrelated longer message'].map(text=>({text,contains:()=>false}))
 const site={getResponseContainers:()=>rows,readResponseText:row=>row.text}
 assert.equal((await read(site,'original',{})).text,'original')
 rows.unshift({text:'original extended',contains:()=>false})
 assert.equal((await read(site,'original',{})).text,'original extended')
 console.log('PASS manual resync prefers matching content over unrelated longer answers')
}
