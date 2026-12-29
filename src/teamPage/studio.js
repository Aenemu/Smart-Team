// Local display preferences only. Drafts and search results never leave this page.
const stUI={contacts:false,query:'',hits:new Map(),drafts:new Map()}
const stId=id=>document.getElementById(id)
function stLabel(zh,en){return ae.settings.language==='en'?en:zh}
function stNode(tag,cls,label){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(label)el.textContent=label
  return el
}
function stButton(label,fn,cls='btn btn-ghost'){
  const b=stNode('button',cls,label)
  b.type='button'; b.onclick=fn
  return b
}
function stPref(key,val){
  try{
    if(val===undefined)return localStorage.getItem('studio:'+key)
    localStorage.setItem('studio:'+key,val)
  }catch{if(val!==undefined)ge(stLabel('無法儲存外觀設定','Could not save appearance'))}
}
// Use the same contact key for all ordinary roles, regardless of their group nickname.
function stFaceKey(id){
  if(id==='self'||id.startsWith('site:')||id.startsWith('external:'))return id
  const role=ae.rolesById[id]
  if(role&&!role.chatGptGptsUrl&&!role.grokProjectUrl)return Yn(role,ae)
  return ae.chatsById[id]?.directKey||id
}
function stLegacyFaces(key){
  if(!key.startsWith('site:')&&!key.startsWith('external:'))return []
  const dm=Object.values(ae.chatsById).find(c=>c.directKey===key)
  return [...new Set([...(dm?[...dm.roleIds,dm.id]:[]),...Object.keys(ae.rolesById).filter(id=>stFaceKey(id)===key)])]
}
function stPicture(id){
  const key=stFaceKey(id)
  const current=stPref('face:'+key)
  if(current)return current
  for(const old of stLegacyFaces(key)){
    const img=stPref('face:'+old)
    if(img)return img
  }
  return null
}
function stFace(el,id){
  if(!id)return
  const img=stPicture(id)
  if(img?.startsWith('data:image/png;base64,')){
    el.style.setProperty('background','url("'+img+'") center / cover','important')
    el.textContent=''
  }else if(el===stUI.self){
    el.style.removeProperty('background')
    el.textContent=Array.from(ae.settings.personalName||'')[0]||stLabel('我','Me')
  }
}
function stChangePicture(id,data){
  const key=stFaceKey(id)
  try{
    if(data)localStorage.setItem('studio:face:'+key,data)
    else localStorage.removeItem('studio:face:'+key)
    if(!data)for(const old of stLegacyFaces(key))localStorage.removeItem('studio:face:'+old)
  }catch{stAvatarError(stLabel('無法儲存頭像，請檢查本機儲存空間。','Could not save picture. Check local storage.'));return}
  ne.messageNodeCache.clear()
  Yo()
  if(stUI.faces?.open)stUI.redrawFaces()
}
function stAvatarError(message){
  if(stUI.faces?.open)stUI.faceError.textContent=message
  else ge(message)
}
function stManageFaces(){
  const dialog=stUI.faces=stNode('dialog','st-faces')
  const heading=stNode('header','st-tools')
  const title=stNode('h2','',stLabel('管理頭像','Profile pictures'))
  title.id='st-faces-title'
  dialog.setAttribute('aria-labelledby',title.id)
  const close=stButton('×',()=>dialog.close(),'icon-btn')
  close.setAttribute('aria-label',stLabel('關閉','Close'))
  heading.append(title,close)
  const body=stNode('div','st-face-list')
  const error=stUI.faceError=stNode('p','st-face-error')
  error.setAttribute('role','alert')
  dialog.append(heading,stNode('p','tiny',stLabel('同一位聯絡人在各群與私聊共用頭像。點頭像更換圖片。','Click a picture to change it across groups and direct chats.')),error,body)
  const section=name=>body.append(stNode('h3','',name))
  function item(id,name,hint=''){
    const row=stNode('div','st-face-row')
    const pick=()=>stAvatar(id)
    const preview=stButton(Array.from(name)[0],pick,'st-initial')
    preview.setAttribute('aria-label',stLabel('更換頭像','Change picture')+' · '+name)
    stFace(preview,id)
    const text=stNode('div','',name)
    if(hint)text.append(stNode('small','',hint))
    const reset=stButton(stLabel('還原','Reset'),()=>stChangePicture(id,null))
    reset.disabled=!stPicture(id)
    row.append(preview,text,reset)
    body.append(row)
  }
  stUI.redrawFaces=()=>{
    const scroll=body.scrollTop
    body.replaceChildren()
    error.textContent=''
    item('self',stLabel('我','Me'))
    section(stLabel('聯絡人','Contacts'))
    const contacts=new Map(selectableModels(ae).map(m=>[m.key,m.label]))
    const groups=[]
    for(const id of ae.chatOrder){
      const c=ae.chatsById[id]
      if(!c)continue
      if(c.directKey){
        if(!contacts.has(c.directKey))contacts.set(c.directKey,c.name)
      }else groups.push(c)
    }
    for(const [key,label] of contacts){
      const dm=Object.values(ae.chatsById).find(c=>c.directKey===key)
      item(key,dm?.name||label,dm&&dm.name!==label?label:'')
    }
    for(const c of groups){
      section(c.name)
      item(c.id,c.name,stLabel('群聊頭像','Group picture'))
      for(const rid of c.roleIds){
        const role=ae.rolesById[rid]
        if(role&&!contacts.has(stFaceKey(rid)))item(rid,role.name,roleModelOption(role,ae).label)
      }
    }
    body.scrollTop=scroll
  }
  stUI.redrawFaces()
  dialog.onclose=()=>{dialog.remove();stUI.faces=null;stUI.redrawFaces=null;stUI.faceError=null}
  document.body.append(dialog)
  dialog.showModal()
}
function stEditableFace(el,id,mention){
  stFace(el,id)
  if(!id)return
  const label=stLabel('點選更換頭像','Click to change picture')+(mention?stLabel('，右鍵點名',' · Right-click to mention'):'')
  el.title=label
  el.tabIndex=0
  el.setAttribute('role','button')
  el.setAttribute('aria-label',label)
  el.setAttribute('data-edit-face','')
  function choose(event){
    event.preventDefault()
    event.stopPropagation()
    stAvatar(id)
  }
  el.addEventListener('click',choose)
  el.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' ')choose(event)
  })
  if(mention)el.addEventListener('contextmenu',event=>{
    event.preventDefault()
    event.stopPropagation()
    mention()
  })
}
function stAvatar(id){
  const input=stNode('input')
  input.type='file'; input.accept='image/png,image/jpeg,image/webp'
  input.onchange=async()=>{
    const file=input.files[0]
    if(!file)return
    try{
      if(file.size>8000000||!input.accept.split(',').includes(file.type))throw Error()
      const image=await createImageBitmap(file), size=Math.min(image.width,image.height)
      const canvas=stNode('canvas');canvas.width=canvas.height=96
      canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,96,96)
      image.close()
      stChangePicture(id,canvas.toDataURL())
    }catch{stAvatarError(stLabel('請選擇 8 MB 內的 PNG、JPEG 或 WebP','Choose PNG, JPEG or WebP up to 8 MB'))}
  }
  input.click()
}
function stPinned(c){return stPref('pin:'+c.id)==='1'}
function stMenu(menu,c,refresh){
  if(c.directKey){
    for(const el of Array.from(menu.children).slice(0,3))el.remove()
    menu.lastElementChild.textContent=stLabel('刪除私聊','Delete chat')
    menu.lastElementChild.previousElementSibling.textContent=stLabel('關閉私聊','Close chat')
  }
  const close=()=>{ne.chatMenuChatId=undefined;refresh()}
  menu.prepend(stButton(stPinned(c)?stLabel('取消置頂','Unpin'):stLabel('置頂','Pin'),()=>{
    stPref('pin:'+c.id,stPinned(c)?'0':'1');close()
  }))
}
function stDraftSwitch(){
  const id=ne.selectedChatId, box=stId('message-input')
  if(stUI.id===id)return
  if(stUI.id && ae.chatsById[stUI.id])stUI.drafts.set(stUI.id,[box.value,box.selectionStart,box.selectionEnd])
  for(const key of stUI.drafts.keys())if(!ae.chatsById[key])stUI.drafts.delete(key)
  const [text,start,end]=stUI.drafts.get(id)||['',0,0]
  box.value=text;box.setSelectionRange(start,end)
  stUI.id=id;stUI.contacts=!!Le()?.directKey
  ne.selectedReference=undefined
  if(stUI.more)stUI.more.open=false
}
function stRooms(store){
  const list=store.chatOrder.map(id=>store.chatsById[id]).filter(Boolean)
  if(stUI.tabs)stUI.tabs.forEach((b,i)=>{
    b.textContent=i?stLabel('聯絡人','Contacts'):stLabel('群聊','Groups')
    b.setAttribute('aria-pressed',String(!!i===stUI.contacts))
    b.classList.toggle('st-unread',list.some(c=>!!c.directKey===!!i&&c.id!==ne.selectedChatId&&store.viewState?.chatHasNewMessageById?.[c.id]))
  })
  return list.filter(c=>!!c.directKey===stUI.contacts && (!stUI.query || c.name.toLowerCase().includes(stUI.query) ||
    c.directKey?.toLowerCase().includes(stUI.query)||stUI.hits.has(c.id))).sort((a,b)=>Number(stPinned(b))-Number(stPinned(a))||b.updatedAt-a.updatedAt)
}
async function stSearch(value){
  const token=stUI.token=Symbol(), query=stUI.query=value.trim().toLowerCase()
  stUI.hits.clear();jo()
  if(!query)return
  try{
    const full=await loadStore()
    if(token!==stUI.token)return
    for(const c of Object.values(full.chatsById)){
      for(let i=c.messageIds.length-1;i>=0;i--){
        const m=full.messagesById[c.messageIds[i]]
        if(!m || m.stFile || !['user','assistant'].includes(m.type))continue
        const content=String(m.content||''),at=content.toLowerCase().indexOf(query)
        if(at<0)continue
        stUI.hits.set(c.id,content.slice(Math.max(0,at-8),at+55));break
      }
    }
    jo()
  }catch(err){ge(err.message)}
}
async function stOpen(key){
  if(stUI.opening)return
  const c=Object.values(ae.chatsById).find(chat=>chat.directKey===key)
  stUI.search.value='';stSearch('')
  ne.peopleDrawerOpen=false
  if(c){jm(c.id);return}
  stUI.opening=true
  try{await ve('GROUP_CHAT_CREATE',{direct:key,mode:'collaborative',roles:[]})}
  catch(err){ge(err.message)}
  finally{stUI.opening=false}
}
function stContacts(store,deps){
  const list=deps.chatListEl
  for(const model of selectableModels(store)){
    if(Object.values(store.chatsById).some(c=>c.directKey===model.key))continue
    const member=Object.values(store.rolesById).find(r=>Yn(r,store)===model.key&&!r.chatGptGptsUrl&&!r.grokProjectUrl)
    const name=member?.name||model.label
    if(!(name+' '+model.label).toLowerCase().includes(stUI.query))continue
    const b=stButton('',()=>stOpen(model.key),'chat-item st-contact')
    const body=stNode('span','chat-item-body')
    body.append(stNode('strong','chat-name',name),stNode('span','summary-line',name===model.label?stLabel('開始私聊','Start chat'):model.label))
    const picture=stNode('span','chat-avatar '+deps.roleToneClass(name),deps.roleAvatarLabel(name))
    stFace(picture,model.key)
    b.append(picture,body,stNode('span','st-arrow','›'))
    list.append(b)
  }
  if(!list.childElementCount)list.append(deps.emptyCard(stLabel('找不到聯絡人','No contacts found'),''))
}

