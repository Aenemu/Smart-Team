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
    document.getElementById('ot-poll').checked=chat.pollOrder!==false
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
      poll:document.getElementById('ot-poll').checked,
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
  const line=wave.groups.map(({number,ids,deferred,offer,poll,early,priority},i)=>{
    const names=ids.map(id=>ae.rolesById[id]?.name).filter(Boolean).join('、')
    if(!names)return ''
    return (i===wave.index?'▶ ':'')+(offer?'確認意願 ':poll?'輪前排序 ':early?(priority===2?'搶先 +2 ':'搶先 +1 '):deferred?(priority===-2?'延後 −2 ':priority===-1?'延後 −1 ':'延後 '):number?number+' ':'')+names
  }).filter(Boolean).join(' → ')
  status.textContent='第 '+wave.round+'/'+(wave.loop?wave.limit:1)+' 輪 · '+line
  status.title=line
}
document.getElementById('ot-cancel-order').addEventListener('click',async()=>{
  const chat=Le()
  if(!chat?.otWave)return
  try{await ve('OT_SET_ORDER',{chatId:chat.id,cancelId:chat.otWave.messageId})}
  catch(err){ge(err.message)}
})
