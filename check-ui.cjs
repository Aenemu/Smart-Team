const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=f=>fs.readFileSync('dist/'+process.argv[2]+'/'+f,'utf8')
const html=read('team.html'), js=read('team.js')
const nodes=new Map(),stack=[]
function element(hidden=false){
 return {events:{},hidden,value:'',focus(){},setAttribute(k,v){this[k]=v},addEventListener(k,f){this.events[k]=f},replaceChildren(){},append(){},fire(k){return this.events[k]({target:this,preventDefault(){},stopPropagation(){}})}}
}
for(const [,slash,tag,attrs] of html.matchAll(/<(\/?)([a-z]\w*)\b([^>]*)>/gi)){
 if(slash){assert.equal(stack.pop(),tag,tag+' closing order');continue}
 if(!['link','meta','input','img','path','circle','rect','br','hr'].includes(tag)&&!attrs.endsWith('/'))stack.push(tag)
 const id=attrs.match(/\sid="([^"]+)"/)?.[1]
 if(id){assert.ok(!nodes.has('#'+id),id);nodes.set('#'+id,element(/\shidden\b/.test(attrs)))}
 if(attrs.includes('panel role-panel'))nodes.set('.role-panel',element())
}
assert.equal(stack.length,0)
const document=Object.assign(element(),{createElement:()=>element(),querySelector:sel=>sel.startsWith('input[')?{value:'collaborative'}:nodes.get(sel)})
const scope={document,translateUi:v=>v,normalizeLanguage:v=>v}
function part(a,b){
 const i=js.indexOf(a),j=js.indexOf(b,i)
 assert.ok(i>=0&&j>i)
 return js.slice(i,j)
}
const {Ua,Y0,qa}=vm.runInNewContext(part('function D(e) {','// src/teamPage/floatingWindow.js')+part('function Y0(e) {','// src/teamPage/viewHelpers.js')+';({Ua,Y0,qa})',scope)
const calls=[],controls=Ua(),noop=()=>{}
const deps={...controls,state:{},getStore:()=>({settings:{language:'zh',externalModelOrder:[]}}),log:{debug:noop},registerPeopleLibraryEvents:noop,registerComposerEvents:noop,render:noop,renderChatList:noop,renderRolePanel:noop,closePeopleModals:noop,runCommand:async(t,p)=>calls.push([t,p])}
Object.assign(deps,qa(deps))
Y0(deps).registerUi()
function click(id){nodes.get('#'+id).fire('click')}
click('quick-create-chat')
assert.equal(deps.createChatFormEl.hidden,false)
click('settings-button')
assert.ok(deps.createChatFormEl.hidden&&!deps.settingsMenuEl.hidden)
click('quick-create-chat')
assert.ok(!deps.createChatFormEl.hidden&&deps.settingsMenuEl.hidden)
deps.newChatNameEl.value='  Test  '
deps.createChatFormEl.fire('submit')
assert.equal(calls.length,1)
assert.equal(calls[0][0],'GROUP_CHAT_CREATE')
assert.equal(calls[0][1].name,'Test')
assert.equal(calls[0][1].mode,'collaborative')
assert.equal(calls[0][1].roles.length,0)
click('toggle-people-drawer')
assert.ok(deps.state.peopleDrawerOpen)
click('open-external-models')
assert.ok(!deps.externalModelsModalEl.hidden)
click('close-external-models')
assert.ok(deps.externalModelsModalEl.hidden)
click('close-people-drawer')
assert.ok(!deps.state.peopleDrawerOpen)
document.events.keydown({key:'Escape'})
console.log('PASS HTML nesting, settings, create group, member drawer and external model dialog')
async function testRename(){
 const made=[]
 document.createElement=tag=>{
   const el=Object.assign(element(),{tag,dataset:{},isConnected:true,classList:{add:noop,toggle:noop}})
   made.push(el)
   return el
 }
 document.createElementNS=(ns,tag)=>document.createElement(tag)
 Object.assign(scope,{roleMentionLabelOptionsFromSettings:noop,roleMentionLabel:r=>r.name})
 let picked
 Object.assign(scope,{stFace:noop,stLabel:zh=>zh,stAvatar:id=>{picked=id}})
 scope.stEditableFace=vm.runInNewContext(part('function stEditableFace(', 'function stAvatar(id)')+';stEditableFace',scope)
 const panel=vm.runInNewContext(part('const S0 = [','function O0(e) {')+';k0',scope)
 const role={name:'Grok',chatSite:'grok',id:'g',chatId:'chat1',status:'ready'}
 const store={rolesById:{g:role},settings:{language:'zh',externalModelOrder:[]}}
 const dialog=nodes.get('#rename-member'),input=nodes.get('#rename-input')
 Object.assign(dialog,{showModal(){this.open=true},close(){this.open=false;this.onclose()}})
 input.select=noop
 deps.rolePanelEl.classList={toggle:noop}
 Object.assign(deps,{getStore:()=>store,roleToneClass:noop,roleAvatarLabel:noop,getCurrentRoles:()=>[role],getCurrentChat:()=>({id:'chat1'})})
 const ui=panel(deps)
 for(const [status,label,src] of [['pending','待喚醒',null],['ready','在線',null],['thinking','回覆中','https://grok.com/c/test'],['error','異常','https://grok.com/c/test'],['ready','在線','https://grok.com/c/test']]){
   made.length=0
   role.status=status
   role.geminiConversationUrl=src
   role.contextCursor=3
   ui.renderRolePanel()
   assert.equal(deps.rolePanelEl.inert,true)
   assert.ok(!made.some(el=>el.className==='st-chat-link'))
   assert.equal(made.find(el=>el.className==='status-pill status-'+status)?.textContent,label)
   assert.deepEqual(made.filter(el=>el.className==='role-meta-item').map(el=>el.textContent),['未讀 0 條新消息'])
   assert.ok(!made.some(el=>['等待連線','網頁已連線','連線 API'].includes(el.textContent)))
 }
 console.log('PASS member status and read progress without a second connection label')
 const badge=made.find(el=>el.className?.includes('member-model'))
 assert.equal(badge.tag,'span')
 assert.equal(badge.textContent,'Grok')
 assert.equal(badge.events.click,undefined)
 assert.ok(!js.includes('roleSiteMenuRoleId')&&!js.includes('role-site-menu'))
 const rename=made.find(el=>el.className==='role-name role-rename')
 assert.equal(rename.tag,'button')
 assert.equal(rename.textContent,role.name)
 assert.equal(rename.type,'button')
 assert.equal(made.filter(el=>el.dataset.renameRole===role.id).length,1)
 assert.ok(!made.some(el=>el.textContent==='改名'))
 let mention
 deps.insertMention=person=>{mention=person}
 made.find(el=>el.className?.startsWith('role-avatar ')).fire('click')
 assert.equal(picked,role.id)
 assert.equal(mention,undefined)
 made.find(el=>el.className?.startsWith('role-avatar ')).fire('contextmenu')
 assert.equal(mention,role)
 assert.ok(!dialog.open)
 mention=undefined
 rename.fire('click')
 assert.ok(dialog.open)
 assert.equal(mention,undefined)
 assert.equal(input.value,'Grok')
 nodes.get('#rename-cancel').onclick()
 assert.equal(dialog.open,false)
 rename.fire('click')
 const send=()=>nodes.get('#rename-form').onsubmit({preventDefault(){}})
 input.value='所有人'
 await send()
 assert.ok(dialog.open&&!nodes.get('#rename-error').hidden)
 input.value='  小星  '
 await send()
 assert.equal(dialog.open,false)
 assert.equal(calls.length,2)
 assert.deepEqual(JSON.parse(JSON.stringify(calls[1])),['GROUP_ROLE_UPDATE',{roleId:'g',patch:{name:'小星'}}])
 console.log('PASS read-only website label, avatar picker, right-click mention, click name to rename, cancel, validation, name-only submission')
}
testRename().catch(e=>{console.error(e);process.exitCode=1})



