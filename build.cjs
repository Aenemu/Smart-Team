// Node.js 22+; offline build from one shared extension tree. No npm dependencies.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const write=(f,data)=>fs.writeFileSync(f,data)
const version=JSON.parse(read('shared/manifest.json')).version
assert(/^1\.1\.\d+$/.test(version))
function sub(s,old,val){
 const i=s.indexOf(old)
 assert(i>=0 && i===s.lastIndexOf(old),'Unexpected input near '+old)
 return s.slice(0,i)+val+s.slice(i+old.length)
}
function section(s,start,end,val){
 const i=s.indexOf(start),j=s.indexOf(end,i+1)
 assert(i>=0 && j>i,start)
 return s.slice(0,i)+val+s.slice(j)
}
function build(target) {
 const ff=target==='Firefox', out=path.join('dist',target)
 fs.mkdirSync(out,{recursive:true})
 const emit=(file,body)=>write(path.join(out,file),body)
 const json=(file,obj)=>emit(file,JSON.stringify(obj,null,2)+'\n')
 const m=JSON.parse(read('shared/manifest.json'))
 const rules=JSON.parse(read('shared/openteam-frame-rules.json'))
 const asset='assets/imageAttachmentRepository-DBrzc-g8.js'
 let ui=read('shared/team.js'),bg=read('shared/background.js'),store=read('shared/'+asset),html=read('shared/team.html')
 ;({ui,bg}=require('./sender.cjs')({ui,bg,sub}))
 ui=section(ui,'function j0(e){','function W0(e){',read('theme.js'))
 bg=sub(bg,'const rm=FR([', '\n'+read('pull-background.js')+'\nconst rm=FR([{type:"OT_COLLECT",handler:otCollect},')
 ui=sub(ui,'j.textContent=v?"已停止回覆"', 'v||(j.dataset.otWait=m.id),j.textContent=v?"已停止回覆"')
 ui+='\n'+read('pull-ui.js')
 bg=sub(bg,'const rm=FR([',read('reply-order.js')+'\nconst otRoute=FR([')
 bg=sub(bg,'...pR({broadcastStoreUpdated:fr','...otHandlers({broadcastStoreUpdated:fr')
 bg=sub(bg,'const E=ce(I,y),A=Zt(I,E),U=vm(m,A,',`const E=ce(I,y);
 if(E.otWave)throw Error('本輪抽號回覆尚未結束，請稍後再傳送。')
 const A=Zt(I,E),U=vm(m,A,`)
 bg=sub(bg,'for(const P of J){const se=wo(', 'for(const P of otFirst(E,ae,J,A)){const se=wo(')
 bg=sub(bg,'await yR(e,y,x.message.id,x.deliveries);let T=k;for(const I of x.externalDeliveries)T=await ia(e,t,r,I)??T;',`await Promise.all([yR(e,y,x.message.id,x.deliveries),...x.externalDeliveries.map(plan=>ia(e,t,r,plan))]);let T=x.externalDeliveries.length?await Nn():k;`)
 bg=sub(bg,'o=Ck(e.userMessage,e.store.settings.language)','o=otInstruction(e)')
 bg=sub(bg,'a.seq>t.contextCursor&&a.id!==n.id&&a.roleId!==t.id','a.id!==n.id&&((a.seq>t.contextCursor&&a.roleId!==t.id)||(e.otWave?.second&&e.otWave.messageId===n.id&&a.sourceMessageId===n.id&&a.status==="received"))')
 bg=sub(bg,'if(Dt(s,t,r)&&(s.status==="received"||s.content.trim()))','if(t.otWave?.second&&t.otWave.messageId===n&&s?.seq<t.otWave.startSeq)continue;if(Dt(s,t,r)&&(s.status==="received"||s.content.trim()))')
 bg=sub(bg,'.filter(a=>a.seq<=n.seq).sort(','.filter(a=>a.seq<=n.seq||(t.otWave?.messageId===n.id&&a.sourceMessageId===n.id&&a.status==="received"&&a.type==="assistant")).sort(')
 bg=sub(bg,'K=Te(h.messageId),N=PR(A,U,F,K,e.log)',"K=Te(h.messageId),N=U.otWave?(()=>{throw Error('請等本輪抽號回覆完成後再重試。')})():PR(A,U,F,K,e.log)")
 html=sub(html,'<div class="composer-actions">',`<div id="ot-order-row" hidden>
 <button id="ot-cancel-order" class="btn" hidden type="button" title="取消還沒傳送的批次，保留已經送出的請求">取消排隊</button>
 <span id="ot-order-progress" role="status" hidden></span></div>
 <div class="composer-actions">`)
 ui=sub(ui,'function Sn(){Yo()', 'function Sn(){otShowOrder();Yo()')
 ui=sub(ui,'e.busyPreviewEl.textContent=R.length>0?', 'if(d?.otWave)e.sendButtonEl.disabled=true;e.busyPreviewEl.textContent=R.length>0?')
 ui=sub(ui,'async function Ch(){await gh()',read('reply-order-ui.js')+'\nasync function Ch(){await gh()')
 ui=sub(ui,'if(otChecking||!Jn.isPrimary()||(!document.querySelector', 'if(otChecking||!Jn.isPrimary()||(!Object.values(ae.chatsById).some(chat=>chat.otWave)&&!document.querySelector')
 for(const file of [...Object.values(m.icons),'team.css','LICENSE','assets/index-Cvqzct0I.js']){
   fs.mkdirSync(path.join(out,path.dirname(file)),{recursive:true})
   fs.copyFileSync('shared/'+file,path.join(out,file))
 }
 emit('content.js',require('./patch-content.cjs')(read('shared/content.js')))
 emit('team.css',read('shared/team.css')+'\n'+read('reply-order.css'))
 m.version=version
 m.name='Smart Team'
 // Extension pages receive runtime broadcasts. Only send tab messages to bound AI frames.
 bg=section(bg,'async function $m(e,t={})','function Dm(e)',`
async function otPush(payload) {
  try { return await chrome.runtime.sendMessage({type:za,payload}) }
  catch (err) { er.debug('workspace unavailable', {error:String(err)}) }
}
async function $m(store, options={}) {
  return otPush({type:'GROUP_STORE_UPDATED',store,excludeTabId:options.excludeTabId})
}
async function Pm(controlStatus) { return otPush({type:'GROUP_CONTROL_STATUS_UPDATED',controlStatus}) }
async function ga(message) { return otPush({type:'GROUP_DELIVERY_ERROR',message}) }
async function Hs(chatId,roleId,reason) {
  return (await otPush({type:'GROUP_ROLE_RECOVERY_REQUEST',chatId,roleId,reason}))?.ok===true
}
`)
 ui=sub(ui,'function xh(){chrome.runtime.onMessage.addListener((e,t,n)=>{',
 'function xh(){chrome.runtime.onMessage.addListener((e,t,n)=>{if(e?.type==="OPENTEAM_GROUP_PUSH"){if(t.id!==chrome.runtime.id||t.url?.startsWith("https:"))return false;e=e.payload;if(e?.excludeTabId!=null && e.excludeTabId===ne.hostTabId)return false;}')
 if(ff) {
   delete m.key
   delete m.version_name
   delete m.declarative_net_request
   m.background={scripts:['background.js'],type:'module'}
   m.browser_specific_settings={gecko:{id:'openteam-3web-local@openteam.invalid',strict_min_version:'140.0',
      data_collection_permissions:{required:['personalCommunications','websiteContent']}}}
   // Keep callback-based runtime.sendMessage in the UI and content scripts.
   bg=bg.replaceAll('chrome.','globalThis.browser.')
   store=store.replaceAll('chrome.storage.local','globalThis.browser.storage.local')
   ui=ui.replaceAll('chrome.tabs.','globalThis.browser.tabs.')
   const templates=rules.map(({id,priority,action,condition})=>({id,priority,action,condition:{urlFilter:condition.urlFilter}}))
   emit('firefox-start.js',read('firefox-start.js'))
   emit('launch.js',"import {startFirefox} from './firefox-start.js'\nstartFirefox(globalThis.browser,"+JSON.stringify(templates)+")\n")
   html=sub(html,'<script type="module" src="team.js"></script>',
     '<div class="modal-backdrop" id="firefox-check" hidden><section class="modal" role="dialog"><h2>Smart Team · Firefox</h2><p role="status"></p><button class="btn btn-primary" type="button">重試</button></section></div>\n    <script type="module" src="launch.js"></script>')
 } else {
   m.version_name=version+' · 4 Web'
   json('openteam-frame-rules.json',rules)
 }
 json('manifest.json',m)
 emit(asset,store)
 emit('background.js',bg)
 emit('team.js',ui)
 emit('team.html',html)
 let guide=read('shared/使用說明.txt').replace(/Smart Team 1\.1\.\d+/, 'Smart Team '+version+' · '+target)
 if(ff){
   guide=section(guide,'初次使用','常用範例',read('Firefox.txt')+'\n\n')
   guide=guide.replace('本副本修改了','Firefox 版使用背景模組及依本次安裝網址建立的工作階段規則。本副本修改了')
     .replace(/只有離線模擬測試。[^\n]+/,'僅通過離線測試，未驗證真實網站收發。如無法啟動，請查看 about:debugging 的擴充功能錯誤，確認四站權限。')
 }else guide=guide.replace('初次使用','如果已安裝舊版本，先備份群聊，解壓至原本的載入目錄並覆蓋，然後到 chrome://extensions 點重新載入。不要先移除。\n\n初次使用')
 emit('使用說明.txt',guide)
}
for (const target of ['Chrome','Firefox']) build(target)
console.log('Built Chrome and Firefox '+version)