function stRecoverDraft(id,raw){
  if(ae.chatsById[id]&&!stUI.drafts.get(id)?.[0])stUI.drafts.set(id,[raw,raw.length,raw.length])
}
function stGrow(){
  const box=stId('message-input')
  const y=box.scrollTop
  box.style.height='auto'
  box.style.height=Math.min(176,Math.max(40,box.scrollHeight))+'px'
  box.scrollTop=y
}
function stMount(){
  const app=stId('app'), side=app.querySelector('.sidebar'), header=app.querySelector('.chat-header')
  stUI.pause=stButton('',async()=>{
    const chat=Le(),wave=chat?.otWave
    if(!wave)return
    try{await ve('OT_SET_ORDER',{chatId:chat.id,waveId:wave.messageId,pause:!wave.paused})}catch(err){ge(err.message)}
  },'btn st-pause')
  stId('ot-order-row').prepend(stUI.pause)
  const nav=stNode('div','st-nav'),search=stUI.search=stNode('input','st-search')
  search.type='search'
  search.oninput=()=>{clearTimeout(stUI.timer);stUI.token=null;stUI.timer=setTimeout(()=>stSearch(search.value),180)}
  stUI.tabs=[false,true].map(contacts=>stButton('',()=>{stUI.contacts=contacts;ne.chatMenuChatId=undefined;jo()},'st-tab'))
  nav.append(...stUI.tabs,search)
  stId('chat-list').before(nav)
  const foot=stNode('div','st-footer'), menu=stId('settings-menu')
  stUI.link=stNode('span','st-link')
  const self=stButton('',()=>stAvatar('self'),'st-initial')
  self.setAttribute('data-edit-face','')
  stUI.self=self
  const identity=stNode('div','st-identity')
  stUI.personal=stButton('',()=>renameMember({getStore:()=>ae,getCurrentChat:Le,runCommand:ve},
    {id:'self',name:ae.settings.personalName||''},ae.settings.language==='en',stUI.personal,'profile'),'st-personal')
  identity.append(stUI.personal,stUI.link)
  foot.append(self,identity,stId('settings-button'))
  side.append(foot,menu)
  menu.prepend(stId('theme-switch'))
  stId('backup-open').before(stButton(stLabel('管理頭像','Profile pictures'),()=>{
    menu.hidden=true;stId('settings-button').setAttribute('aria-expanded','false');stManageFaces()
  },'btn settings-toggle'))
  for(const [key,label,min,max,value] of [['font',stLabel('文字大小','Font'),14,22,16],['width',stLabel('訊息寬度','Width'),520,1100,820],['space',stLabel('訊息間距','Spacing'),4,28,14]]){
    const row=stNode('label','st-range',label), slider=stNode('input')
    slider.type='range';slider.min=min;slider.max=max;slider.value=stPref(key)||value
    const apply=()=>app.style.setProperty('--st-'+key,slider.value+'px')
    slider.oninput=()=>{apply();stPref(key,slider.value);stGrow()}
    apply();row.append(slider);menu.append(row)
  }
  const fold=stButton('☰',()=>{app.classList.toggle('st-fold');stGrow()},'icon-btn st-fold-btn')
  fold.title=stLabel('切換側欄','Toggle sidebar')
  header.prepend(fold)
  side.querySelector('.sidebar-header-actions').append(stButton('‹',()=>app.classList.add('st-fold'),'icon-btn st-close-side'))
  if(app.clientWidth>0 && app.clientWidth<=700&&Le())app.classList.add('st-fold')
  stId('chat-list').addEventListener('click',e=>{if(app.clientWidth<=700&&e.target.closest('.chat-item')&&!e.target.closest('.chat-menu-btn,.chat-action-menu,[data-edit-face]'))app.classList.add('st-fold')},true)
  const grip=stNode('div','st-grip')
  const resize=w=>app.style.setProperty('--st-side',Math.min(410,Math.max(234,w))+'px')
  resize(Number(stPref('side'))||286)
  grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);e.preventDefault()}
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))resize(e.clientX-app.getBoundingClientRect().left)}
  grip.onpointerup=()=>{stPref('side',side.clientWidth);stGrow()}
  side.append(grip)
  const more=stUI.more=stNode('details','st-more'), pop=stNode('div','st-pop'), summary=stNode('summary','','•••')
  summary.title=stLabel('更多操作','More actions')
  pop.append(stId('open-orchestration'),stId('restore-chat'))
  pop.onclick=()=>{more.open=false}
  more.append(summary,pop)
  header.querySelector('.chat-row').append(more)
  document.addEventListener('click',e=>{if(!more.contains(e.target))more.open=false})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')more.open=false})
  stUI.extra=stNode('section','st-extra')
  app.querySelector('.role-scroll').append(stUI.extra)
  const box=stId('message-input')
  box.rows=1
  box.addEventListener('input',stGrow)
  new ResizeObserver(entries=>{
    const width=entries[0].contentRect.width
    if(width!==stUI.boxWidth){stUI.boxWidth=width;stGrow()}
  }).observe(box)
  box.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
  box.addEventListener('drop',async e=>{
    const files=Array.from(e.dataTransfer.files)
    if(!files.length)return
    e.preventDefault()
    const id=ne.selectedChatId,prior=box.value
    if(files.some(f=>!/[.](txt|md)$/i.test(f.name))||files.reduce((sum,f)=>sum+f.size,0)>48000){
      ge(stLabel('只能拖入合計 48 KB 內的 TXT 或 Markdown 文字。','Drop TXT or Markdown up to 48 KB.'));return
    }
    try{
      const text=(await Promise.all(files.map(f=>f.text()))).join('\n')
      if(id!==ne.selectedChatId||box.value!==prior)return
      box.setRangeText(text,box.selectionStart,box.selectionEnd,'end')
      box.dispatchEvent(new Event('input',{bubbles:true}));box.focus()
    }catch(err){ge(err.message)}
  })
}
function stStudioRender(){
  if(!stUI.tabs){stMount();jo()}
  const app=stId('app'),chat=Le(),roles=Ye(),dm=!!chat?.directKey
  app.classList.toggle('st-direct',dm)
  stUI.search.placeholder=stLabel('搜尋名稱或訊息','Search names or messages')
  stUI.personal.textContent=ae.settings.personalName||stLabel('我','Me')
  stUI.personal.title=stLabel('修改個人名字','Edit personal name')
  stUI.self.title=stLabel('更換我的頭像','Change my picture')
  stUI.self.setAttribute('aria-label',stUI.self.title)
  stFace(stUI.self,'self')
  const connected=ne.controlStatus?.state==='connected'&&ae.settings.agentControlEnabled
  stUI.link.textContent=connected?stLabel('本機已連線','Connected'):ae.settings.agentControlEnabled?stLabel('等待本機連線','Connecting'):stLabel('本機控制已關閉','Local control off')
  stUI.link.classList.toggle('online',connected)
  const button=stId('toggle-people-drawer')
  const title=stId('role-panel-title'),section=stId('role-section-title')
  title.textContent=dm?stLabel('聯絡人資料','Contact details'):stLabel('群聊成員','Group members')
  section.textContent=dm?stLabel('智能體','Agent'):stLabel('本群智能體','Group agents')
  if(dm){
    stId('role-summary').textContent=chat.name
    button.setAttribute('aria-label',title.textContent)
  }
  button.title=title.textContent
  const collapse=stId('close-people-drawer')
  collapse.title=stLabel('收起','Collapse')
  collapse.setAttribute('aria-label',collapse.title)
  if(!chat)stId('chat-title').textContent=stLabel('選擇對話','Choose a chat')
  if(roles.length){
    button.replaceChildren()
    for(const r of roles.slice(0,4)){
      const face=stNode('span','st-initial',Array.from(r.name)[0])
      stFace(face,r.id);face.title=r.name;button.append(face)
    }
    if(roles.length>4)button.append('+'+(roles.length-4))
  }
  const typing=roles.filter(r=>r.status==='thinking').map(r=>r.name)
  otShowOrder()
  stUI.pause.textContent=chat?.otWave?.paused?stLabel('繼續排隊','Resume'):stLabel('暫停排隊','Pause')
  stUI.pause.title=stLabel('已傳送的請求會繼續執行','In-flight replies continue')
  const order=chat?.otWave?stId('ot-order-progress').textContent:''
  if(typing.length || order || dm)stId('chat-subtitle').textContent=typing.length?
    typing.join('、')+stLabel(' 正在輸入…',' typing…')+(order?' · '+order:''):
    order || stLabel('一對一聊天','Direct message')+' · '+(roles[0]?roleModelOption(roles[0],ae).label:chat.name)
  stGrow()
  if(!ne.peopleDrawerOpen||!chat)return
  const panel=stUI.extra
  panel.replaceChildren()
  if(order)panel.append(stNode('p','tiny',order))
  if(!dm)panel.append(otSettingsButton(chat,()=>{}))

  const docs=stButton(stLabel('查看任務文件','Task files'),()=>stReportDialog(chat))
  docs.setAttribute('aria-haspopup','dialog')
  panel.append(docs)
}


