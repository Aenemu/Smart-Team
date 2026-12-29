import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const source = fs.readFileSync('dist/'+process.argv[2]+'/background.js', 'utf8')
function moduleText(file) {
  const start = source.indexOf('// src/background/'+file+'.js\n')
  assert(start >= 0, file)
  return source.slice(start,source.indexOf('\n;\n// ',start))
}
const modules = ['contextSync','promptBuilder','promptContext','privateNotes','reports','replyControl','promptSession','exchange','rolePromptDelivery']
const api = vm.runInNewContext(modules.map(moduleText).join('\n;') +
  ';({buildUnsyncedContext,buildGroupPrompt,stPrompt,stConfirm,stVaults,stOwner,stSaveNote})',
  {normalizeLanguage:lang=>lang,contextCharBudgetForRole:()=>6000})
const role={id:'g',name:'Gemini',chatSite:'gemini',contextCursor:1}
const roles=[role,{id:'c',name:'Claude',chatSite:'claude'}]
const store={settings:{language:'zh-CN'}}
const message={id:'msg',seq:5,type:'user',content:'hello'}
const chat={id:'chat',messageIds:['before','hidden','own','new','msg']}
const history=[
  {id:'before',seq:1,type:'user',content:'skip earlier'},
  {id:'hidden',seq:2,type:'user',content:'skip targeted',targetRoleIds:['c']},
  {id:'own',seq:3,type:'assistant',roleId:'g',content:'skip own'},
  {id:'new',seq:4,type:'assistant',roleId:'c',roleName:'Claude',content:'visible'},
  message
]
const context=api.buildUnsyncedContext(chat,role,history,message,6000,'zh-CN')
assert.equal(context.contextText,'Claude：visible')
assert.equal(context.latestSeq,5)
assert.equal(api.buildUnsyncedContext(chat,role,history,message,3,'zh-CN').contextText,'ble')
const input={store,role,roles,chat,userMessage:message,language:'zh-CN',unsyncedContext:context}
const full=api.buildGroupPrompt(input)
assert(!full.includes('skip'))
assert.equal(full.split('hello').length,2)
console.log('PASS visible context only, bounded history and no duplicate latest message')

const owner=api.stOwner(store,role)
const vault={records:{[owner]:{version:1,text:'private-fixture'}}}
api.stVaults.set(store,vault)
const frame={tabId:1,frameId:2}
const prompt=(attempt)=>api.stPrompt(input,attempt,full,context,frame)
assert.match(prompt('start'),/發言隊列中「\+」.*「→」/)
assert.match(prompt('start'),/ST_QUIET/)
assert.match(prompt('start'),/ST_RESULT:ADD:LIMIT/)
api.stConfirm(role,'start')
input.userMessage={id:'second',seq:6,type:'user',content:'second',references:[{contentSnapshot:'selected'}]}
chat.stQuietSeq=1
chat.stQuiet=[{seq:1,id:'c',name:'Claude',turn:'second'}]
vault.records[owner]={version:2,text:'updated-fixture'}
for(const id of ['failed','retry']){
  const text=prompt(id)
  assert.match(text,/Claude 已閉言/)
  assert.match(text,/updated-fixture/)
  assert.match(text,/selected/)
  assert.doesNotMatch(text,/發言隊列中|ST_QUIET|ST_RESULT|ST_FEEDBACK|visible/)
  assert(!JSON.stringify(role).includes('fixture'))
}
api.stConfirm(role,'failed')
assert.equal(role.stPending.attempt,'retry')
assert.equal(role.stNoteVersion,1)
api.stConfirm(role,'retry')
assert.equal(role.stNoteVersion,2)
assert.equal(role.stQuietSeen,1)
input.userMessage={id:'third',seq:7,type:'user',content:'third'}
assert.doesNotMatch(prompt('third'),/已閉言|fixture|ST_QUIET/)
console.log('PASS incremental quote, failed send, stale acknowledgement and one-time private hints')

vault.records[owner]={version:3,text:'changed-elsewhere'}
api.stConfirm(role,'third')
api.stSaveNote(store,role,{op:'CLEAR'})
assert.equal(role.stNoteIssue,'changed')
assert.equal(vault.records[owner].text,'changed-elsewhere')
input.userMessage={id:'fourth',seq:8,type:'user',content:'fourth'}
assert.match(prompt('fourth'),/changed-elsewhere/)
assert.equal(api.stOwner(store,{...role,name:'Renamed'}),owner)
assert.notEqual(api.stOwner(store,roles[1]),owner)
console.log('PASS cross-chat conflict guard, name-independent owner and private note separation')

