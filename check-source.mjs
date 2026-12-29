import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'

const target = process.argv[2]
const dist = './dist/'+target+'/'
const storeApi = await import(dist+'assets/store.js')
const js = fs.readFileSync(dist+'team.js','utf8')
const start = js.indexOf('// src/teamPage/appState.ts')
const end = js.indexOf('// vendor/markdown.js')
assert(start > 0 && end > start)
const sandbox = { ...storeApi, URL, Intl, stFace(){} }
const app = vm.runInNewContext(js.slice(start,end)+';({createTeamPageState, createComposerView,createIframeHost,buildChatRenderItems})', sandbox)
const state = app.createTeamPageState()
const room = {id:'one',mode:'collaborative',otWave:{},roleIds:['a','b']}
const roles = ['Claude','Gemini'].map((name,i)=>({id:room.roleIds[i],name,status:'ready',chatId:room.id}))
const field = () => ({hidden:true,classList:{toggle(){}},replaceChildren(){},handlers:{},addEventListener(key,fn){this.handlers[key]=fn}})
const messageInputEl = field()
messageInputEl.value='@Claude 測試'
const composerFormEl = field()
let sends=0
composerFormEl.requestSubmit=()=>{sends++}
const sendButtonEl = field()
const view=app.createComposerView({
 state,messageInputEl,composerFormEl,sendButtonEl,
 referenceDraftEl:field(),mentionPanelEl:field(),targetPreviewEl:field(),busyPreviewEl:field(),
 getStore:()=>state.store,getCurrentChat:()=>room,getCurrentRoles:()=>roles
})
view.registerComposerEvents()
view.renderComposerState()
const enter={key:'Enter',preventDefault(){}}
messageInputEl.handlers.keydown(enter)
assert.equal(sends,1)
sends=0
assert.equal(messageInputEl.value,'@Claude 測試')
delete room.otWave
view.renderComposerState()
for(const flag of ['repeat','isComposing','shiftKey'])messageInputEl.handlers.keydown({...enter,[flag]:true})
assert.equal(sends,0)
messageInputEl.handlers.keydown(enter)
assert.equal(sends,1)
const rows=app.buildChatRenderItems([{type:'user',id:'x',senderRoleId:'a',senderName:'Test Agent',createdAt:1}],roles)
assert.equal(rows.at(-1).message.roleName,'Test Agent')
const host=app.createIframeHost({visibleHost:{dataset:{}},document:{},window:{}})
assert.equal(host.focusRoleFrame('missing','unknown'),false)
console.log('PASS linked TypeScript UI, store, keyboard guards, task publisher and frame registry')

