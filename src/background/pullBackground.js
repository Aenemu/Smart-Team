async function otCollect(request,sender){
  if(sender.url?.split(/[?#]/)[0]!==extensionApi.runtime.getURL('team.html'))return {ok:false}
  const before=await loadStore()
  const stages={}
  await Promise.all(Object.values(before.rolesById).map(async role=>{
    const {id:roleId,chatId,lastPromptMessageId:messageId,replyAttemptId}=role
    if(role.modelSource==='external'||!messageId||!replyAttemptId||role.status==='stopped')return
    const chat=before.chatsById[chatId]
    if(!chat||Qr(before,chat,role,messageId,replyAttemptId))return
    const binding=frameRegistry.getByRole(chatId,roleId)
    if(!binding?.ready||binding.tabId!==(sender.tab?.id??request.hostTabId)){stages[roleId]='binding';return}
    const ids={roleId,chatId,messageId,replyAttemptId}
    let timer
    try{
      const data=await Promise.race([
        sendRoleMessage(binding.tabId,binding.frameId,{type:'OT_READ_TURN',...ids,marker:otQuietToken(replyAttemptId)}),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(null),3000)})
      ])
      stages[roleId]=data?.stage||'frame'
      if(data?.stage!=='done'||!data.content||Object.keys(ids).some(k=>data[k]!==ids[k]))return
      if(frameRegistry.getByRole(chatId,roleId)?.frameId!==binding.frameId)return
      const result=await routeMessage({type:'TEAM_ROLE_REPLY',...ids,content:data.content,conversationId:data.conversationId,conversationUrl:data.conversationUrl},sender)
      if(!result?.ok||result.ignored)stages[roleId]='changed'
      else sendRoleMessage(binding.tabId,binding.frameId,{type:'OT_TURN_COMMITTED',...ids}).catch(()=>{})
    }catch{stages[roleId]='frame'}finally{clearTimeout(timer)}
  }))
  return {ok:true,store:await loadStore(),stages}
}
