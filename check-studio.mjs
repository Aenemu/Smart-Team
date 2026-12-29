import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const js=fs.readFileSync('dist/'+process.argv[2]+'/team.js','utf8')
const nodes=new Map(),prefs=new Map()
function el(){
 return {classList:{toggle(){},add(){}},style:{setProperty(){},removeProperty(){}},children:[],value:'',clientWidth:1280,
  setAttribute(k,v){this[k]=v},querySelector:node,addEventListener(){},prepend(...xs){this.children.unshift(...xs)},
  append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},before(){},
  get childElementCount(){return this.children.length},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b}}
}
function node(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)}
const ne={selectedChatId:'group'},ae={settings:{language:'zh-TW'},chatOrder:['group','dm'],rolesById:{},chatsById:{
 group:{id:'group',name:'group',messageIds:['m']},dm:{id:'dm',directKey:'site:claude',name:'Claude',messageIds:[]}
},messagesById:{m:{content:'查找測試',type:'user'}}}
const ctx={ne,ae,Le:()=>ae.chatsById[ne.selectedChatId],Ye:()=>[],jo(){},otShowOrder(){},loadStore:async()=>ae,
 localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},
 document:{createElement:el,getElementById:node,addEventListener(){}},ResizeObserver:class{observe(){}},
 selectableModels:()=>['Claude','Gemini'].map(label=>({label,key:'site:'+label.toLowerCase()}))}
const start=js.indexOf('// src/teamPage/studio.js'),end=js.indexOf('// src/teamPage/index.js',start)
assert.ok(start>0&&end>start)
const s=vm.runInNewContext(js.slice(start,end)+';({stPicture,stChangePicture,stManageFaces,stUI,stDraftSwitch,stRooms,stContacts,stStudioRender,stSearch,stRecoverDraft})',ctx)
s.stDraftSwitch();s.stStudioRender()
assert.equal(s.stRooms(ae)[0].id,'group')
const box=node('message-input')
box.value='未送出';box.setSelectionRange(1,2)
ne.selectedChatId='dm';s.stDraftSwitch();s.stStudioRender()
assert.equal(box.value,'')
assert.equal(s.stRooms(ae)[0].id,'dm')
assert.equal(node('role-panel-title').textContent,'聯絡人資料')
const list=el()
s.stContacts(ae,{chatListEl:list,roleToneClass:()=>'',roleAvatarLabel:x=>x})
assert.equal(list.children.length,1)
assert.equal(list.children[0].children[0].textContent,'Gemini')
box.value='個人訊息'
ne.selectedChatId='group';s.stDraftSwitch();s.stStudioRender()
assert.equal(box.value,'未送出');assert.equal(box.selectionStart,1);assert.equal(box.selectionEnd,2)
s.stRecoverDraft('dm','延遲回報')
await s.stSearch('查找')
assert.equal(s.stRooms(ae).length,1)
await s.stSearch('not found')
assert.equal(s.stRooms(ae).length,0)
ne.selectedChatId='dm';s.stDraftSwitch()
assert.equal(box.value,'個人訊息')
console.log('PASS studio sidebar, contacts deduplication, search, draft isolation, delayed errors and selection')

ctx.Yn=r=>'site:'+r.chatSite
ctx.roleModelOption=r=>({label:r.chatSite})
ctx.Yo=()=>{}
ne.messageNodeCache=new Map()
ctx.localStorage.removeItem=k=>prefs.delete(k)
ae.rolesById={a:{id:'a',name:'Claude',chatId:'group',chatSite:'claude'},b:{id:'b',name:'Claude',chatId:'dm',chatSite:'claude'}}
ae.chatsById.dm.roleIds=['b']
ae.chatsById.group.roleIds=['a']
prefs.set('studio:face:dm','legacy')
assert.equal(s.stPicture('b'),'legacy')
s.stChangePicture('b','shared')
for(const id of ['dm','b','site:claude','a'])assert.equal(s.stPicture(id),'shared')
s.stChangePicture('a','override')
assert.equal(s.stPicture('dm'),'override')
s.stChangePicture('self','user')
s.stChangePicture('group','room')
s.stChangePicture('dm','new')
assert.equal(s.stPicture('self'),'user')
assert.equal(s.stPicture('group'),'room')
assert.equal(s.stPicture('a'),'new')
assert.equal(s.stPicture('b'),'new')
s.stChangePicture('a',null)
assert.ok(!s.stPicture('dm'))
s.stChangePicture('site:claude',null)
assert.ok(!s.stPicture('a')&&!s.stPicture('dm'))
let picker
ctx.document.createElement=tag=>({...el(),click(){picker=this}})
s.stUI.self.onclick()
assert.equal(picker.type,'file')
assert.equal(picker.accept,'image/png,image/jpeg,image/webp')
assert.equal(s.stUI.self['aria-label'],'更換我的頭像')
ctx.document.body=el()
ctx.document.createElement=()=>({...el(),showModal(){this.open=true}})
s.stManageFaces()
assert.ok(s.stUI.faces.open)
assert.equal(s.stUI.faces.children.at(-1).children.filter(e=>e.className==='st-face-row').length,4)
console.log('PASS avatar manager, legacy direct pictures, shared defaults, group/contact binding, reset')
