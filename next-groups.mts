const variant=process.argv.at(-1)

import assert from 'node:assert/strict'
globalThis.fetch=()=>{throw Error('Offline test')}
globalThis.WebSocket=class { constructor(){throw Error('Offline test')} }
const expect=v=>({toHaveLength:n=>assert.equal(v.length,n)})
const vi={resetModules(){},stubGlobal(k,v){globalThis[k]=v},fn(f=()=>{}){let g=(...a)=>{g.mock.calls.push(a);return f(...a)};g.mock={calls:[]};g.mockResolvedValue=x=>{f=async()=>x;return g};return g}}
async function setupBackground(initialStore: OpenTeamStore) {
  vi.resetModules()
  const { STORE_KEY, loadStore } = {STORE_KEY:'openteam.groupStore',loadStore:()=>stored}
  const stored: Record<string, unknown> = { [STORE_KEY]: structuredClone(initialStore) }
  const listeners: Array<(message: RuntimeMessage, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean> = []
  const tabsSendMessage = vi.fn().mockResolvedValue({ ok: true })
  tabsSendMessage.respond=fn=>{globalThis[variant==='Firefox'?'browser':'chrome'].tabs.sendMessage=fn}
  vi.stubGlobal(variant==='Firefox'?'browser':'chrome', {
    runtime: {
      onInstalled: { addListener: vi.fn() },
      onMessage: { addListener: vi.fn(listener => listeners.push(listener)) },
      sendMessage: vi.fn().mockResolvedValue({ ok: true }),
      getURL: vi.fn((path: string) => `${variant==='Firefox'?'moz-extension':'chrome-extension'}://test/${path}`),
    },
    storage: {
      local: {
        get: vi.fn(async (key?: string | string[] | null) => {
          if (key === null || typeof key === 'undefined') return structuredClone(stored)
          if (Array.isArray(key)) return Object.fromEntries(key.map(item => [item, structuredClone(stored[item])]))
          return { [key]: structuredClone(stored[key]) }
        }),
        set: vi.fn(async (items: Record<string, unknown>) => Object.assign(stored, structuredClone(items))),
        remove: vi.fn(async (keys: string | string[]) => {
          for (const key of Array.isArray(keys) ? keys : [keys]) delete stored[key]
        }),
      },
    },
    tabs: { sendMessage: tabsSendMessage, create: vi.fn().mockResolvedValue({}), onRemoved: { addListener: vi.fn() } },
    action: { onClicked: { addListener: vi.fn() } },
  })
  await import('./dist/'+variant+'/background.js')
  expect(listeners).toHaveLength(1)
  return {
    tabsSendMessage,
    getStore: loadStore,
    invoke: (message: RuntimeMessage, sender = { tab: { id: 900 } as chrome.tabs.Tab, frameId: 0, url: 'https://gemini.google.com/app/test' }) => new Promise(resolve => listeners[0](message, sender, resolve)),
  }
}

type PromptCall = [number, { type?: string; roleId: string; messageId: string; content: string }, { frameId: number }]

function promptCalls(mock: ReturnType<typeof vi.fn>): PromptCall[] {
  return mock.mock.calls.filter(call => call[1]?.type === 'TEAM_SEND_PROMPT') as PromptCall[]
}

function firstPromptMessageId(mock: ReturnType<typeof vi.fn>): string {
  return promptCalls(mock)[0][1].messageId
}

function lastPromptMessageId(mock: ReturnType<typeof vi.fn>): string {
  const calls = promptCalls(mock)
  return calls[calls.length - 1][1].messageId
}

async function waitForPromptCallCount(mock: ReturnType<typeof vi.fn>, count: number): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (promptCalls(mock).length === count) return
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  expect(promptCalls(mock)).toHaveLength(count)
}

async function waitForCondition(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (condition()) return
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  expect(condition()).toBe(true)
}

function latestUserMessage(store: OpenTeamStore, chatId: string) {
  const chat = store.chatsById[chatId]
  const messages = chat.messageIds.map(messageId => store.messagesById[messageId])
  const message = [...messages].reverse().find(item => item?.type === 'user')
  if (!message) throw new Error('Expected a user message')
  return message
}

function makeStore(roleIds: string[]): OpenTeamStore {
  return {
    version: 5,
    chatOrder: ['chat-1'],
    chatsById: { 'chat-1': makeChat('chat-1', roleIds) },
    rolesById: Object.fromEntries(roleIds.map(roleId => [roleId, makeRole('chat-1', roleId)])),
    messagesById: {},
    roleTemplateOrder: [],
    roleTemplatesById: {},
    orchestrationFlowsById: {},
    orchestrationFlowOrderByChatId: { 'chat-1': ['flow-1'] },
    orchestrationRunsById: {},
    activeOrchestrationRunIdByChatId: {},
    settings: { defaultMode: 'independent', maxContextChars: 6000, defaultChatSite: 'gemini', externalModelOrder: [], externalModelsById: {}, agentControlEnabled: false, agentControlPort: 19305, language: 'en' },
  }
}

function makeChat(id: string, roleIds: string[]): GroupChat {
  return { id, name: id, mode: 'independent', roleIds, messageIds: [], nextMessageSeq: 1, status: 'ready', createdAt: 1, updatedAt: 1 }
}

function makeRole(chatId: string, id: string): GroupRole {
  return { id, chatId, name: id, status: 'ready', contextCursor: 0, createdAt: 1, updatedAt: 1 }
}

function makeFlow(chatId: string, stages: OrchestrationFlow['stages'], maxRounds = 1): OrchestrationFlow {
  return { id: 'flow-1', chatId, name: 'Flow', stages, maxRounds, createdAt: 1, updatedAt: 1 }
}

