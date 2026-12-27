function otSettingsButton(room,hideMenu){
  const button=document.createElement('button')
  button.type='button'
  button.className='btn btn-ghost'
  button.textContent=ae.settings.language==='en'?'Chat settings':'群聊設定'
  button.addEventListener('click',()=>{
    hideMenu()
    const chat=ae.chatsById[room.id]
    if(!chat)return
    const dialog=document.getElementById('ot-settings')
    dialog.dataset.roomId=chat.id
    document.getElementById('ot-room-name').textContent=chat.name
    const pub=document.getElementById('ot-publisher')
    pub.replaceChildren()
    for(const id of ['',...chat.roleIds]){
      const option=document.createElement('option')
      option.value=id
      option.textContent=id?ae.rolesById[id]?.name||'未知成員':'我'
      pub.append(option)
    }
    document.getElementById('ot-auto').checked=chat.autoChat!==false
    document.getElementById('ot-limit').value=chat.autoLimit||5
    pub.value=chat.publisherId||''
    document.getElementById('ot-order').value=chat.randomReplies?'random':'together'
    document.getElementById('ot-extra').checked=!!chat.supplementReplies
    document.getElementById('ot-save-error').hidden=true
    dialog.showModal()
  })
  return button
}
document.getElementById('ot-dismiss').onclick=()=>document.getElementById('ot-settings').close()
document.getElementById('ot-settings-form').addEventListener('submit',async event=>{
  event.preventDefault()
  const dialog=document.getElementById('ot-settings')
  const save=document.getElementById('ot-save')
  const chatId=dialog.dataset.roomId
  if(save.disabled)return
  save.disabled=true
  try{
    await ve('OT_SET_ORDER',{chatId,random:document.getElementById('ot-order').value==='random',
      auto:document.getElementById('ot-auto').checked,limit:Number(document.getElementById('ot-limit').value)||5,
      publisherId:document.getElementById('ot-publisher').value,
      supplement:document.getElementById('ot-extra').checked})
    if(dialog.dataset.roomId===chatId)dialog.close()
  }catch(err){
    const error=document.getElementById('ot-save-error')
    error.textContent=err.message
    error.hidden=false
  }finally{save.disabled=false}
})
function otShowOrder(){
  const chat=Le()
  const status=document.getElementById('ot-order-progress')
  document.getElementById('ot-order-row').hidden=!chat?.otWave
  const wave=chat?.otWave
  document.getElementById('ot-cancel-order').hidden=!wave
  status.hidden=!wave
  if(!wave){status.textContent='';return}
  const line=wave.groups.map(({number,ids,deferred},i)=>{
    const names=ids.map(id=>ae.rolesById[id]?.name).filter(Boolean).join('、')
    return (i===wave.index?'▶ ':'')+(deferred?'延後 ':number?number+' ':'')+names
  }).join(' → ')
  status.textContent=(wave.auto?'第 '+wave.round+'/'+wave.limit+' 輪 · ':wave.second?'補充 · ':'')+line
  status.title=line
}
document.getElementById('ot-cancel-order').addEventListener('click',async()=>{
  const chat=Le()
  if(!chat?.otWave)return
  try{await ve('OT_SET_ORDER',{chatId:chat.id,cancelId:chat.otWave.messageId})}
  catch(err){ge(err.message)}
})
