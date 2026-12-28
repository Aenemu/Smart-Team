// A deterministic transaction double for Node. Native browser runner uses the same scenarios.
import { test } from './indexed-scenarios.mjs'
const target=process.argv[2]
const keys=[]
let failRead=false
let committed=new Map()
const db={
 close(){},
 transaction(){
  if(failRead){failRead=false;throw new DOMException("closed","InvalidStateError")}
  const pending=structuredClone(committed)
  const callbacks=[]
  let aborted=false
  const table={
   getAllKeys:()=>({result:[...pending.keys()]}),
   getAll:()=>{keys.push('*'); return {result:structuredClone([...pending.values()])}},
   get(key){keys.push(key);const request={result:structuredClone(pending.get(key))};callbacks.push(request);return request},
   clear:()=>pending.clear(),
   put:(value,key)=>pending.set(key,structuredClone(value)),
   delete:key=>pending.delete(key)
  }
  const tx={objectStore:()=>table,abort(){aborted=true}}
  queueMicrotask(()=>{
   for(const req of callbacks){if(aborted)break;req.onsuccess()}
   if(aborted)return tx.onabort()
   committed=pending
   tx.oncomplete()
  })
  return tx
 }
}
globalThis.window=globalThis
globalThis.indexedDB={open(){
 const request={result:db}
 queueMicrotask(()=>request.onsuccess())
 return request
}}
await test('./dist/'+target+'/assets/store.js')
console.log('PASS '+target+' simulated IndexedDB migration, interruption, rollback, encrypted restore, concurrent updates and deletion')

// 1,037 messages and a second room: recent reads, cache invalidation and bounded history.
import assert from 'node:assert/strict'
const api=await import('./dist/'+target+'/assets/store.js')
const store=api.createDefaultStore()
store.currentChatId='a'
for(const [id,total] of [['a',1037],['b',204]]){
 store.chatOrder.push(id)
 const chat=store.chatsById[id]={id,name:id,roleIds:[],messageIds:[],nextMessageSeq:total+1,status:'draft',createdAt:1,updatedAt:1}
 for(let i=1;i<=total;i++){
  const mid=id+i
  chat.messageIds.push(mid)
  store.messagesById[mid]={id:mid,chatId:id,seq:i,type:'user',content:mid,createdAt:i}
 }
}
await api.saveStore(store)
keys.length=0
const recent=await api.loadRecentStore()
assert.equal(recent.historyCounts.a,1037)
assert.equal(Object.keys(recent.messagesById).length,101)
assert.deepEqual(recent.chatsById.b.messageIds,['b204'])
assert.equal(recent.chatsById.a.messageIds[0],'a938')
assert.equal(keys.filter(k=>k.startsWith('openteam.messages.')).length,3)
assert.ok(!keys.includes('*'))
await assert.rejects(api.saveStore(recent))
recent.messagesById.a938.content='modified'
keys.length=0
assert.equal((await api.loadRecentStore()).messagesById.a938.content,'a938')
assert.equal(keys.filter(k=>k.startsWith('openteam.messages.')).length,0)
const all=recent.chatsById.a.messageIds.slice()
while(all.length<1037){
 const page=await api.readHistoryPage('a',all[0],'older')
 assert.ok(page.messages.length>0&&page.messages.length<=100)
 all.unshift(...page.messages.map(m=>m.id))
}
assert.deepEqual(all,store.chatsById.a.messageIds)
assert.equal((await api.readHistoryPage('a','a37','newer')).messages[0].id,'a38')
keys.length=0
await api.readHistoryPage('a','a938','older')
assert.ok(keys.some(k=>k.startsWith('openteam.messages.')))
await assert.rejects(api.readHistoryPage('a','missing','older'))
keys.length=0
const switched=await api.switchStoredChat('b',(s,chat)=>{s.viewState.chatReadSeqById.b=chat.nextMessageSeq-1},()=>777)
assert.equal(switched.chatsById.b.messageIds.length,100)
assert.equal(switched.currentChatId,'b')
assert.ok(!keys.includes('*'))
assert.equal((await api.loadStore()).chatsById.a.messageIds.length,1037)
const other=await import('./dist/'+target+'/assets/store.js?writer')
await api.loadRecentStore()
await other.updateStoreQueued(s=>{s.messagesById.b204.content='other'})
assert.equal((await api.loadRecentStore()).messagesById.b204.content,'other')
failRead=true
assert.equal((await api.loadRecentStore()).messagesById.b204.content,'other')
console.log('PASS '+target+' 1241 messages, selective switch, cache eviction, isolated edits, stale connection retry')

