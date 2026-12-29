import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
for(const platform of ['Chrome','Firefox']){
 const read=file=>fs.readFileSync('dist/'+platform+'/'+file,'utf8')
 const js=read('team.js'),html=read('team.html')
 assert.equal(html.match(/id="close-people-drawer"/g).length,1)
 assert(!html.includes('open-gemini-login'))
 assert(js.includes('rolePanelEl.inert=!e.state.peopleDrawerOpen'))
 assert(read('team.css').includes('role-panel:not(.open){visibility:hidden'))
 assert(read('team.css').includes('.st-deleted-report{white-space:nowrap}'))
 assert(!js.includes('聊天紀錄已保留')&&!js.includes('Chat history kept.'))
 const start=js.indexOf('function Fe(m, I, avatar=false)'),end=js.indexOf('e.messagesEl.addEventListener("mousedown"',start)
 assert(start>0&&end>start)
 const make=()=>({events:{},children:[],classList:{add(){}},setAttribute(){},addEventListener(k,f){this.events[k]=f},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]}})
 const calls=[],role={name:'Claude',chatSite:'claude'},event={preventDefault(){},stopPropagation(){}}
 const bind=vm.runInNewContext(js.slice(start,end)+';Fe',{e:{getCurrentChat:()=>({}),getStore:()=>({}),insertMention:r=>calls.push(r.name)},stLabel:t=>t,stOpen:id=>calls.push(id),Yn:r=>'site:'+r.chatSite,roleMentionLabel:r=>r.name,Ge:()=>({})})
 const avatar=make(),name=make()
 bind(avatar,role,true);bind(name,role)
 avatar.events.click(event);avatar.events.contextmenu(event);name.events.click(event)
 assert.deepEqual(calls,['site:claude','Claude','Claude'])
 const a=js.indexOf('if(m.stFile?.cleared){'),b=js.indexOf('const we = d(m);',a)
 for(const cleared of [true,false])for(const note of ['','附言']){
  const re=make(),V=make()
  re.append('old')
  vm.runInNewContext(js.slice(a,b),{re,V,m:{stFile:{cleared},content:'【MD】'+note},document:{createElement:make,createTextNode:s=>s},stNode:(t,c,text)=>text,stLabel:s=>s,stFileName:()=>'任務回報.md'})
  assert.equal(re.children.length,note?3:1)
  if(cleared)assert.equal(re.children[0],'文件已刪除')
  else assert.equal(re.children[0].children.join(''),'任務回報.md')
  if(note)assert.equal(re.children.at(-1),note)
 }
 console.log('PASS',platform,'drawer keyboard isolation, avatar and mention, report attachment and deletion receipt with and without caption')
}
