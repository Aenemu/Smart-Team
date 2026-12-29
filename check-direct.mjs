import assert from 'node:assert/strict'
globalThis.testReportTask=async(test,c,names,urls,calls)=>{
 const invoke=(type,payload)=>test.invoke({type,...payload})
 for (let i=0;i<4;i++){
  const direct='site:'+names[i].toLowerCase()
  const created=await invoke('GROUP_CHAT_CREATE',{direct})
  assert.ok(created.ok,created.error)
  const {chat}=created,chatId=chat.id,roleId=chat.roleIds[0]
  assert.equal(chat.directKey,direct)
  assert.equal(chat.roleIds.length,1)
  assert.notEqual(roleId,names[i])
  assert.equal((await invoke('GROUP_CHAT_CREATE',{direct})).chat.id,chatId)
  assert.equal((await invoke('GROUP_ROLE_CREATE',{chatId,name:'Other',chatSite:i?'chatgpt':'claude',modelSource:'site'})).ok,false)
  const sender={tab:{id:301+i},frameId:10+i,url:urls[i]}
  const ready=await test.invoke({type:'TEAM_FRAME_ROLE_READY',roleId,chatId},sender)
  assert.ok(ready.ok,ready.error)
  const raw='測試 hello@example.com ＠Claude'
  const sent=await invoke('GROUP_MESSAGE_SEND',{chatId,raw})
  assert.ok(sent.ok,sent.error)
  assert.equal(sent.store.chatsById[chatId].otWave,undefined)
  const prompts=calls(test.tabsSendMessage)
  assert.equal(prompts.length,i+1)
  const msg=prompts.at(-1)[1]
  assert.equal(msg.roleId,roleId)
  assert.ok(msg.content.includes(raw),msg.content)
  assert.match(msg.content,/私聊|Private chat/)
  assert.doesNotMatch(msg.content,/群聊成員|Group chat members/)
  console.log('PASS direct',direct)
 }
}
process.argv.splice(2,0,'--mio')
await import('./next-groups.mts')
