import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import vm from 'node:vm'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8')
function run(...args){
 const output=execFileSync(process.execPath,args,{encoding:'utf8',timeout:20000})
 console.log(output.split(/\r?\n/).filter(l=>l.startsWith('PASS')).join('\n'))
}
run('check-backup-ui.mjs')
run('check-unread.mjs')
run('check-1514.mjs')
run('check-report-dialog.mjs')
for(const variant of ['Chrome','Firefox']){
 run('check-report.mjs',variant)
 run('check-identity.mjs',variant)
 run('check-studio.mjs',variant)
 const dir='dist/'+variant+'/'
 const ff=variant==='Firefox'
 const manifest=JSON.parse(read(dir+'manifest.json'))
 console.log('Testing '+variant,manifest.version)
 assert.equal(manifest.manifest_version,3)
 assert(!read(dir+'team.js').includes('message-site-jump-btn'))
 assert(read(dir+'team.js').includes('G("跳轉到原始視窗", "jump"'))
 console.log('PASS header jump removed, message toolbar jump retained')
 assert.deepEqual(manifest.host_permissions,['https://chatgpt.com/*','https://claude.ai/*','https://gemini.google.com/*','https://grok.com/*','https://chat.deepseek.com/*'])
 assert.deepEqual(manifest.content_scripts[0].matches,manifest.host_permissions)
 assert.deepEqual(manifest.background,ff?{scripts:['background.js'],type:'module'}:{service_worker:'background.js',type:'module'})
 assert.equal('key' in manifest,!ff)
 const html=read(dir+'team.html'),ui=read(dir+'team.js')
 {
  const renderer=ui.slice(ui.indexOf('function et(m, I = !0, c = !0) {'),ui.indexOf('function tt(m) {'))
  assert(renderer.length>100)
  assert(!ui.includes('Ie(m.chatId,'))
  const element=()=>({dataset:{},children:[],append(...items){this.children.push(...items)}})
  const draw=vm.runInNewContext('('+renderer+')',{document:{createElement:element},e:{getCurrentChat:()=>({}),roleToneClass:()=>'',roleAvatarLabel:()=>''},Fe(){},stFace(){},de:()=>({...element(),textContent:"Claude"}),G:(label,kind)=>kind})
  for(const status of ['thinking','stopped']){
    const row=draw({id:'member',name:'Claude',status})
    const [header,bubble]=row.children[0].children[1].children
    assert.equal(header.children.length,1)
    assert.equal(header.children[0].textContent,'Claude')
    assert.equal(bubble.children[1].children[0],status==='thinking'?'stop':'retry')
  }
  console.log('PASS thinking and stopped rows render with agent name, badge and action')
 }
 {
   const code=read(dir+'background.js')
   const parser=vm.runInNewContext(code.slice(code.indexOf('function stMemoLine('),code.indexOf('function stReply('))+';({stMemoLine,stVisible})')
   const intro='今天要介紹這次更新的功能，以下列出用法。\n\n- **備忘錄**（'
   const example=intro+'`<ST:MEMO:內容>`）\n後續段落不應消失。'
   assert.equal(parser.stMemoLine('一般訊息\n[[MEMO:舊資料]]').note,undefined)
   assert.equal(parser.stMemoLine('一般訊息\n[[MEMO:舊資料]]').body,'一般訊息')
   assert.equal(parser.stMemoLine('一般訊息\n<ST:MEMO:ADD:新資料>\n<ST:DEFER>').note.text,'新資料')
   assert.equal(parser.stMemoLine('一般訊息\n<ST:MEMO:ADD:新資料>\n後續文字').note,undefined)
   assert.equal(parser.stVisible('<ST_RESULT:ADD:OK>'),'')
   assert.equal(parser.stVisible('hello\n<ST_RESULT:READ:OK>\n"private"\n#ST123'),'hello')
   assert.equal(parser.stVisible('<ST_FEEDBACK:FORMAT>'),'')
   assert.equal(parser.stVisible('正文\n<ST_FEEDBACK:secret>'),'正文')
   assert.equal(parser.stVisible('正文\n<ST_SEND:Claude>'),'正文')
   assert.equal(parser.stVisible('> <ST_MEMO:READ>'),'> <ST_MEMO:READ>')
   const hidden='\n\n  <ST:MEMO:SET:fixture-private>'
   const repeated=intro+'\\`'+example+hidden
   for(const text of [example+hidden,repeated]){
     assert.equal(parser.stMemoLine(text).note.text,'fixture-private')
     assert.equal(parser.stMemoLine(text).body,example)
     assert.equal(parser.stVisible(text),example)
     for(let i=1;i<=text.length;i++)assert(!parser.stVisible(text.slice(0,i)).includes('fixture-'))
   }
   for(const text of [example,'說明（<ST:MEMO:內容>）','> <ST:MEMO:範例>','```\n<ST:MEMO:範例>\n```']){
     assert.equal(parser.stMemoLine(text).body,text)
     assert.equal(parser.stMemoLine(text).note,undefined)
   }
   assert.equal(parser.stMemoLine('原文\n<ST:MEMO:>').note,undefined)
   assert.equal(parser.stMemoLine('原文\n<ST:MEMO:未完成').body,'原文')
   assert.equal(parser.stMemoLine('原文'+hidden+hidden).note,undefined)
   assert.equal(parser.stMemoLine('原文'+hidden+hidden).body,'原文')
   for(const literal of ['<ST:MEMO:ADD:  >','<ST:MEMO:SET:>','<ST:MEMO:舊資料>','<ST:MEMO:CLEAR> 後續文字','範例 <ST:MEMO:CLEAR>','> <ST:MEMO:CLEAR>','<ST:MEMO:CLEAR>\n<ST:MEMO:UNDO>']){
     assert.equal(parser.stMemoLine(literal).note,undefined)
   }
   const noteCode=code.slice(code.indexOf('const stVaults='),code.indexOf('function stReply('))
   const {stVaults,stSaveNote,stNote,stOwner}=vm.runInNewContext(noteCode+';({stVaults,stSaveNote,stNote,stOwner})',{rr:()=>false})
   const db={},one={chatSite:'claude',stNoteVersion:0}
   one.stNoteOwner=stOwner(db,one)
   const other={...one}
   stVaults.set(db,{records:{}})
   for(const tag of ['ST:QUIET','<ST:QUIET>', '&lt;ST:QUIET&gt;', '  ST:QUIET\u200b'])assert.equal(parser.stVisible(tag),'')
   for(const text of ['這是 ST:QUIET','> ST:QUIET','ST:QUIET 是什麼','ST:QUIET。','ST:SEND:ALL'])assert.equal(parser.stVisible(text),text)
   assert.equal(parser.stMemoLine('<ST:MEMO:ADD:ok>\nST:QUIET').note.text,'ok')
   for(const sep of ['_',':']){
     const tag='<ST'+sep
     assert.equal(parser.stVisible(tag+'QUIET>'),'')
     for(const op of ['ADD:資料','SET:資料','CLEAR','UNDO']){
       const line=tag+'MEMO:'+op+'>'
       assert.equal(parser.stMemoLine(line+'\n<ST_QUIET>').note.op,op.split(':')[0])
       assert.equal(parser.stVisible(line),'')
       assert.equal(parser.stVisible('範例 '+line),'範例 '+line)
     }
   }
   const url='https://www.google.com/search?q=ST:QUIET'
   const autoLink='[ST:QUIET]\\(['+url+']('+url+'))'
   for(const tag of [autoLink,'[ST:QUIET]('+url+')','[ST:QUIET]('+url.replace('ST:','ST%3A')+')','[ST:QUIET]\\('+url+'\\)']){
     assert.equal(parser.stVisible(tag),'')
     assert.equal(parser.stMemoLine('<ST:MEMO:ADD:ok>\n'+tag).note.text,'ok')
   }
   for(const literal of [url,'參考 '+autoLink,autoLink+' 說明','> '+autoLink,autoLink.replace('google.com','example.org'),autoLink.replace('q=ST:QUIET','q=other'),'[搜尋]('+url+')','[ST:QUIET](https://example.org)'])assert.equal(parser.stVisible(literal),literal)
   console.log('PASS Gemini linked quiet and literal links')
   const save=(r,tag)=>stSaveNote(db,r,parser.stMemoLine('<ST:MEMO:'+tag+'>').note)
   save(one,'ADD:example')
   save(one,'ADD:example')
   assert.equal(stNote(db,one).version,1)
   save(other,'CLEAR')
   assert.equal(other.stNoteIssue,'changed')
   assert.equal(stNote(db,one).text,'example')
   save(one,'SET:replacement')
   assert.equal(stNote(db,one).text,'replacement')
   save(one,'CLEAR')
   assert.equal(stNote(db,one).text,'')
   assert.equal(stNote(db,one).previous,'replacement')
   save(one,'UNDO')
   assert.equal(stNote(db,one).text,'replacement')
   assert.equal(stNote(db,one).previous,undefined)
   for(const tag of ['DELETE:2','DELETE:v1.0','DELETE:v1.1:other','EDIT:v1.1:  ','EDIT:1:new','DELETE:v1.1\n<ST_MEMO:CLEAR>']){
     assert.equal(parser.stMemoLine('<ST_MEMO:'+tag+'>').invalid,true)
   }
   assert.equal(parser.stVisible('ok\n<ST_RESULT:SEARCH:OK>\n{"v1.1":"private"}\n#ST123'),'ok')
   const editor={chatSite:'gemini',stNoteVersion:0}
   editor.stNoteOwner=stOwner(db,editor)
   save(editor,'ADD:一')
   save(editor,'ADD:二')
   const staleWriter={...editor}
   save(editor,'EDIT:v2.2:二')
   assert.equal(editor.stNoteResult,'SAME')
   save(editor,'EDIT:v2.2:'+'字'.repeat(1500))
   assert.equal(editor.stNoteIssue,'full')
   save(editor,'DELETE:v2.3')
   assert.equal(editor.stNoteIssue,'missing')
   assert.equal(stNote(db,editor).version,2)
   save(editor,'DELETE:v2.1')
   save(staleWriter,'DELETE:v2.1')
   assert.equal(staleWriter.stNoteIssue,'changed')
   assert.equal(stNote(db,editor).text,'二')
   save(editor,'DELETE:v3.1')
   assert.equal(stNote(db,editor).text,'')
   save(editor,'UNDO')
   assert.equal(stNote(db,editor).text,'二')
   editor.replyAttemptId='operation-one'
   editor.stNoteVersion=stNote(db,editor).version
   save(editor,'ADD:測試追加')
   editor.replyAttemptId='operation-two'
   save(editor,'CLEAR')
   editor.replyAttemptId='operation-one'
   save(editor,'ADD:測試追加')
   assert.equal(editor.stNoteResult,'SAME')
   assert.equal(stNote(db,editor).text,'')
   console.log('PASS operation ID prevents a delayed memo replay after a later clear')
   console.log('PASS indexed note safety, malformed IDs, stale writers, size, search echo and last-row undo')
   console.log('PASS memo legacy protection, duplicate, stale writer, replacement and clear recovery')
   console.log('PASS inline memo example, repeated partial prefix, streaming, resync, malformed controls and deletion')
 }

 const css=read(dir+'team.css')
 {
  const button=()=>({addEventListener(key,fn){this[key]=fn},setAttribute(k,v){this[k]=v}})
  const auto=button(),light=button(),dark=button(),root={dataset:{}}
  let saved
  const media={matches:false,addEventListener(k,fn){this[k]=fn}}
  const create=vm.runInNewContext(ui.slice(ui.indexOf('const Ao = "openteam.theme"'),ui.indexOf('function Y0(e)'))+';j0',
    {document:{getElementById:id=>id==='theme-auto'?auto:null},matchMedia:()=>media})
  const ctl=create({root,lightButton:light,darkButton:dark,storage:{getItem:()=>saved,setItem:(k,v)=>saved=v}})
  ctl.initializeTheme();ctl.registerThemeEvents()
  assert.equal(root.dataset.theme,'light')
  assert.equal(auto['aria-pressed'],'true')
  media.matches=true;media.change();assert.equal(root.dataset.theme,'dark')
  light.click();ctl.initializeTheme();media.change();assert.equal(root.dataset.theme,'light')
  dark.click();media.matches=false;media.change();assert.equal(root.dataset.theme,'dark')
  auto.click();assert.equal(saved,'auto');assert.equal(root.dataset.theme,'light')
  console.log('PASS system theme changes and manual overrides')
 }
 assert(html.indexOf('id="app"')<html.indexOf('class="workspace-scrim"'))
 assert.match(css,/\.workspace-scrim\s*\{[^}]*z-index: 1;[^}]*backdrop-filter: blur/)
 assert.match(css,/#app\.minimized ~ \.workspace-scrim\s*\{[^}]*opacity: 0;[^}]*pointer-events: none/)
 assert(ui.includes('deps.setWindowMinimized(!0)'))
 assert(!/new-chat-mode|群聊模式|獨立專家|独立专家|產品方案討論/.test(html+ui))
 assert(!html.match(/<input id="new-chat-name"[^>]+>/)[0].includes('placeholder'))
 assert(html.includes('群聊名稱')&&html.includes('繁體中文')&&html.includes('加入智能體'))
 assert(!/請以「|请以「|請使用中文回覆|请使用中文回复|你可以參考、補充或反駁其他成員觀點/.test(read(dir+'background.js')))
 assert(!/GROUP_NOTE_SAVE|insertTextIntoActiveNote|group-template-modal|open-group-template-create|tiptapNoteEditor/.test(ui+html+read(dir+'background.js')))
 assert(!html.includes('<nav class="rail"'))
 assert(html.match(/<aside class="panel sidebar">([\s\S]*?)<\/aside>/)[1].includes('id="settings-button"'))
 assert(html.match(/<aside class="panel role-panel">([\s\S]*?)<\/aside>/)[1].includes('id="open-external-models"'))
 assert.equal(html.match(/id="open-external-models"/g).length,1)
 assert(html.includes('id="open-orchestration-template"')&&ui.includes('GROUP_MESSAGE_HIGHLIGHT_CREATE'))
 assert(manifest.content_security_policy.extension_pages.includes('https://grok.com https://chat.deepseek.com;'))
 if(!ff){
   const rules=JSON.parse(read(dir+'openteam-frame-rules.json'))
   assert.deepEqual(rules.map(r=>r.condition.urlFilter.slice(1)+'*').sort(),manifest.host_permissions.slice().sort())
   for(const {condition} of rules){
     assert.deepEqual(condition.resourceTypes,['sub_frame'])
     assert.deepEqual(condition.initiatorDomains,['cnccbifloajlkjglmiojkpimjciamlpe'])
   }
 }
 console.log('PASS unified sidebar, member model manager, five websites, notes and group templates removed')
 for(const [,id] of ui.matchAll(/\bD\("#([^"]+)"\)/g)) assert.ok(html.includes('id="'+id+'"'),'missing '+id)
 for (const file of fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.js'))){
    execFileSync(process.execPath,['--check',dir+file])
    for(const [,dep] of read(dir+file).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.\.?\/[^"']+\.js)["']/g)){
      assert.ok(fs.existsSync(path.join(dir,path.dirname(file),dep)),dep)
    }
 }
 const before=ui.indexOf('function xh() {'),after=ui.indexOf('function yh(e, t)',before)
 assert(before>0 && after>before)
 let listener,updated
 const sandbox={chrome:{runtime:{id:'test',onMessage:{addListener:cb=>listener=cb}}},ne:{hostTabId:5},xr:{handleRuntimeMessage:()=>false},xt:v=>updated=v}
 vm.runInNewContext(ui.slice(before,after)+';xh()',sandbox)
 const push={type:'OPENTEAM_GROUP_PUSH',payload:{type:'GROUP_STORE_UPDATED',store:'ok'}}
 listener(push,{id:'test',url:'https://chatgpt.com/'},()=>{})
 assert.equal(updated,undefined)
 listener(push,{id:'test',url:ff?'moz-extension://test/background.html':'chrome-extension://test/background.js'},()=>{})
 assert.equal(updated,'ok')
 console.log('PASS workspace notifications and file references')
 if(ff){
   assert(!manifest.declarative_net_request && !manifest.version_name)
   const {installRules,createFrameRules}=await import('./dist/Firefox/firefox-start.js')
   const templates=JSON.parse(read(dir+'launch.js').split('globalThis.browser,')[1].split(')\n')[0])
   const templateCopy=structuredClone(templates)
   let rules=[]
   const api={declarativeNetRequest:{async updateSessionRules({removeRuleIds,addRules}){
    rules=rules.filter(r=>!removeRuleIds.includes(r.id)).concat(addRules)
   },async getSessionRules(){return rules}}}
   for(const uuid of ['60942edd-358b-4e05-9901-d20bf624177b','aa760343-cb81-4e89-b572-82714f9517b4']){
     api.runtime={getURL:p=>'moz-extension://'+uuid+'/'+p}
     await installRules(api,templates)
     assert.equal(rules.length,5)
     for(const rule of rules){
       assert.deepEqual(rule.condition.initiatorDomains,[uuid])
       assert.deepEqual(rule.condition.resourceTypes,['sub_frame'])
       assert.ok(manifest.host_permissions.includes(rule.condition.urlFilter.slice(1)+'*'))
     }
   }
   assert.deepEqual(templateCopy,templates)
   assert.throws(()=>createFrameRules('https://example.org/',templates))
   console.log('PASS Firefox session rules, install identifiers, host boundaries')
 }
 run('check-ui.cjs',variant)
 assert(!/manual-mention-toggle|免@/.test(ui+html))
 const dialog=html.match(/<dialog id="ot-settings"[\s\S]*?<\/dialog>/)[0]
 assert(dialog.includes('id="ot-order"')&&dialog.includes('id="ot-extra"'))
 const composer=html.match(/<form id="composer"[\s\S]*?<\/form>/)[0]
 assert(!/id="ot-(order|extra)"/.test(composer))
 const elem=()=>({dataset:{},replaceChildren(){this.items=[]},append(x){this.items.push(x)},addEventListener(k,fn){this[k]=fn},showModal(){this.open=true},close(){this.open=false}})
 const controls={},calls=[]
 const document={createElement:elem,getElementById:id=>controls[id]??=elem()}
 const rooms={a:{id:'a',name:'A',roleIds:[],autoChat:false},b:{id:'b',name:'B',randomReplies:true,roleIds:['c']}}
 const settings=vm.runInNewContext(ui.slice(ui.indexOf('function otSettingsButton('),ui.indexOf('async function Ch() {'))+';({otSettingsButton,otShowOrder})',
  {document,ae:{settings:{},chatsById:rooms,rolesById:{c:{name:'Claude'}}},Le:()=>rooms.a,ve:async(type,data)=>calls.push([type,data])})
 const menu=settings.otSettingsButton(rooms.b,()=>{})
 menu.click()
 assert.equal(controls['ot-order'].value,'random')
 assert.equal(controls['ot-auto'].checked,true)
 assert.ok(dialog.includes('id="ot-auto-label"')&&css.includes('#ot-extra,#ot-auto{')&&css.includes('#ot-extra-label,#ot-auto-label{'))
 controls['ot-auto'].checked=false
 controls['ot-extra'].checked=true
 assert.equal(controls['ot-publisher'].items[1].textContent,'Claude')
 controls['ot-publisher'].value='c'
 settings.otShowOrder()
 assert.equal(controls['ot-order-row'].hidden,true)
 await controls['ot-settings-form'].submit({preventDefault(){}})
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['OT_SET_ORDER',{chatId:'b',random:true,poll:true,supplement:true,auto:false,limit:5,publisherId:'c'}]])
 settings.otSettingsButton(rooms.a,()=>{}).click()
 assert.equal(controls['ot-extra'].checked,false)
 assert.equal(controls['ot-auto'].checked,false)
 controls['ot-dismiss'].onclick()
 assert.equal(calls.length,1)
 console.log('PASS per-chat settings from inactive room, save, cancel and composer cleanup')
 run('check-source.mjs',variant)
 run('check-backup.mjs',variant)
 run('check-indexed-model.mjs',variant)
 run('check-history-ui.mjs',variant)
 run('check-schedule.mjs',variant)
 run('check-prompts.mjs',variant)
 run('check-focus.cjs',variant)
 run('check-scroll.cjs',variant)
 run('check-composer.mjs',variant)
 run('check-sites.mjs',variant)
 run('check-model.cjs',variant)
 run('next-groups.mts',variant)
 run('next-groups.mts','--mio',variant)
 run('next-pair.mts','0123','--quiet',variant)
 run('next-pair.mts','012','--review',variant)
 for(const order of ['0101','1010','0202','2020','1212','2121','012012','0303','3030','1313','3131','2323','3232','01230123'])run('next-pair.mts',order,variant)
}
