const De="全部",Xt=5,eo=["gemini","chatgpt","claude","deepseek","grok"];// One website identity per chat. Use the native role command to keep existing chats intact.
function ll(deps) {
  const modal = deps.addPersonModalEl
  const close = deps.closeAddPersonEl
  const buttons = [...modal.querySelectorAll('button[data-site]')]
  const add = deps.addRoleFormEl.querySelector('button')
  const hint = deps.addRoleFormEl.querySelector('p')
  let selectedChat, saving = false, previous
  function closePeopleModals(){
    if(modal.hidden) return
    modal.hidden = true
    selectedChat = undefined
    previous?.focus()
  }
  function openAddPersonDialog(){
    const chat = deps.getCurrentChat()
    if(!chat || saving) return
    selectedChat = chat.id
    previous = document.activeElement
    modal.hidden = false
    renderAddPersonDialog()
    ;(buttons.find(b=>!b.disabled) || close).focus()
  }
  function renderAddPersonDialog(){
    const chat = deps.getCurrentChat()
    const store = deps.getStore()
    const en = store.settings.language === 'en'
    const external = deps.addRoleFormEl.querySelector('#open-external-models')
    external.textContent = en ? 'Add external agent' : '添加外部智能體'
    external.title = en ? 'Manage external agents' : '管理外部智能體'
    if(!modal.hidden && selectedChat !== chat?.id) closePeopleModals()
    const present = new Set()
    for(const id of chat?.roleIds || []){
      const role = store.rolesById[id]
      if(role && role.modelSource !== 'external') present.add(role.chatSite || store.settings.defaultChatSite)
    }
    for(const button of buttons){
      const joined = present.has(button.dataset.site)
      button.disabled = saving || joined
      button.querySelector('small').textContent = joined ? (en?'Added':'已加入') : '＋'
    }
    const full = buttons.every(button=>present.has(button.dataset.site))
    add.disabled = !chat || saving || full
    add.textContent = full ? (en?'All agents added':'已加入全部智能體') : (en?'Add agent':'加入智能體')
    hint.hidden=true
    modal.querySelector('h2').textContent = en ? 'Choose an agent' : '選擇智能體'
    modal.querySelector('p').hidden=true
    close.setAttribute('aria-label',en?'Close':'關閉')
  }
  function registerPeopleLibraryEvents(){
    deps.addRoleFormEl.addEventListener('submit', event=>{event.preventDefault();openAddPersonDialog()})
    close.addEventListener('click',closePeopleModals)
    modal.addEventListener('click',event=>{if(event.target === modal) closePeopleModals()})
    modal.addEventListener('keydown',event=>{
      if(event.key !== 'Tab') return
      const last = buttons.filter(b=>!b.disabled).at(-1) || close
      if(event.shiftKey && event.target===close){ event.preventDefault();last.focus() }
      if(!event.shiftKey && event.target===last){ event.preventDefault();close.focus() }
    })
    for(const button of buttons) button.addEventListener('click',async()=>{
      renderAddPersonDialog()
      if(saving || modal.hidden || !selectedChat || button.disabled) return
      saving = true
      renderAddPersonDialog()
      try{
        await deps.runCommand('GROUP_ROLE_CREATE',{chatId:selectedChat, modelSource:'site',
          chatSite:button.dataset.site, name:button.dataset.name})
        closePeopleModals()
      }catch(error){
        deps.showError(error instanceof Error ? error.message : String(error))
      }finally{
        saving = false
        renderAddPersonDialog()
      }
    })
  }
  return {closePeopleModals,openAddPersonDialog,registerPeopleLibraryEvents,renderAddPersonDialog,renderTemplates(){}}
}

function to(e){return e==="chatgpt"?"ChatGPT":e==="claude"?"Claude":e==="deepseek"?"DeepSeek":e==="grok"?"Grok":"Gemini"}
