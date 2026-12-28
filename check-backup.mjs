import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
const target=process.argv[2], db={}, writes=[], reads=[], blobs=new Map()
let quota=false, recoveryFail=false, previous, color='dark'
const area={
 async get(keys){
   reads.push(keys)
   return structuredClone(keys==null?db:Object.fromEntries([].concat(keys).filter(k=>Object.hasOwn(db,k)).map(k=>[k,db[k]])))
 },
 async set(values){
   if(quota) throw Error('quota')
   writes.push(...Object.keys(values))
   Object.assign(db,structuredClone(values))
 },
 async remove(keys){for(const key of [].concat(keys))delete db[key]}
}
globalThis.chrome=globalThis.browser={storage:{local:area}}
const api=await import('./dist/'+target+'/assets/store.js')
const s=api.createDefaultStore()
s.chatOrder=['c']
s.currentChatId='c'
s.chatsById.c={id:'c',name:'fixture',roleIds:[],messageIds:[],mode:'collaborative',nextMessageSeq:102,status:'ready',createdAt:1,updatedAt:1}
api.createGroupRole(s,{chatId:'c',name:'A',chatSite:'claude'},'r',1)
s.rolesById.r.status='ready'
for(let i=1;i<=101;i++){
 const id='m'+i
 s.messagesById[id]={id,seq:i,chatId:'c',content:'test'+i,type:'user',status:'received',createdAt:i}
 s.chatsById.c.messageIds.push(id)
}
s.messagesById.m1.attachments=[{id:'img',type:'image',status:'ready',size:3,mimeType:'image/png',fileName:'a.png'}]
blobs.set('img',{blob:new Blob(['abc'],{type:'image/png'})})
s.settings.agentControlEnabled=true
s.settings.externalModelsById.ext={id:'ext',name:'ext',baseUrl:'https://example.invalid',format:'openai',apiKey:'dummy-only',modelName:'model',createdAt:1,updatedAt:1}
s.settings.externalModelOrder=['ext']
await api.saveStore(s)
const notes='smartTeam.privateNotes.v1'
db[notes]={r:{text:'fixture-note',version:2,previous:'fixture-previous'}}
reads.length=writes.length=0
await api.updateStoreQueued(store=>{store.messagesById.m101.content='hello'})
assert.deepEqual(writes,['openteam.messages.c.000002'])
assert.ok(!reads.includes(null))
writes.length=0
await api.updateStoreQueued(()=>{})
assert.equal(writes.length,0)
console.log('PASS '+target+' isolated chunk write and no-op')
const service=api.createBackupService({
 images:{async get(id){return blobs.get(id)},async put(rec){blobs.set(rec.id,rec)},async deleteByIds(ids){ids.forEach(id=>blobs.delete(id))}},
 recovery:{async put(text){if(recoveryFail)throw Error('recovery');previous=text},async get(){return previous}},
 theme:{get:()=>color,set:v=>{color=v}},crypto:webcrypto
})
const key='password-123', backup=await service.exportFile(key)
assert.ok(!/fixture-note|dummy-only|hello/.test(backup))
await assert.rejects(service.preview(backup,'wrong-password'))
await assert.rejects(service.preview(backup.slice(0,-5)+'zzz"}',key))
const view=await service.preview(backup,key)
assert.deepEqual({...view.summary,createdAt:0},{chats:1,messages:101,images:1,models:1,notes:1,createdAt:0})
assert.equal(writes.length,0)
console.log('PASS '+target+' encrypted preview, wrong password and damaged archive')
const chunk='openteam.messages.c.000002', saved=db[chunk]
delete db[chunk]
await assert.rejects(service.exportFile(key))
db[chunk]=saved
const pic=blobs.get('img')
blobs.clear()
await assert.rejects(service.exportFile(key))
blobs.set('img',pic)
await api.updateStoreQueued(store=>{store.messagesById.m101.content='newer';store.rolesById.r.status='thinking'})
await assert.rejects(service.exportFile(key))
await api.updateStoreQueued(store=>{store.rolesById.r.status='ready'})
db[notes]={}
color='light'
const original=structuredClone(db)
recoveryFail=true
await assert.rejects(view.restore(),/recovery/)
recoveryFail=false
previous='prior-copy'
quota=true
await assert.rejects((await service.preview(backup,key)).restore(),/quota/)
quota=false
assert.equal(previous,'prior-copy')
assert.deepEqual(db,original)
assert.deepEqual([...blobs.keys()],['img'])
console.log('PASS '+target+' missing data, busy room and failed restore keep original')
assert.deepEqual(await (await service.preview(backup,key)).restore(),[])
const loaded=await api.loadStore()
assert.equal(loaded.messagesById.m101.content,'hello')
assert.equal(loaded.settings.agentControlEnabled,false)
assert.equal(loaded.settings.externalModelsById.ext.apiKey,'dummy-only')
assert.equal(db[notes].r.previous,'fixture-previous')
assert.equal(color,'dark')
assert.equal(await blobs.get(loaded.messagesById.m1.attachments[0].id).blob.text(),'abc')
assert.equal(blobs.size,1)
await (await service.preview(await service.recoveryFile(),key)).restore()
assert.equal((await api.loadStore()).messagesById.m101.content,'newer')
assert.deepEqual(db[notes],{})
assert.equal(color,'light')
console.log('PASS '+target+' full restore and recovery including attachments')
