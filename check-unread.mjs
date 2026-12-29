import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
for(const platform of ['Firefox','Chrome']){
 const js=fs.readFileSync('dist/'+platform+'/team.js','utf8')
 const run=vm.runInNewContext(js.slice(js.indexOf('function countRoleUnread'),js.indexOf('function B0(',js.indexOf('function countRoleUnread')))+';roleContextProgress',{
 document:{createElement:()=>({isConnected:true})},
 readHistoryPage:async()=>({start:0,messages:[{seq:6,type:'user',content:'older'},{seq:2,type:'user',content:'read'}]})})
 const role={contextCursor:3,id:'a',chatId:'chat'}
 const messages=[{stCliReadBy:'a',type:'assistant',status:'received',roleId:'b'}, {targetRoleIds:['b']},{senderRoleId:'a'},{type:'assistant',status:'received',roleId:'a'},
 {type:'assistant',status:'received',roleId:'b'},{type:'assistant',status:'error'}, {stFile:true},{stTask:true},{type:'assistant',status:'received',roleId:'b',stCliReadBy:'c'},{targetRoleIds:['a']}]
 const ids=messages.map((m,i)=>String(i))
 const store={chatsById:{chat:{messageIds:ids}},messagesById:messages.map((m,i)=>({seq:10+i,type:'user',content:'test',...m}))}
 assert.equal(run(role,x=>x,store,true).textContent,'未讀 3 條新消息')
 store.historyCounts={chat:12}
 const label=run(role,x=>x,store,true)
 await new Promise(r=>setImmediate(r))
 assert.equal(label.textContent,'未讀 4 條新消息')
 role.contextCursor=19
 assert.equal(run(role,x=>x,store,true).textContent,'未讀 0 條新消息')
 console.log('PASS',platform,'unread counts, visibility, private files, pagination, cursor')
}