const backups=api.createBackupService({images:{},theme:{get:()=>'auto'},recovery:{}})
const key='fixture-password'
const archive=await backups.exportFile(key)
const preview=await backups.preview(archive,key)
assert.equal(preview.summary.messages,1241)
assert.equal(preview.summary.chats,2)
console.log('PASS '+target+' full archive includes off-page history and inactive rooms')

await api.updateStoreQueued(db=>{
 db.rolesById.r={id:'r',name:'A',chatId:'a',status:'thinking'}
 db.chatsById.a.roleIds=['r']
 db.messagesById.a311.deliveryStatus={r:'pending'}
})
keys.length=0
const ack=await api.patchPromptAck('a','r','a311',(room,role,msg)=>{
 assert.equal(msg.id,'a311')
 msg.deliveryStatus.r='sent'
 return true
})
assert.ok(!ack.ignored && !keys.includes('*'))
assert.equal((await api.loadStore()).messagesById.a311.deliveryStatus.r,'sent')
assert.equal((await api.loadStore()).chatsById.a.messageIds.length,1037)
console.log('PASS '+target+' targeted delivery acknowledgement, including off-page prompt')

await api.updateStoreQueued(db=>{db.settings.agentControlEnabled=true})
keys.length=0
const task=await api.loadTaskView('a','a1035')
assert.equal(task.messagesById.a1037.content,'a1037')
assert.equal(Object.keys(task.messagesById).length,3)
assert.equal(keys.some(k=>k.startsWith('openteam.messages.b')),false)
assert.ok(!keys.includes('*'))
keys.length=0
for(let j=0;j<10;j++){
 const repeat=await api.loadTaskView('a','a1035',task.revision)
 assert.equal(repeat.revision,task.revision)
}
assert.equal(keys.filter(k=>k.startsWith('openteam.messages.')||k==='*').length,0)
const patch=await api.patchRoomMetadata('a',s=>{s.rolesById.r.status='ready';return true})
assert.ok(patch.result&&!keys.includes('*'))
assert.equal(patch.store.rolesById.r.status,'ready')
assert.equal((await api.loadTaskView('a','a311',task.revision)).messagesById.a311.deliveryStatus.r,'sent')
assert.equal((await api.loadStore()).messagesById.b204.content,'other')
await api.patchRoomMetadata('a',s=>{
 s.rolesById.r.lastPromptMessageId='a1035'
 s.rolesById.r.status='thinking'
})
keys.length=0
const inactive=await api.loadRecentStore()
assert.equal(inactive.messagesById.a1035.id,'a1035')
assert.ok(!keys.includes('*'))
assert.equal(inactive.historyCounts.a,1037)
console.log('PASS '+target+' ten unchanged task polls, targeted role patch, unrelated history retained')

import {readFileSync as readDiagFile} from 'node:fs'
import {runInNewContext as runDiag} from 'node:vm'
{
 const make=()=>runDiag(readDiagFile('src/background/diagnostics.js','utf8')+';({recordNoteFault,readTeamEvents})',{indexedDB,extensionApi:{runtime:{getURL:()=> 'test/team.html'}}})
 const ctx=make(),sender={url:'test/team.html'}
 for(let i=0;i<82;i++)await ctx.recordNoteFault({chatSite:'gemini',name:'private-data'},'READ','FORMAT')
 const reset=make(),read=req=>reset.readTeamEvents(req,sender)
 const result=await read({})
 assert.equal(result.faults.length,80)
 assert.equal(result.unavailable,false)
 assert.equal(result.events.length,0)
 assert.doesNotMatch(JSON.stringify(result),/private-data/)
 const node=()=>({children:[],textContent:'',append(x){this.children.push(x)},replaceChildren(){this.children=[];this.textContent=''},showModal(){this.open=true},setAttribute(){},classList:{toggle(){}}})
 const nodes={},get=id=>nodes[id]??=node()
 const jt=(_,req)=>read(req)
 runDiag(readDiagFile('src/teamPage/diagnosticsView.js','utf8'),{document:{getElementById:get,createElement:node},jt})
 const click=async id=>{get('diagnostics-'+id).onclick();await new Promise(resolve=>setImmediate(resolve))}
 await click('open')
 const list=get('diagnostics-events')
 assert.equal(list.children.length,80)
 assert.equal(list.children[0].children[1].textContent,'Gemini')
 assert.equal(list.children[0].children[2].textContent,'查閱 · FORMAT（格式錯誤）')
 await click('recent')
 assert.equal(list.children.length,0)
 await click('faults')
 assert.equal(list.children.length,80)
 await click('clear')
 assert.equal((await ctx.readTeamEvents({},sender)).faults.length,0)
 console.log('PASS '+target+' simulated diagnostic restart, capacity, fault view and clear')
}

