import assert from 'node:assert/strict'
globalThis.testReportTask=async(test,room,names,urls,calls)=>{
 const chatId=room.id
 const cmd=async(type,payload)=>{
   const res=await test.invoke({type,...payload})
   assert.ok(res.ok,res.error);return res
 }
 const profile=personalName=>cmd('GROUP_SETTINGS_UPDATE',{personalName})
 const group=myName=>cmd('GROUP_CHAT_UPDATE',{chatId,patch:{myName}})
 await cmd('OT_SET_ORDER',{chatId,auto:false,random:false,supplement:false,poll:false})
 async function send(expected,publisherId){
   const start=calls(test.tabsSendMessage).length
   const out=await cmd('GROUP_MESSAGE_SEND',{chatId,raw:'@所有人 測試名字',publisherId})
   assert.equal(out.message.senderName,expected)
   const frames=calls(test.tabsSendMessage).slice(start)
   assert.equal(frames.length,publisherId?2:3)
   for(const [,msg] of frames){
     assert.ok(msg.content.includes(expected),msg.content)
     const i=names.indexOf(msg.roleId)
     const res=await test.invoke({type:'TEAM_ROLE_REPLY',chatId,roleId:msg.roleId,messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,content:'<ST_QUIET>'},{tab:{id:101+i},frameId:i+1,url:urls[i]})
     assert.ok(res.ok,res.error)
   }
   return out.message.id
 }
 await profile('甲')
 const first=await send('甲')
 await group('乙')
 await send('乙')
 await profile('丙')
 await send('乙')
 await send('主持人','ChatGPT')
 const result=await group('')
 assert.equal(result.store.messagesById[first].senderName,'甲')
 await send('丙')
 console.log('PASS personal name, group override, publisher precedence, original history, clear and inherit')
}
process.argv.splice(2,0,'--mio')
await import('./next-groups.mts')