const names=['ChatGPT','Claude','Gemini','Grok']
const urls=['https://chatgpt.com/c/test','https://claude.ai/chat/test','https://gemini.google.com/app/test','https://grok.com/c/test']
const order=(process.argv[2]||'0101').split('').map(Number)
const store=makeStore(names)
store.settings.language='zh-CN'
store.chatsById['chat-1'].mode='collaborative'
names.forEach(n=>store.rolesById[n].chatSite=n.toLowerCase())
for(const [area,sites] of [['A',['chatgpt','claude','grok']],['B',['gemini']],['C',[]]]){
 const ids=sites.map(site=>area+site)
 const chat=makeChat(area,ids)
 store.chatsById[area]=chat
 store.chatOrder.push(area)
 ids.forEach((id,i)=>store.rolesById[id]={...makeRole(area,id),chatSite:sites[i]})
 for(const [j,type] of ['user','assistant','system','assistant'].entries()){
  const message={id:area+j,chatId:area,createdAt:j+1,seq:j+1,type,content:area+'Public'+j,roleId:type==='assistant'?ids[0]:undefined,roleName:ids[0],status:j===3?'error':'received',targetRoleIds:[ids[0]],mentionedRoleIds:[ids[0]]}
  store.messagesById[message.id]=message
  chat.messageIds.push(message.id)
 }
 chat.nextMessageSeq=5
}
store.chatsById['chat-1'].requireManualMention=true
store.chatsById['chat-1'].pollOrder=false
if(process.argv.includes('--mio')){
 const c=store.chatsById['chat-1']
 if(globalThis.testReportTask)store.settings.agentControlEnabled=true
 c.name='群聊'
 c.roleIds=names.slice(0,3)
 delete store.rolesById.Grok
 store.rolesById.ChatGPT.name='主持人'
 const test=await setupBackground(store)
 for(const [i,roleId] of c.roleIds.entries())await test.invoke({type:'TEAM_FRAME_ROLE_READY',chatId:c.id,roleId},{tab:{id:101+i},frameId:i+1,url:urls[i]})
 if(globalThis.testReportTask){await globalThis.testReportTask(test,c,names,urls,promptCalls);process.exit(0)}
 const send=publisherId=>test.invoke({type:'GROUP_MESSAGE_SEND',chatId:c.id,raw:'@所有人 測試任務',publisherId})
 assert.equal((await send('outside')).ok,false)
 const out=await send('ChatGPT')
 assert.ok(out.ok,out.error)
 assert.equal(out.message.senderRoleId,'ChatGPT')
 assert.equal(out.message.senderName,'主持人')
 const sent=promptCalls(test.tabsSendMessage).map(x=>x[1])
 assert.deepEqual(sent.map(m=>m.roleId).sort(),['Claude','Gemini'])
 for(const m of sent) assert.ok(JSON.stringify(m).includes('主持人 發布的任務'))
 console.log('PASS Mio task sender and recipients')
 process.exit(0)
}
const h=await setupBackground(store)
const invoke=(type,payload)=>h.invoke({type,...payload})
const initial=(await invoke('GROUP_STORE_GET',{})).store
assert.equal(initial.settings.defaultMode,'collaborative')
assert.equal(initial.chatsById.A.mode,'collaborative')
assert.equal(initial.chatsById.A.messageIds.length,4)
assert.equal(initial.messagesById.A1.content,'APublic1')
console.log('PASS migrated independent chat without losing history')
const create=(chatId,name,chatSite)=>invoke('GROUP_ROLE_CREATE',{chatId,name,chatSite,modelSource:'site'})
const original=await create('C','Claude','claude')
assert.ok(original.ok,original.error)
assert.ok(!original.role.systemPrompt && !original.role.templateId)
assert.equal((await create('C','Another','claude')).ok,false)
assert.equal((await invoke('GROUP_ROLE_UPDATE',{roleId:'Claude',patch:{modelSource:'site',chatSite:'gemini'}})).ok,false)
const batch=await invoke('GROUP_ROLES_CREATE_BATCH',{chatId:'C',items:['a','b'].map(name=>({source:'temporary',name,modelSource:'site',chatSite:'gemini'}))})
assert.equal(batch.ok,false)
console.log('PASS individual, alternate names, batch, switch')
const clean=await invoke('GROUP_ROLE_DELETE',{roleId:original.role.id})
assert.ok(clean.ok)
assert.deepEqual(clean.store.chatsById.C.roleIds,[])
for(const [i,roleId] of names.entries())await h.invoke({type:'TEAM_FRAME_ROLE_READY',chatId:'chat-1',roleId},{tab:{id:101+i},frameId:i+1,url:urls[i]})
async function send(raw,roleIds,check){
 const before=promptCalls(h.tabsSendMessage).length
 const result=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw})
 assert.ok(result.ok,result.error)
 const calls=promptCalls(h.tabsSendMessage).slice(before)
 assert.deepEqual(calls.map(c=>c[1].roleId).sort(),roleIds.slice().sort())
 for(const [,msg] of calls){
   check(msg)
   const i=names.indexOf(msg.roleId)
   const ret=await h.invoke({type:'TEAM_ROLE_REPLY',chatId:'chat-1',roleId:msg.roleId,messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,content:'ack'},{tab:{id:101+i},frameId:i+1,url:urls[i]})
   assert.ok(ret.ok,ret.error)
 }
}
await send('預設傳送',names,()=>{})
await send('請 @Claude 看看',['Claude'],()=>{})
await send('一起討論 @Gemini、@ChatGPT。',['Gemini','ChatGPT'],()=>{})
assert.equal((await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'我想請 @未知成員 回答'})).ok,false)
await send('＠claude請回答',['Claude'],()=>{})
await send('恢復全員',names,()=>{})
console.log('PASS old manual group now broadcasts, inline mentions only affect this turn')
await send('@all offline-test',names,msg=>{
 assert.ok(!msg.content.includes("請以「") && !msg.content.includes("請使用中文回覆") && msg.content.includes("#ST") && !msg.content.includes("OTQUIET"))
 assert.ok(!/[ABC]Public|其他群聊近期節錄|Recent excerpts from other group chats/.test(msg.content))
})
console.log('PASS other rooms excluded from prompts')
await send('@Grok only',['Grok'],m=>assert.ok(!m.content.includes('APublic1')))
assert.equal((await create('A','Second','grok')).ok,false)
console.log('PASS Grok direct delivery and deduplication')
const removed=await invoke('GROUP_ROLE_DELETE',{roleId:'Aclaude'})
assert.ok(removed.ok,removed.error)
await send('@Claude after-exit',['Claude'],m=>assert.ok(!m.content.includes('APublic'),m.content))
console.log('PASS leave and @ targeting')
const back=await create('A','different','claude')
assert.ok(back.ok,back.error)
await send('@Claude after-join',['Claude'],m=>assert.ok(!m.content.includes('APublic1')))
console.log('PASS rejoin with new display name')
const change=(patch)=>invoke('GROUP_ROLE_UPDATE',{roleId:'Grok',patch})
const loaded=(await invoke('GROUP_STORE_GET',{})).store
const beforeName=structuredClone(loaded.rolesById.Grok)
const elsewhere=loaded.rolesById.Agrok.name
for(const name of ['  ','@all','所有人','all','Orchestration','clAUDe','bad name','名'.repeat(51)]){
 assert.equal((await change({name})).ok,false,name)
}
assert.equal((await change({chatSite:'deepseek'})).ok,false)
const renamed=await change({name:'  小星  '})
assert.equal(renamed.ok,true,renamed.error)
assert.equal(renamed.siteChanged,false)
assert.equal(renamed.role.name,'小星')
assert.equal((await invoke('GROUP_STORE_GET',{})).store.rolesById.Grok.name,'小星')
assert.equal(renamed.store.rolesById.Agrok.name,elsewhere)
for(const key of Object.keys(beforeName).filter(key=>!['name','updatedAt'].includes(key)))assert.deepEqual(renamed.role[key],beforeName[key],key)
assert.equal((await create('chat-1','AnotherGrok','grok')).ok,false)
await send('@小星 只請你回答',['Grok'],m=>assert.ok(!m.content.includes('APublic1')))
await send('@小星（Grok） 只請你回答',['Grok'],m=>assert.ok(!m.content.includes('APublic1')))
assert.equal((await change({name:'Grok'})).ok,true)
console.log('PASS rename, direct and full mentions, unchanged stored identity, active frame, other rooms preserved but not transmitted')
console.log('PASS legacy reply instruction removed')
const run=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Grok offline stop'})
assert.ok(run.ok)
h.tabsSendMessage.mockResolvedValue({ok:true,localOnly:true})
const stopped=await invoke('GROUP_ROLE_STOP_REPLY',{chatId:'chat-1',roleId:'Grok'})
assert.ok(stopped.ok,stopped.error)
assert.equal(stopped.localOnly,true)
assert.equal(stopped.store.rolesById.Grok.status,'stopped')
console.log('PASS local-only stop reported to the workspace')
const previousCount=promptCalls(h.tabsSendMessage).length
h.tabsSendMessage.mockResolvedValue({ok:false,error:'Claude：已點擊傳送，未能確認送出。',noRetry:true})
await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude offline ambiguous click'})
assert.equal(promptCalls(h.tabsSendMessage).length,previousCount+1)
console.log('PASS uncertain composer submission sent once without automatic replay')
h.tabsSendMessage.mockResolvedValue({ok:true})
const tokens=new Set()
async function quietRound(raw,targets,normal=false,marker='  <ST_QUIET>  '){
 const before=promptCalls(h.tabsSendMessage).length
 const prior=(await invoke('GROUP_STORE_GET',{})).store.chatsById['chat-1'].messageIds.length
 const res=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw})
 assert.ok(res.ok,res.error)
 const calls=promptCalls(h.tabsSendMessage).slice(before)
 assert.deepEqual(calls.map(c=>c[1].roleId).sort(),targets.slice().sort())
 for(const [,msg] of calls){
   const token=msg.content.match(/#ST[A-Z0-9]{14}/g)
   assert.equal(token?.length,1)
   assert(!tokens.has(token[0]))
   tokens.add(token[0])
   const i=names.indexOf(msg.roleId)
   const packet={type:'TEAM_ROLE_REPLY',chatId:'chat-1',roleId:msg.roleId,messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,content:normal?'沒有補充。':marker}
   const origin={tab:{id:101+i},frameId:i+1,url:urls[i]}
   const reply=await h.invoke(packet,origin)
   assert.ok(reply.ok,reply.error)
   assert.equal(Boolean(reply.message),normal)
   assert.equal(reply.store.rolesById[msg.roleId].status,'ready')
   assert.equal(reply.store.messagesById[msg.messageId].deliveryStatus[msg.roleId],'received')
   assert.equal((await h.invoke(packet,origin)).ignored,true)
 }
 const saved=(await invoke('GROUP_STORE_GET',{})).store
 assert.equal(saved.chatsById['chat-1'].messageIds.length,prior+1+(normal?targets.length:0))
 assert(!JSON.stringify(saved.messagesById).includes('OTQUIET'))
}
await quietRound('@all 全員閉言測試',names)
await quietRound('@Claude 舊版閉言',['Claude'],false,'<ST:QUIET>')
await quietRound('@Gemini 連結閉言',['Gemini'],false,'[ST:QUIET]\\([https://www.google.com/search?q=ST:QUIET](https://www.google.com/search?q=ST:QUIET))')
await quietRound('@Claude 單獨點名測試',['Claude'])
await quietRound('@Claude 連續閉言測試',['Claude'],false,'ST:QUIET')
await quietRound('@Claude 測試',['Claude'],false,'&lt;ST:QUIET&gt;')
await quietRound('@Claude 发送这条消息',['Claude'],true)
console.log('PASS silent broadcast and repeated direct mentions, no records, no markers, normal replies retained')
const created=await invoke('GROUP_CHAT_CREATE',{name:'测试保留用户原文',mode:'independent',roles:[]})
assert.equal(created.chat.mode,'collaborative')
assert.equal(created.chat.randomReplies,true)
assert.equal(created.chat.supplementReplies,true)
assert.equal(created.chat.autoChat,true)
const off=await invoke('OT_SET_ORDER',{chatId:created.chat.id,random:false,supplement:false,auto:false})
assert.ok(off.ok,off.error)
const savedRoom=(await invoke('GROUP_STORE_GET',{})).store.chatsById[created.chat.id]
assert.equal(savedRoom.randomReplies,false)
assert.equal(savedRoom.supplementReplies,false)
assert.equal(savedRoom.autoChat,false)
assert.equal(!!initial.chatsById['chat-1'].randomReplies,false)
assert.equal(!!initial.chatsById['chat-1'].supplementReplies,false)
console.log('PASS new chat defaults, saved opt-out and existing settings')
assert.equal(created.chat.name,'测试保留用户原文')
console.log('PASS only collaborative chats are created and user-entered text is unchanged')
const mode=async random=>{const result=await invoke('OT_SET_ORDER',{chatId:'chat-1',poll:false,random});assert.ok(result.ok,result.error)}
await mode(true)
const orderStart=promptCalls(h.tabsSendMessage).length
const dispatched=()=>promptCalls(h.tabsSendMessage).slice(orderStart).map(x=>x[1])
const random=Math.random
const draw=[0.99,0.01,0.02,0.55]
let ordered
try{
 Math.random=()=>draw.shift()??0
 ordered=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 排隊測試'})
}finally{Math.random=random}
assert.ok(ordered.ok,ordered.error)
assert.deepEqual(ordered.store.chatsById['chat-1'].otWave.groups.map(g=>g.number),[1,3,4])
assert.deepEqual(dispatched().map(x=>x.roleId),['Claude','Gemini'])
assert.equal((await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all overlap'})).ok,false)
async function finish(msg,content){
 const i=names.indexOf(msg.roleId)
 const reply=await h.invoke({type:'TEAM_ROLE_REPLY',chatId:'chat-1',roleId:msg.roleId,messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,conversationUrl:urls[i],conversationId:'thread-'+i,content},{tab:{id:101+i},frameId:i+1,url:urls[i]})
 assert.ok(reply.ok,reply.error)
 return reply
}
await finish(dispatched()[1],'第一批的回答-12345')
assert.equal(dispatched().length,2)
assert.ok(!dispatched()[0].content.includes('第一批的回答-12345'))
const pauseOrder=pause=>invoke('OT_SET_ORDER',{chatId:'chat-1',waveId:ordered.store.chatsById['chat-1'].otWave.messageId,pause})
assert.ok((await pauseOrder(true)).ok)
await finish(dispatched()[0],'<ST_QUIET>')
assert.equal(dispatched().length,2)
assert.ok((await pauseOrder(false)).ok)
assert.equal(dispatched().length,3)
console.log('PASS pause holds next batch until resume')
assert.equal(dispatched()[2].roleId,'Grok')
assert.ok(dispatched()[2].content.includes('第一批的回答-12345'))
assert.equal((await finish(dispatched()[0],'late')).ignored,true)
assert.equal(dispatched().length,3)
await finish(dispatched()[2],'第二批的回答-67890')
assert.equal(dispatched().length,4)
assert.ok(dispatched()[3].content.includes('第一批的回答-12345')&&dispatched()[3].content.includes('第二批的回答-67890'))
const complete=await finish(dispatched()[3],'結束')
assert.ok(!complete.store.chatsById['chat-1'].otWave)
assert.equal(complete.store.chatsById['chat-1'].randomReplies,true)
await send('@Claude 單人測試',['Claude'],()=>{})
await mode(false)
console.log('PASS ordered batches, ties, skipped numbers, quiet completion, no overlap, context, duplicates, mentions')
await invoke('OT_SET_ORDER',{chatId:'chat-1',supplement:true})
const extraIndex=promptCalls(h.tabsSendMessage).length
const extras=()=>promptCalls(h.tabsSendMessage).slice(extraIndex).map(c=>c[1])
const main=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 補充測試'})
assert.equal(extras().length,4)
for(const msg of extras().slice(0,3))await finish(msg,'主答'+msg.roleId)
assert.equal(extras().length,4)
await finish(extras()[3],'主答Grok')
assert.equal(extras().length,8)
assert.equal((await finish(extras()[2],'late')).ignored,true)
for(const msg of extras().slice(4)){
 assert.ok(msg.content.includes('第 2/5 輪'))
 assert.ok(!msg.content.includes('<ST_SUPPLEMENT>'))
 assert.notEqual(msg.replyAttemptId,extras().find(m=>m.roleId===msg.roleId).replyAttemptId)
 const done=await finish(msg,'<ST_QUIET>')
 if(msg===extras().at(-1))assert.equal(done.store.messagesById[main.message.id].roundEnd,'quiet')
}
assert.equal(extras().length,8)
await mode(true)
const only=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude 單人閉言'})
const ended=await finish(extras().at(-1),'<ST_QUIET>')
assert.equal(extras().length,9)
assert.ok(!ended.store.chatsById['chat-1'].otWave)
const cancelDraw=[0,.4,.6,.99]
try{
 Math.random=()=>cancelDraw.shift()??.1
 const batch=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 取消排隊'})
 assert.equal(extras().length,10)
 await invoke('OT_SET_ORDER',{chatId:'chat-1',cancelId:batch.message.id})
 await finish(extras().at(-1),'取消後保留本批回答')
 assert.equal(extras().length,10)
}finally{Math.random=random}
await invoke('OT_SET_ORDER',{chatId:'chat-1',supplement:false,random:false})
console.log('PASS full equal rounds, silence, stale replies, cancellation')
await invoke('OT_SET_ORDER',{chatId:'chat-1',random:true,auto:true,limit:2})
const offset=promptCalls(h.tabsSendMessage).length
const turns=()=>promptCalls(h.tabsSendMessage).slice(offset).map(c=>c[1])
const sequence=[0,.25,.5,.75]
try{
 Math.random=()=>sequence.shift()??0
 const sent=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 自主交流測試'})
 assert.ok(sent.ok,sent.error)
}finally{Math.random=random}
assert.deepEqual(turns().map(m=>m.roleId),['ChatGPT'])
assert.ok(turns()[0].content.includes('<ST_SEND:ALL>'))
assert.doesNotMatch(turns()[0].content,/<ST:/)
for(const tag of ['QUIET','DEFER','FIRST:','MEMO:ADD:','MEMO:SET:','MEMO:CLEAR','MEMO:UNDO'])assert.ok(turns()[0].content.includes('<ST_'+tag),tag)
await finish(turns()[0],'提問甲\n<ST_SEND:Gemini>')
assert.equal(turns()[1]?.roleId,'Gemini')
assert.ok(turns()[1].content.includes('提問甲'))
await finish(turns()[1],'提問乙\n<ST_SEND:ChatGPT>')
assert.equal(turns()[2]?.roleId,'Claude')
await finish(turns()[2],'提問丙\n<ST_SEND:ChatGPT>')
assert.equal(turns()[3]?.roleId,'Grok')
await finish(turns()[3],'<ST_QUIET>')
assert.equal(turns()[4]?.roleId,'ChatGPT')
assert.ok(turns()[4].content.includes('提問乙')&&turns()[4].content.includes('提問丙'),turns()[4].content)
assert.ok(!turns()[4].content.includes('本對話規則'),turns()[4].content)
const finalAuto=await finish(turns()[4],'已收到')
assert.equal(turns().length,5)
assert.ok(!finalAuto.store.chatsById['chat-1'].otWave)
assert.ok(!JSON.stringify(finalAuto.store.messagesById).includes('<ST_SEND:'))
await invoke('OT_SET_ORDER',{chatId:'chat-1',random:false})
await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude 廣播測試'})
await finish(turns()[5],'大家好\n<ST_SEND:ALL>')
for(let i=6;i<9;i++) await finish(turns()[i],'<ST_QUIET>')
assert.deepEqual(turns().slice(6).map(m=>m.roleId).sort(),['ChatGPT','Gemini','Grok'])
await invoke('OT_SET_ORDER',{chatId:'chat-1',auto:true,limit:3,random:false,supplement:true})
const baseCount=turns().length
const cycle=()=>turns().slice(baseCount)
await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 補充及點名'})
await finish(cycle()[0],'意見一\n<ST_SEND:Gemini>')
await finish(cycle()[1],'意見二\n<ST_SEND:Gemini>')
await finish(cycle()[2],'<ST_QUIET>')
try{
 Math.random=()=>0
 await finish(cycle()[3],'意見四')
}finally{Math.random=random}
assert.equal(cycle()[4].roleId,'Gemini')
assert.ok(cycle()[4].content.includes('ChatGPT @Gemini')&&cycle()[4].content.includes('Claude @Gemini'))
assert.ok(!cycle()[4].content.includes('<ST_SUPPLEMENT>'))
assert.match(cycle()[4].content,/第 1\/3 輪/)
await finish(cycle()[4],'收到')
assert.equal(cycle().length,9)
for(const p of cycle().slice(5)){
 assert.match(p.content,/第 2\/3 輪/)
 await finish(p,'<ST_QUIET>')
}
assert.equal(cycle().length,9)
await invoke('OT_SET_ORDER',{chatId:'chat-1',supplement:false})
for(const text of ['[[SEND:ALL]]','[[DEFER]]','[[QUIET]]','[[ST:SEND:ALL]]','<ST_SEND:ALL> 後續文字','> <ST_SEND:ALL>','範例 <ST_SEND:ALL>','~~~\n<ST_SEND:ALL>','<ST_SEND:外群成員>']){
 const before=turns().length
 await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude 語法測試'})
 const saved=await finish(turns().at(-1),text)
 assert.ok(!saved.store.chatsById['chat-1'].otWave)
 assert.equal(turns().length,before+1)
}
const halt=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude 取消測試'})
await finish(turns().at(-1),'接續\n<ST_SEND:ALL>')
const stopAt=turns().length
await invoke('OT_SET_ORDER',{chatId:'chat-1',cancelId:halt.message.id})
await finish(turns().at(-1),'停止後不再派送\n<ST_SEND:ALL>')
assert.equal(turns().length,stopAt)
console.log('PASS same-batch mentions, in-round deduplication, literal text and cancellation')

{
 const opts=options=>invoke('OT_SET_ORDER',{chatId:'chat-1',...options})
 await opts({random:true,auto:true,limit:3,supplement:false})
 const begin=async(raw='@all 讓渡與延後',draws=[0,.25,.5,.75])=>{
   const mark=turns().length
   try{
     Math.random=()=>draws.shift()??0
     const launch=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw})
     assert.ok(launch.ok,launch.error)
   }finally{Math.random=random}
   return ()=>turns().slice(mark)
 }

 await opts({random:true,poll:true,supplement:true,limit:3})
 const timing=await begin('@all 排序投票')
 assert.equal(timing().length,4)
 for(const [i,tag] of ['<ST_DEFER:2>','<ST_WAIT>','<ST_FIRST:1>','<ST_MEMO:ADD:forbidden-poll>'].entries()){
   assert.match(timing()[i].content,/暫定順序/)
   for(const vote of ['FIRST:2','FIRST:1','WAIT','DEFER:1','DEFER:2'])assert.ok(timing()[i].content.includes('<ST_'+vote+'>'))
   assert.equal(timing().length,4)
   await finish(timing()[i],tag)
 }
 assert.equal(timing()[4].roleId,'Gemini')
 assert.match(timing()[4].content,/Gemini → Claude → Grok → ChatGPT/)
 assert.equal((await finish(timing()[2],'<ST_MEMO:CLEAR>')).ignored,true)
 for(let i=4;i<8;i++)await finish(timing()[i],i===4?'討論第一輪':'<ST_QUIET>')
 assert.equal(timing().length,12)
 for(const m of timing().slice(8,12)){
   assert.match(m.content,/第 2\/3 輪/)
   await finish(m,'<ST_WAIT>')
 }
 let completed
 for(let i=12;i<16;i++)completed=await finish(timing()[i],'<ST_QUIET>')
 assert.equal(timing().length,16)
 assert.equal(completed.store.messagesById[timing()[0].messageId].roundEnd,'quiet')
 assert.doesNotMatch(JSON.stringify(completed.store.messagesById),/forbidden-poll|<ST_(?:FIRST|DEFER|WAIT)(?::[12])?>/)
 console.log('PASS per-round private voting, order announcement, late vote isolation and unanimous silence')
 await opts({poll:false,supplement:false})
 for(const [tag,decision,order] of [
   ['FIRST','ACCEPT','ChatGPT Gemini Gemini ChatGPT Claude Grok'],
   ['FIRST','DECLINE','ChatGPT Gemini ChatGPT Claude Gemini Grok'],
   ['SEND','DECLINE','ChatGPT Gemini ChatGPT Claude Gemini Grok'],
   ['SEND','ACCEPT','ChatGPT Gemini Gemini Claude Grok']
 ]){
    const f=await begin()
    await finish(f()[0],'<ST_'+tag+':Gemini>')
    await finish(f()[1],'<ST_'+decision+'>')
    for(let i=2;i<order.split(' ').length;i++)await finish(f()[i],'<ST_QUIET>')
    assert.equal(f().map(m=>m.roleId).join(' '),order)
 }
 const back=await begin()
 await finish(back()[0],'首位已發言')
 await finish(back()[1],'<ST_SEND:ChatGPT>')
 await finish(back()[2],'<ST_ACCEPT>')
 await finish(back()[3],'接受讓渡後發言')
 for(let i=4;i<6;i++)await finish(back()[i],'<ST_QUIET>')
 assert.equal(back().map(m=>m.roleId).join(' '),'ChatGPT Claude ChatGPT ChatGPT Gemini Grok')
 console.log('PASS consent, decline, retained turn and transfer to an earlier speaker')
 const oldTurn=await begin('@all 舊輪待取消')
 const newTurn=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@Claude 插話',interrupt:true})
 assert.ok(newTurn.ok,newTurn.error)
 assert.equal(oldTurn().length,2)
 assert.equal(oldTurn()[1].roleId,'Claude')
 const late=await finish(oldTurn()[0],'舊輪內容\n<ST_MEMO:ADD:forbidden-late>\n<ST_SEND:Grok>')
 assert.ok(late.ignored)
 assert.doesNotMatch(JSON.stringify(late.store.messagesById),/forbidden-late|舊輪內容/)
 await finish(oldTurn()[1],'<ST_QUIET>')
 assert.equal(oldTurn().length,2)
 const resume=await begin('@ChatGPT 重回話題')
 assert.match(resume()[0].content,/上次回覆未送達/)
 await finish(resume()[0],'<ST_QUIET>')
 const fresh=await begin('@ChatGPT 再次回覆')
 assert.doesNotMatch(fresh()[0].content,/上次回覆未送達|forbidden-late/)
 await finish(fresh()[0],'<ST_QUIET>')
 console.log('PASS user interruption cancels old schedule, rejects stale controls and notifies once')
 await opts({supplement:true,limit:2})
 const fault=await begin('@Claude @Gemini 空白測試')
 await finish(fault()[0],' \u200b')
 await finish(fault()[1],'<ST_QUIET>')
 assert.equal(fault()[2].messageId,fault()[0].messageId)
 await finish(fault()[2],'仍在討論')
 const cap=await finish(fault()[3],'<ST_QUIET>')
 assert.equal(cap.store.messagesById[fault()[0].messageId].roundEnd,'limit')
 assert.equal(fault().length,4)
 console.log('PASS blank response cannot trigger unanimous silence, hard round limit holds')
 await opts({supplement:false,limit:3})

 {
   const problem=async (msg,reason)=>h.invoke({type:'TEAM_ROLE_ERROR',chatId:'chat-1',roleId:'Claude',messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,reason},{tab:{id:102},frameId:2,url:urls[1]})
   const fill=await begin('@Claude 遺失輸入')
   const reason='Claude：網頁沒有完整保留輸入文字，未傳送。請點 ↗ 檢查草稿。'
   const failed=await problem(fill()[0],reason)
   assert.ok(failed.ok,failed.error)
   const room=failed.store.chatsById['chat-1']
   assert.equal(room.stLocalNotices.length,1)
   assert.equal(room.stLocalNotices[0].anchor,fill()[0].messageId)
   assert.equal(failed.store.messagesById[fill()[0].messageId].deliveryStatus.Claude,'error')
   assert.ok((await problem(fill()[0],reason)).ignored)
   const altered=await begin('@Claude 草稿保護')
   assert.match(altered()[0].content,/上次輸入未上傳/)
   const changed=await problem(altered()[0],'Claude：輸入內容已變更，未傳送。')
   assert.equal(changed.store.chatsById['chat-1'].stLocalNotices.length,1)
   assert.doesNotMatch(JSON.stringify(changed.store.messagesById),/沒有完整保留|輸入內容已變更|上次輸入未上傳/)
   const other=await begin('@Gemini 其他成員')
   assert.doesNotMatch(other()[0].content,/沒有完整保留|輸入內容已變更|上次輸入未上傳/)
   await finish(other()[0],'<ST_QUIET>')
   const mine=await begin('@Claude 私下回報')
   assert.match(mine()[0].content,/上次輸入未上傳/)
   await finish(mine()[0],'<ST_QUIET>')
   const next=await begin('@Claude 一次通知')
   assert.doesNotMatch(next()[0].content,/上次輸入未上傳/)
   await finish(next()[0],'<ST_QUIET>')
   console.log('PASS local fill notice once, changed input silent, private delivery hint to owner only')
 }
 const timed=await begin('@all 讓先逾時')
 await finish(timed()[0],'<ST_FIRST:Gemini>')
 const held=timed()[1]
 const expired=await h.invoke({type:'TEAM_ROLE_ERROR',chatId:'chat-1',roleId:held.roleId,messageId:held.messageId,replyAttemptId:held.replyAttemptId,reason:'timeout'},{tab:{id:103},frameId:3,url:urls[2]})
 assert.ok(expired.ok,expired.error)
 assert.equal(timed()[2].roleId,'ChatGPT')
 assert.ok((await finish(held,'<ST_ACCEPT>')).ignored)
 for(let i=2;i<6;i++)await finish(timed()[i],'<ST_QUIET>')
 assert.equal(timed().map(m=>m.roleId).join(' '),'ChatGPT Gemini ChatGPT Claude Gemini Grok')
 console.log('PASS consent timeout returns the turn, late acceptance cannot reorder')
 await opts({poll:true,supplement:false})
 const voting=await begin('@all 插話前')
 const restarted=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',interrupt:true,raw:'@Claude 插話後'})
 assert.ok(restarted.ok,restarted.error)
 assert.match(voting()[4].content,/上次回覆未送達/)
 for(const stale of voting().slice(0,4))assert.ok((await finish(stale,'<ST_MEMO:CLEAR>')).ignored)
 await finish(voting()[4],'<ST_WAIT>')
 assert.equal(voting()[5].roleId,'Claude')
 await finish(voting()[5],'<ST_QUIET>')
 assert.equal(voting().length,6)
 console.log('PASS interruption during the poll invalidates all simultaneous votes')
 await opts({poll:false})
 const flow=await begin()
 await finish(flow()[0],'<ST_SEND:Gemini>')
 assert.equal(flow()[1].roleId,'Gemini')
 assert.match(flow()[1].content,/ChatGPT想要讓渡/)
 await finish(flow()[1],'<ST_ACCEPT>')
 assert.match(flow()[2].content,/ChatGPT（讓渡）/)
 assert.doesNotMatch(flow()[2].content,/ChatGPT 已閉言/)
 await finish(flow()[2],'<ST_DEFER>')
 assert.equal(flow()[3].roleId,'Claude')
 await finish(flow()[3],'<ST_QUIET>')
 assert.match(flow()[4].content,/Claude 已閉言/)
 assert.doesNotMatch(flow()[4].content,/Gemini 已閉言/)
 await finish(flow()[4],'最後一位的意見\n<ST:SEND:Gemini>')
 assert.deepEqual(flow().map(p=>p.roleId),['ChatGPT','Gemini','Gemini','Claude','Grok','Gemini'])
 assert.match(flow()[5].content,/延後的發言/)
 assert.match(flow()[5].content,/最後一位的意見/)
 const end=await finish(flow()[5],'<ST:DEFER>')
 assert.ok(!end.store.chatsById['chat-1'].otWave)
 assert.equal(flow().length,6)
 assert.doesNotMatch(JSON.stringify(end.store.messagesById),/已閉言|<ST_DEFER>|<ST_SEND:Gemini>/)
 console.log('PASS yielding, deferral, capped re-deferral and invisible silence')
 const tied=await begin('@all 同批延後',[0,0,0,0])
 for(const turn of tied().slice(0,4))await finish(turn,'<ST_DEFER>')
 assert.equal(tied().length,8)
 for(const turn of tied().slice(4))await finish(turn,'<ST_DEFER>')
 assert.equal(tied().length,8)
 console.log('PASS simultaneous deferrals bounded')
 async function receipt(flow,expected,answer='<ST_QUIET>'){
   const ack=flow().at(-1)
   assert.equal(ack.noteReceipt,true)
   assert.equal(ack.roleId,'Claude')
   assert.equal(ack.content.split('\n')[0],'<ST_RESULT:'+expected+'>')
   assert.match(ack.content,/^<ST_RESULT:[A-Z]+:[A-Z]+>\n#ST[A-Z0-9]{1,14}$/)
   assert.doesNotMatch(ack.content,/violet-test-413|orange-test-729|after-read/)
   const result=await finish(ack,answer)
   assert.equal(result.message,undefined)
   assert.doesNotMatch(JSON.stringify(result.store.messagesById),/ST_FEEDBACK|marker-forbidden-995/)
   return result
 }
 const memo=await begin('@Claude 備忘錄')
 const example='語法範例（`<ST_MEMO:內容>`），也能使用 `<ST_DEFER>`。\n後面的文字要保留。'
 const written=await finish(memo()[0],example+'\n\n  <ST_MEMO:SET:violet-test-413>\n<ST_SEND:Gemini>')
 assert.equal(written.message.content,example)
 assert.doesNotMatch(JSON.stringify(written.store),/violet-test-413/)
 await receipt(memo,'SET:OK')
 assert.equal(memo()[2].roleId,'Gemini')
 assert.doesNotMatch(memo()[2].content,/violet-test-413/)
 await finish(memo()[2],'<ST_QUIET>')
 const next=await begin('@Claude 繼續')
 assert.doesNotMatch(next()[0].content,/violet-test-413/)
 await finish(next()[0],'<ST_MEMO:ADD:orange-test-729>')
 await receipt(next,'ADD:OK')
 const lookup=await begin('@Claude 查閱測試')
 const firstLookup=await finish(lookup()[0],'<ST_MEMO:READ>')
 assert.equal(lookup().length,2)
 assert.equal(lookup()[1].roleId,'Claude')
 assert.notEqual(lookup()[0].replyAttemptId,lookup()[1].replyAttemptId)
 assert.equal(lookup()[0].messageId,lookup()[1].messageId)
 assert.match(lookup()[1].content,/^<ST_RESULT:READ:OK>\n\{"v\d+\.1":"violet-test-413/)
 assert.doesNotMatch(lookup()[0].content,/追加成功/)
 assert.doesNotMatch(JSON.stringify(firstLookup.store),/violet-test-413|ST_MEMO:READ/)
 assert.equal((await finish(lookup()[0],'<ST_MEMO:CLEAR>')).ignored,true)
 const doneLookup=await finish(lookup()[1],'收到\n<ST_MEMO:ADD:after-read>')
 assert.equal(doneLookup.message.content,'收到')
 assert.doesNotMatch(JSON.stringify(doneLookup.store),/after-read|violet-test-413/)
 await receipt(lookup,'ADD:OK')
 const searchFlow=async keyword=>{
   const flow=await begin('@Claude 搜尋測試')
   const result=await finish(flow()[0],'<ST_MEMO:SEARCH:'+keyword+'>')
   assert.equal(flow().length,2)
   assert.equal(flow()[1].roleId,'Claude')
   assert.doesNotMatch(JSON.stringify(result.store),/violet-test-413|orange-test-729|ST_MEMO:SEARCH/)
   return flow
 }
 const found=await searchFlow('ORANGE')
 assert.match(found()[1].content,/^<ST_RESULT:SEARCH:OK>/)
 const entries=JSON.parse(found()[1].content.split('\n')[1])
 assert.deepEqual(Object.values(entries),['orange-test-729'])
 const key=Object.keys(entries)[0]
 assert.match(key,/^v\d+\.2$/)
 await finish(found()[1],'<ST_MEMO:EDIT:'+key+':orange:edited>')
 await receipt(found,'EDIT:OK')
 const staleEdit=await begin('@Claude 過期測試')
 await finish(staleEdit()[0],'<ST_MEMO:DELETE:'+key+'>')
 await receipt(staleEdit,'DELETE:CONFLICT','<ST_FEEDBACK:CONFLICT>')
 const remove=await searchFlow('orange:edited')
 const current=Object.keys(JSON.parse(remove()[1].content.split('\n')[1]))[0]
 await finish(remove()[1],'<ST_MEMO:DELETE:'+current+'>')
 await receipt(remove,'DELETE:OK')
 const absent=await searchFlow('orange')
 assert.match(absent()[1].content,/^<ST_RESULT:SEARCH:EMPTY>\n#ST/)
 await finish(absent()[1],'<ST_MEMO:UNDO>')
 await receipt(absent,'UNDO:OK')
 const repair=await searchFlow('edited')
 const restoredKey=Object.keys(JSON.parse(repair()[1].content.split('\n')[1]))[0]
 await finish(repair()[1],'<ST_MEMO:EDIT:'+restoredKey+':orange-test-729>')
 await receipt(repair,'EDIT:OK')
 console.log('PASS scoped search, inline edit, stale deletion blocked, delete, empty lookup and undo')
 const again=await begin('@Claude 再次查閱')
 assert.doesNotMatch(again()[0].content,/追加成功/)
 await finish(again()[0],'<ST_MEMO:READ>')
 assert.match(again()[1].content,/after-read/)
 const stoppedLookup=await finish(again()[1],'<ST_MEMO:READ>')
 assert.equal(again().length,2)
 assert.equal(stoppedLookup.store.rolesById.Claude.status,'ready')
 assert.ok(!stoppedLookup.store.chatsById['chat-1'].otWave)
 console.log('PASS private lookup, same seat, stale response, note update, receipt and read limit')
 await opts({auto:false})
 const reread=await begin('@Claude 再初始化')
 assert.match(reread()[0].content,/violet-test-413/)
 assert.match(reread()[0].content,/orange-test-729/)
 await finish(reread()[0],'<ST_MEMO:>')
 await receipt(reread,'UNKNOWN:FORMAT','<ST_FEEDBACK:FORMAT>')
 await opts({auto:true})
 const kept=await begin('@Claude 空白不可清空')
 assert.match(kept()[0].content,/violet-test-413/)
 assert.match(kept()[0].content,/orange-test-729/)
 const cleared=await finish(kept()[0],'<ST_MEMO:CLEAR>')
 assert.doesNotMatch(JSON.stringify(cleared.store),/violet-test-413/)
 await opts({auto:true})
 await receipt(kept,'CLEAR:OK')
 const empty=await begin('@Claude 清空後')
 assert.doesNotMatch(empty()[0].content,/violet-test-413/)
 await finish(empty()[0],'<ST_MEMO:UNDO>')
 await receipt(empty,'UNDO:OK')
 const restored=await begin('@Claude 復原')
 assert.match(restored()[0].content,/violet-test-413/)
 assert.match(restored()[0].content,/orange-test-729/)
 await finish(restored()[0],'<ST_MEMO:UNDO>')
 await receipt(restored,'UNDO:MISSING','<ST_FEEDBACK:MISSING>')
 const once=await begin('@Claude 復原只生效一次')
 assert.doesNotMatch(once()[0].content,/沒有可復原/)
 await finish(once()[0],'<ST_MEMO:ADD:'+'a'.repeat(1500)+'>')
 await receipt(once,'ADD:LIMIT','<ST_FEEDBACK:LIMIT>')
 const full=await begin('@Claude 追加上限')
 assert.doesNotMatch(full()[0].content,/超過 1500/)
 assert.doesNotMatch(full()[0].content,/orange-test-729/)
 await finish(full()[0],'<ST_QUIET>')
 const tiedNotes=await begin('@all 查閱隔離',[0,0,0,0])
 const asked=tiedNotes().slice(0,4)
 await Promise.all(asked.map(p=>finish(p,'<ST_MEMO:READ>')))
 assert.equal(tiedNotes().length,8)
 for(const p of tiedNotes().slice(4)){
   assert.equal(p.content.includes('violet-test-413'),p.roleId==='Claude')
   await finish(p,'<ST_QUIET>')
 }
 console.log('PASS tied private lookups isolated by owner and quiet on continuation')
 const afterLookup=await begin('@Claude 清空備忘錄')
 const savedResult=await finish(afterLookup()[0],'<ST_MEMO:CLEAR>')
 assert.doesNotMatch(JSON.stringify(savedResult.store),/orange-test-729|violet-test-413/)
 await receipt(afterLookup,'CLEAR:OK','<ST_MEMO:ADD:marker-forbidden-995>')
 assert.equal(afterLookup().length,2)
 console.log('PASS immediate receipts, isolated faults, no repeated acknowledgement or recursive note changes')
 console.log('PASS add, empty legacy command, explicit clear, single undo, overflow and isolation')
 const checkSource=await begin('@Claude 來源測試')
 const originMsg=checkSource()[0]
 const rejected=await h.invoke({...originMsg,type:'TEAM_ROLE_REPLY',content:'<ST_MEMO:READ>'},{tab:{id:999},frameId:80,url:'https://claude.ai/'})
 assert.ok(rejected.ignored)
 assert.equal(checkSource().length,1)
 await finish(originMsg,'範例 `<ST_MEMO:READ>`')
 assert.equal(checkSource().length,1)
 const sender=globalThis[variant==='Firefox'?'browser':'chrome'].tabs.sendMessage
 const failure=await begin('@Claude 失敗測試')
 h.tabsSendMessage.respond(async()=>{throw Error('disconnected')})
 try{
   const fail=await finish(failure()[0],'<ST_MEMO:READ>')
   assert.equal(fail.store.rolesById.Claude.status,'error')
   assert.ok(!fail.store.chatsById['chat-1'].otWave)
 }finally{h.tabsSendMessage.respond(sender)}
 console.log('PASS reject mismatched frame, preserve examples and release turn after failed lookup')
 const prefixText='先說明一下接下來的操作（我會查閱自己的備忘錄）。'
 for(const continuation of ['<ST_QUIET>',prefixText,'查閱結束。']){
   const trial=await begin('@Gemini 末行查閱')
   const first=trial()[0]
   const start=await finish(first,prefixText+'\n\n<ST_MEMO:READ>')
   assert.equal(start.message.content,prefixText)
   assert.equal(start.store.messagesById[first.messageId].deliveryStatus.Gemini,'pending')
   assert.equal(trial().length,2)
   assert.match(trial()[1].content,/^<ST_RESULT:READ:(EMPTY|OK)>/)
   assert.equal(trial()[1].roleId,'Gemini')
   assert.equal((await finish(first,prefixText+'\n<ST_MEMO:READ>')).ignored,true)
   const end=await finish(trial()[1],continuation)
   const publicRows=Object.values(end.store.messagesById).filter((m:any)=>m.sourceMessageId===first.messageId).map((m:any)=>m.content)
   assert.deepEqual(publicRows,continuation==='查閱結束。'?[prefixText,continuation]:[prefixText])
   assert.equal(end.store.messagesById[first.messageId].deliveryStatus.Gemini,'received')
   assert.ok(!end.store.chatsById['chat-1'].stQuiet?.some(q=>q.turn===first.messageId&&q.id==='Gemini'))
 }
 const keywordFlow=await begin('@Gemini 末行搜尋')
 const intro=await finish(keywordFlow()[0],'我查一下。\n<ST_MEMO:SEARCH:secret-test-query>')
 assert.equal(intro.message.content,'我查一下。')
 assert.match(keywordFlow()[1].content,/^<ST_RESULT:SEARCH:EMPTY>/)
 assert.doesNotMatch(JSON.stringify(intro.store),/secret-test-query/)
 const continued=await finish(keywordFlow()[1],'找不到。\n<ST_MEMO:ADD:private-test-row>')
 assert.equal(continued.message.content,'找不到。')
 assert.match(keywordFlow()[2].content,/^<ST_RESULT:ADD:OK>/)
 await finish(keywordFlow()[2],'<ST_QUIET>')
 console.log('PASS public prefix, private lookup, duplicate suppression, continued speech, write and quiet')
 const guarded=await begin('@Gemini 私人查閱')
 await finish(guarded()[0],'<ST_MEMO:READ>')
 const privateKey=Object.keys(JSON.parse(guarded()[1].content.split('\n')[1]))[0]
 const withheld=await finish(guarded()[1],'備忘錄中的條目 '+privateKey+' 是一個範例。\n<ST_SEND:Claude>')
 assert.equal(guarded().length,2)
 assert.ok(!withheld.message)
 assert.doesNotMatch(JSON.stringify(withheld.store.messagesById),/是一個範例|private-test-row/)
 const copied=await begin('@Gemini 防護測試')
 const hidden=await finish(copied()[0],'內容為 private-test-row。')
 assert.ok(!hidden.message)
 const legit=await begin('@Gemini 確認')
 const visible=await finish(legit()[0],'版本 v1.3.1，空白')
 assert.equal(visible.message.content,'版本 v1.3.1，空白')
 console.log('PASS private key, literal note and handoff withheld while ordinary version remains visible')
 const badTask={chatId:'chat-1',raw:'@Gemini 空內容測試',requestId:'bad-replay-131'}
 const initialCount=turns().length
 const sentOnce=await invoke('GROUP_MESSAGE_SEND',badTask)
 const failed=await finish(turns()[initialCount],' \u200b ')
 assert.equal(failed.store.messagesById[sentOnce.message.id].deliveryStatus.Gemini,'error')
 const oldFailure=await invoke('GROUP_MESSAGE_SEND',badTask)
 assert.equal(oldFailure.ok,false)
 assert.equal(turns().length,initialCount+1)
 console.log('PASS invisible-only response flagged, failed task not accepted as a successful replay')
 const idempotent={chatId:'chat-1',raw:'@Gemini 唯一任務',requestId:'demo-reconnect-130'}
 const mark=turns().length
 const [firstPost,repeatPost]=await Promise.all([invoke('GROUP_MESSAGE_SEND',idempotent),invoke('GROUP_MESSAGE_SEND',idempotent)])
 assert.equal(firstPost.message.id,repeatPost.message.id)
 assert.equal(turns().length,mark+1)
 await finish(turns()[mark],'<ST_QUIET>')
 const replayed=await invoke('GROUP_MESSAGE_SEND',idempotent)
 assert.equal(replayed.duplicate,true)
 assert.equal(turns().length,mark+1)
 assert.equal((await invoke('GROUP_MESSAGE_SEND',{...idempotent,raw:'@Gemini 其他內容'})).ok,false)
 console.log('PASS concurrent and late task replay deduplicated by request ID')
 const app={tab:{id:100},frameId:0,url:(variant==='Firefox'?'moz-extension':'chrome-extension')+'://test/team.html'}
 for(const form of ['<ST_MEMO:READ>','<ST_MEMO:READ>\u200b','&lt;ST_MEMO:READ&gt;','ST_MEMO:READ']){
   const probe=await begin('@Gemini 查閱')
   await finish(probe()[0],form)
   assert.equal(probe()[1].roleId,'Gemini')
   assert.match(probe()[1].content,/^<ST_RESULT:READ:(EMPTY|OK)>/)
   await finish(probe()[1],'<ST_FEEDBACK:FORMAT>')
 }
 const log=await h.invoke({type:'ST_DIAGNOSTICS'},app)
 assert.ok(log.events.some(item=>item.code==='emptyReply'))
 assert.ok(log.events.some(item=>item.code==='privateBlocked'))
 assert.ok(log.ok && log.events.length>0 && log.events.length<=80)
 assert.ok(log.events.every(item=>Object.keys(item).sort().join(',')==='code,provider,time'))
 assert.ok(!(await h.invoke({type:'ST_DIAGNOSTICS'})).ok)
 assert.equal((await h.invoke({type:'ST_DIAGNOSTICS',clear:true},app)).events.length,0)
 assert.equal(log.faults[0].provider,'gemini')
 assert.equal(log.faults[0].op,'READ')
 assert.equal(log.faults[0].code,'FORMAT')
 assert.ok(log.faults.every(item=>Object.keys(item).sort().join(',')==='code,op,provider,time'))
 assert.equal((await h.invoke({type:'ST_DIAGNOSTICS'},app)).faults.length,log.faults.length)
 assert.equal((await h.invoke({type:'ST_DIAGNOSTICS',clearFaults:true},app)).faults.length,0)
 console.log('PASS Gemini read variants, FORMAT history and independent clear')
 console.log('PASS local diagnostic allowlist and clear')
 console.log('PASS private memo persistence, session delta, isolation and deletion')
 await opts({random:false})
}

await invoke('OT_SET_ORDER',{chatId:'chat-1',auto:false})
console.log('PASS autonomous routing, starvation prevention, merged calls, limit, compact prompt and broadcast')

const origin={tab:{id:901},frameId:0,url:(variant==='Firefox'?'moz-extension':'chrome-extension')+'://test/team.html'}
for(const [i,roleId] of names.entries())await h.invoke({type:'TEAM_FRAME_ROLE_READY',chatId:'chat-1',roleId,hostTabId:901},{tab:{id:901},frameId:i+1,url:urls[i]})
const index=promptCalls(h.tabsSendMessage).length
const batchMsg=await invoke('GROUP_MESSAGE_SEND',{chatId:'chat-1',raw:'@all 測試主動讀取'})
assert.ok(batchMsg.ok,batchMsg.error)
const attempts=promptCalls(h.tabsSendMessage).slice(index).map(call=>call[1])
assert.equal(attempts.length,4)
let stale=true
h.tabsSendMessage.respond(async(tab,req,opts)=>{
 if(req.type!=='OT_READ_TURN')return {ok:true}
 const msg=attempts.find(item=>item.roleId===req.roleId)
 assert.equal(opts.frameId,names.indexOf(req.roleId)+1)
 assert.equal(tab,901)
 assert.equal(req.replyAttemptId,msg.replyAttemptId)
 return {...req,stage:'done',messageId:stale?'older':msg.messageId,content:req.roleId==='Grok'?req.marker:'answer-'+req.roleId}
})
const collect=()=>h.invoke({type:'OT_COLLECT'},origin)
const old=await collect()
assert.ok(old.ok,old.error)
assert.equal(Object.keys(old.stages).length,4)
assert.ok(!JSON.stringify(old.store.messagesById).includes('answer-'))
stale=false
const synced=await collect()
assert.ok(synced.ok,synced.error)
const check=state=>assert.deepEqual(Object.values(state.messagesById).map(m=>m.content).filter(t=>t?.startsWith('answer-')).sort(),['answer-ChatGPT','answer-Claude','answer-Gemini'])
check(synced.store)
check((await collect()).store)
console.log('PASS one host tab, no push, parallel recovery, stale reply rejected, silent fourth member, no duplicate')