{
 const manifest=JSON.parse(read('manifest.json'))
 if(process.argv[2]==='Firefox'){
   assert.equal(manifest.browser_specific_settings.gecko.strict_min_version,'140.0')
   assert.equal(manifest.browser_specific_settings.gecko_android.strict_min_version,'142.0')
 }
 for(const text of [js,read('assets/graph.js')])assert.doesNotMatch(text,/\.innerHTML\s*=(?!=)/)
 const node=tag=>({tag,style:{},children:[],append(item){this.children.push(item)}})
 const lib=fs.readFileSync('vendor/markdown.js','utf8')
 const src=fs.readFileSync('src/teamPage/messagesView.js','utf8')
 const render=vm.runInNewContext(lib+'\n;'+src.slice(0,src.indexOf('function el('))+src.slice(src.indexOf('function renderMarkdownNodes('))+';renderMarkdownNodes',
   {document:{createDocumentFragment:()=>node('root'),createElement:node}})
 const doc=render('**strong** [site](https://example.org)\n\n<iframe>raw</iframe>\n\n~~~js\nconst a=1\n~~~\n\n|a|b|\n|---|---|\n|1|2|')
 const all=[]
 function walk(n){if(typeof n==='object'){all.push(n);n.children.forEach(walk)}}
 walk(doc)
 for(const tag of ['strong','code','table','td','a'])assert(all.some(n=>n.tag===tag),tag)
 assert(!all.some(n=>n.tag==='iframe'))
 assert.equal(all.find(n=>n.tag==='a').href,'https://example.org')
 console.log('PASS safe Markdown elements, inactive raw markup, text-only graph labels and browser minima')
}
