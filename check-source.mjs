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
const sandbox = { ...storeApi, URL, Intl }
const app = vm.runInNewContext(js.slice(start,end)+';({createTeamPageState, createComposerView,createIframeHost,buildChatRenderItems})', sandbox)
const state = app.createTeamPageState()
const room = {id:'one',mode:'collaborative',otWave:{},roleIds:['a','b']}
const roles = ['Claude','Gemini'].map((name,i)=>({id:room.roleIds[i],name,status:'ready',chatId:room.id}))
const field = () => ({hidden:true,replaceChildren(){},handlers:{},addEventListener(key,fn){this.handlers[key]=fn}})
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
assert.equal(sends,0)
assert.equal(messageInputEl.value,'@Claude 測試')
delete room.otWave
view.renderComposerState()
for(const flag of ['repeat','isComposing','shiftKey'])messageInputEl.handlers.keydown({...enter,[flag]:true})
assert.equal(sends,0)
messageInputEl.handlers.keydown(enter)
assert.equal(sends,1)
const rows=app.buildChatRenderItems([{type:'user',id:'x',senderRoleId:'a',senderName:'澪',createdAt:1}],roles)
assert.equal(rows.at(-1).message.roleName,'澪')
const host=app.createIframeHost({visibleHost:{dataset:{}},document:{},window:{}})
assert.equal(host.focusRoleFrame('missing','unknown'),false)
console.log('PASS linked TypeScript UI, store, keyboard guards, task publisher and frame registry')