function stReportDialog(chat){
  const t=stLabel, dialog=stNode('dialog','st-faces st-reports')
  const head=stNode('header','st-tools'),title=stNode('h2','',t('任務文件','Task files'))
  title.id='st-report-title'
  dialog.setAttribute('aria-labelledby',title.id)
  const close=stButton('×',()=>dialog.close(),'icon-btn')
  close.setAttribute('aria-label',t('關閉','Close'))
  head.append(title,close)
  const list=stNode('div','st-report-list'),notice=stNode('p','tiny'),foot=stNode('div','st-report-actions')
  notice.setAttribute('role','status')
  dialog.append(head,stNode('p','tiny',chat.name),list,notice,foot)
  dialog.onclick=e=>e.stopPropagation()
  dialog.onclose=()=>dialog.remove()
  let busy=false
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onkeydown=e=>e.stopPropagation()
  document.body.append(dialog)
  dialog.showModal()
  async function remove(files,all=false){
    if(busy)return
    busy=true;close.disabled=true;list.inert=foot.inert=true
    try{
      const ids=new Set(files.map(m=>m.stFile.id))
      notice.textContent=''
      if(!ids.size){notice.textContent=t('沒有可刪除的文件。','No files to delete.');return}
      const scope=all?t('僅限目前對話「'+chat.name+'」','Only this conversation: '+chat.name):stFileName(files[0])
      if(!confirm(scope+'\n'+t('確定永久刪除 '+ids.size+' 份任務文件及 EXE 副本？自行下載的檔案不受影響。','Permanently delete '+ids.size+' reports and EXE copies? Manual downloads will remain.')))return
      notice.textContent=t('正在刪除…','Deleting…')
      await ve('ST_REPORT_FILES',{op:'delete',chatId:chat.id,ids:[...ids]})
      await render()
      notice.textContent=t('已刪除 '+ids.size+' 份任務文件。','Deleted '+ids.size+' reports.')
    }catch(err){notice.textContent=err.message}
    finally{busy=false;close.disabled=false;list.inert=foot.inert=false}
  }
  async function render(){
    const full=await loadStore()
    const files=Object.values(full.messagesById).filter(m=>m.chatId===chat.id&&m.stFile?.id&&!m.stFile.cleared).sort((a,b)=>b.seq-a.seq)
    list.replaceChildren();foot.replaceChildren()
    if(!files.length)list.append(stNode('p','tiny',t('這個對話還沒有任務文件。','No reports in this chat.')))
    for(const m of files){
      const row=stNode('div','st-report-row')
      const download=stButton(stFileName(m),()=>stDownloadReport(m).catch(err=>notice.textContent=err.message),'st-report-download')
      download.title=download.textContent
      const del=stButton(t('刪除','Delete'),()=>remove([m]),'btn st-delete')
      del.setAttribute('aria-label',del.textContent+' '+download.title)
      row.append(download,del); list.append(row)
    }
    const clear=stButton(t('刪除全部任務文件','Delete all task files'),()=>remove(files,true),'btn st-delete')
    clear.disabled=!files.length
    foot.append(clear)
  }
  render().catch(err=>notice.textContent=err.message)
}