assert.equal(role.contextCursor,5)
const priorCursor=role.contextCursor
const pending=api.stPrompt(input,'next-attempt',full,{...context,latestSeq:13},frame)
assert.equal(role.contextCursor,priorCursor)
api.stConfirm(role,'old-attempt')
assert.equal(role.contextCursor,priorCursor)
api.stConfirm(role,'next-attempt')
assert.equal(role.contextCursor,13)
console.log('PASS role cursor advances only for an accepted prompt attempt')

const faults=[],requests=[]
const receipts=vm.runInNewContext(moduleText("noteReceipt")+";({takeNoteResult,externalNoteReceipt})",{
  normalizeLanguage:v=>v,stIsQuiet:t=>t==="<ST_QUIET>",recordNoteFault:async()=>{},logTeamEvent:()=>{}
})
const receiptRole={stNoteResult:"ADD"}
const resultText=receipts.takeNoteResult(receiptRole,store)
assert.equal(resultText,'<ST_RESULT:ADD:OK>')
assert.equal(receipts.takeNoteResult(receiptRole,store),undefined)
const simulated={async complete(input){
 requests.push(input.prompt)
 return {content:requests.length===1?"<ST_QUIET>":"<ST_FEEDBACK:fixture-private>"}
}}
for(let i=0;i<2;i++)await receipts.externalNoteReceipt({async sendError(text){faults.push(text)}},simulated,{model:{},prompt:"fixture-private"},resultText,{aborted:false})
assert.equal(requests.length,2)
assert.equal(requests[0],resultText+'\nReply only <ST_QUIET>')
assert.equal(faults.length,1)
assert.doesNotMatch(JSON.stringify({requests,faults}),/fixture-private/)
console.log('PASS mocked external acknowledgement, one request per receipt and sanitized faults')

role.stSession.key=role.stSession.key.replace('[155,','[140,')
input.userMessage={id:'upgrade',seq:14,type:'user',content:'upgrade'}
assert.match(prompt('upgrade'),/ST_RESULT:ADD:LIMIT/)
api.stConfirm(role,'upgrade')
input.userMessage={id:'resume',seq:15,type:'user',content:'resume'}
assert.doesNotMatch(prompt('resume'),/ST_RESULT|ST_FEEDBACK/)
const fixture={...role,stNoteOwner:owner,stNoteVersion:3}
api.stSaveNote(store,fixture,{op:'ADD',text:'changed-elsewhere'})
assert.equal(receipts.takeNoteResult(fixture),'<ST_RESULT:ADD:SAME>')
fixture.stNoteVersion=2
api.stSaveNote(store,fixture,{op:'CLEAR'})
assert.equal(receipts.takeNoteResult(fixture),'<ST_RESULT:CLEAR:CONFLICT>')
console.log('PASS receipt rules refresh once on upgrade, duplicate and conflict results')

const queryParser=vm.runInNewContext(moduleText('replyControl')+';'+moduleText('noteRead')+';stReadRequest')
for(const text of ['例子 <ST_MEMO:READ>','> <ST_MEMO:READ>','    <ST_MEMO:READ>','例子\n```\n<ST_MEMO:READ>','~~~\n<ST_MEMO:SEARCH:x>\n~~~','<ST_MEMO:READ>\n後文','<ST_MEMO:ADD:x>\n<ST_MEMO:READ>','<ST_MEMO:READ>\n<ST_MEMO:SEARCH:x>','<ST_SEND:Claude>\n<ST_MEMO:READ>','請看\n`<ST_MEMO:READ>`'])assert.equal(queryParser(text),null)
assert.equal(queryParser('正文\r\n\r\n<ST_MEMO:READ>').body,'正文')
console.log('PASS lookup suffix excludes examples, quotes, code, mixed controls and body text')