// Exercise old storage keys without touching a real browser profile.
const chat = { id:'old', roleIds:['a'], messageIds:['m'], mode:'collaborative', updatedAt:1 }
const role = { id:'a', chatId:'old', name:'A', chatSite:'claude', templateId:'builtin-scenario-old', systemPrompt:'saved prompt' }
const custom = { id:'personal', type:'custom', name:'B', defaultChatSite:'gemini', systemPrompt:'custom prompt' }
const vaultKey = 'smartTeam.privateNotes.v1'
const storage = {
  [vaultKey]:{claude:{text:'test',version:1}},
  'openteam.meta.v2':{version:7,chatOrder:['old'],currentChatId:'old',settings:{language:'en'},roleTemplateOrder:['personal'],roleTemplatesById:{personal:custom}},
  'openteam.chat.old':{version:7,chat,rolesById:{a:role},messageChunkIds:['000001'],messageCount:1},
  'openteam.messages.old.000001':{chatId:'old',chunkId:'000001',messages:[{id:'m',chatId:'old',seq:1,text:'hello'}]}
}
globalThis[target==='Firefox'?'browser':'chrome']={storage:{local:{
 async get(keys){return structuredClone(keys===null?storage:Object.fromEntries([].concat(keys).map(key=>[key,storage[key]])))},
 async set(items){Object.assign(storage,structuredClone(items))},
 async remove(keys){for(const k of [].concat(keys))delete storage[k]}
}}}
const api=await import(dist+'assets/store.js?upgrade')
assert.deepEqual(api.createDefaultStore().roleTemplateOrder,[])
assert.equal(api.translateUi('群聊','en'),'Chats')
assert(!js.includes('filterBuiltinGroupTemplates'))
assert(js.includes('orchestrationPresets = ['))
console.log('PASS no preset personas on fresh install, orchestration presets retained')
const legacy=await api.loadStore()
assert.equal(legacy.messagesById.m.text,'hello')
assert.throws(()=>api.updateGroupRole(legacy,'a',{name:'Two Words'},2),/空白/)
assert.throws(()=>api.updateGroupRole(legacy,'a',{name:'Orchestration'},2),/編排/)
api.updateGroupRole(legacy,'a',{name:'Renamed'},2)
assert.throws(()=>api.createGroupRole(legacy,{chatId:'old',name:'Other',chatSite:'claude'},'x',3),/相同的智能體/)
api.createGroupRolesBatch(legacy,'old',[{source:'library',roleTemplateId:'personal'}],()=> 'b',4)
await api.saveStore(legacy)
const restored=await api.loadStore()
assert.equal(restored.rolesById.a.name,'Renamed')
assert.equal(restored.rolesById.a.systemPrompt,'saved prompt')
assert.equal(restored.rolesById.a.templateId,role.templateId)
assert.equal(restored.rolesById.b.systemPrompt,custom.systemPrompt)
assert.deepEqual(restored.roleTemplateOrder,['personal'])
assert.equal(restored.messagesById.m.text,'hello')
assert.deepEqual(storage[vaultKey],{claude:{text:'test',version:1}})
console.log('PASS legacy group, duplicated agent guard, saved role, custom template, message and private note storage')

const group = restored.chatsById.old
const original = structuredClone(restored)
const candidate = (name,chatSite) => ({source:'temporary',name,chatSite})
for (const [second,error] of [
  [candidate('new','grok'), /同名/],
  [candidate('Other','chatgpt'), /相同的智能體/],
  [{source:'temporary',name:'Other',modelSource:'external',externalModelId:'missing'}, /外部智能體/]
]) {
  let id=0
  assert.throws(()=>api.createGroupRolesBatch(restored,'old',[candidate('New','chatgpt'),second],()=> 'role'+(++id),5),error)
  assert.deepEqual(restored,original)
}
assert.throws(()=>api.createGroupRolesBatch(restored,'old',[candidate('New','chatgpt'),candidate('Other','grok')],()=> 'same',5),/識別碼/)
assert.deepEqual(restored,original)
console.log('PASS failed batches never leave partial membership or timestamps')

const member=restored.rolesById.a
for(const patch of [{systemPrompt:'invalid'},{chatGptGptsUrl:'bad'},{grokProjectUrl:'bad'}]){
  assert.throws(()=>api.updateGroupRole(restored,'a',{name:'Lost',description:'invalid',...patch},6))
  assert.deepEqual(restored,original)
}
member.contextCursor=12
member.lastPromptMessageId='keep'
assert.equal(api.updateGroupRole(restored,'a',{name:'NewName'},7),member)
assert.equal(member.lastPromptMessageId,'keep')
assert.equal(member.contextCursor,12)
assert.equal(group.updatedAt,7)
console.log('PASS rejected edits are atomic and rename preserves the conversation')

let serial=0
const added=api.createGroupRolesBatch(restored,'old',[candidate('New','chatgpt'),{...candidate('Other','grok'),createdBy:'orchestration-template'}],()=> 'test'+(++serial),8)
assert.deepEqual(group.roleIds.slice(-2),['test1','test2'])
api.updateGroupRole(restored,'test2',{systemPrompt:'  review  '},9)
assert.equal(added[1].systemPrompt,'review')
api.deleteGroupRole(restored,'test2',10)
assert.equal(restored.rolesById.test2,undefined)
assert(!group.roleIds.includes('test2'))
restored.settings.externalModelsById.ext={id:'ext',name:'External'}
const external=api.createGroupRole(restored,{chatId:'old',name:'External',modelSource:'external',externalModelId:'ext'},'ext-role',11)
assert.equal(external.status,'ready')
assert.equal(external.externalModelId,'ext')
console.log('PASS batch add, orchestration role edit, remove and external member')