{
 const room={id:'c',roleIds:['x'],messageIds:['m'],otWave:{messageId:'m'}}
 const member={id:'x',chatId:'c',status:'thinking',updatedAt:100,replyAttemptId:'a',lastPromptMessageId:'m'}
 const prompt={type:'user',id:'m',chatId:'c',deliveryStatus:{x:'sent'}}
 const state={chatsById:{c:room},rolesById:{x:member},messagesById:{m:prompt},settings:{agentControlEnabled:true}}
 const recorded=[]
 const sandbox={
   replyOrderServices:{now:()=>300101,getChatStatusFromRoles:()=>'error'},
   mutateStore:async fn=>({result:fn(state)}),
   logTeamEvent:(_,code)=>recorded.push(code),isControlRecord:x=>x&&typeof x==='object'
 }
 const logic=vm.runInNewContext(['messageHandlers','pullBackground','reports','controlHandlers'].map(moduleText).join('\n;')+
    ';({settleInterruptedSeats,interruptedSeats,waitForTask})',sandbox)
 assert.equal(logic.interruptedSeats(state,{x:'frame'},300099).length,0)
 assert.equal(logic.interruptedSeats(state,{x:'writing'},300101).length,0)
 const old=structuredClone(state)
 member.replyAttemptId='new'
 assert.equal(await logic.settleInterruptedSeats(old,{x:'binding'}),false)
 assert.equal(await logic.settleInterruptedSeats(state,{x:'frame'}),true)
 assert.equal(prompt.deliveryStatus.x,'error')
 assert.equal(member.replyAttemptId,undefined)
 assert.deepEqual(recorded,['interrupted'])
 let time=0,reads=0
 const done=await logic.waitForTask({chatId:'c',messageId:'m',timeoutMs:4000},{
   now:()=>time,waitFor:async ms=>{time+=ms},
   loadTaskView:async (chat,msg,rev)=>{
      reads++
      if(reads===2){assert.equal(rev,1);return {revision:1,settings:state.settings}}
      if(reads===3)delete room.otWave
      return {...state,revision:reads===1?1:2}
   }
 })
 assert.equal(reads,3)
 assert.equal(done.timedOut,false)
 assert.equal(done.waveActive,false)
 console.log('PASS interruption grace, active generation, late errors and CLI waits for end of wave')
}

{
 const inspect=vm.runInNewContext(moduleText('promptContext')+';collectPromptHints',{normalizeLanguage:()=> 'zh',stOwner:()=> 'a',stNote:()=>({text:'',version:0})})
 const chat={stQuiet:['main','supplement','call','defer'].map((phase,i)=>({seq:i+1,id:'c',turn:'y',name:'Claude',phase}))}
 const rendered=inspect({role:{id:'x'},store:{settings:{}},chat,userMessage:{id:'y'}},false).text
 for(const name of ['正常回合','補充回合','指定接話','延後發言'])assert.ok(rendered.includes('['+name+'] Claude 已閉言'))
 console.log('PASS private prompt includes distinct quiet phases')
}
{
 const request={...message,stTask:true}
 const wave={messageId:request.id,round:2,limit:5,loop:true,index:0,auto:true,voters:['g','c'],calls:[],groups:[{ids:['g','c']}]}
 const record={chatId:chat.id,sourceMessageId:request.id,type:'assistant',status:'received',roleId:'g',stFile:{id:'local'},content:'private report body'}
 const check=(row,extra={})=>{
   const current={...role,stSession:undefined,stPending:undefined}
   const info={...input,role:current,chat:{...chat,otWave:wave},userMessage:request,messages:[row]}
   const initial=api.stPrompt(info,'first',full,context,frame)
   api.stConfirm(current,'first')
   Object.assign(wave.groups[0],extra)
   const next=api.stPrompt(info,'again',full,context,frame)
   wave.groups[0]={ids:['g','c']}
   return {initial,next}
 }
 const {initial,next}=check(record)
 assert.match(initial,/你已提交本任務/)
 assert.match(next,/你已提交本任務/)
 assert.match(next,/Gemini \+ Claude/)
 assert.doesNotMatch(next,/現在輪到你|私人資料|private report body|【任務回報】/)
 for(const diff of [{roleId:'c'},{status:'error'},{chatId:'other'},{sourceMessageId:'other'},{stFile:undefined}]){
   const fresh=check({...record,...diff}).next
   assert.doesNotMatch(fresh,/你已提交/)
   assert.match(fresh,/【任務回報】/)
 }
 for(const extra of [{poll:true},{offer:{by:'Claude',owner:'c',offer:'FIRST'}}]){
   assert.doesNotMatch(check(record,extra).next,/已提交|ST_REPORT|【任務回報】/)
 }
 console.log('PASS task prompt follows actual saved report, role isolation, failed writes, poll, handoff and reconnect')
}
