export async function test(path='/store.js') {
 const check=(ok,label)=>{if(!ok) throw Error(label)}
 const meta='openteam.meta.v2', notes='smartTeam.privateNotes.v1',chunk='openteam.messages.c.000001'
 const local={
  [meta]:{version:7,chatOrder:['c'],currentChatId:'c',settings:{language:'en'}},
  'openteam.chat.c':{version:7,chat:{id:'c',name:'demo',roleIds:[],messageIds:['m'],nextMessageSeq:2},rolesById:{},messageChunkIds:['000001'],messageCount:1},
  [notes]:{agent:{text:'test',version:1}}, unrelated:123
 }
 let fail=true
 const api={storage:{local:{
  async get(keys){return structuredClone(keys===null?local:Object.fromEntries([].concat(keys).filter(k=>k in local).map(k=>[k,local[k]])))},
  async set(changes){if(fail)throw Error('interrupted');Object.assign(local,structuredClone(changes))},
  async remove(keys){for(const k of keys)delete local[k]}
 }}}
 window.browser=api
 window.chrome=window.chrome||{}
 window.chrome.storage=api.storage
 const mod=await import(path)
 const reject=async fn=>{try{await fn()}catch{return}throw Error('unexpected success')}
 await reject(()=>mod.loadStore())
 check(local[meta] && !local['smartTeam.indexed.v1'],'broken source preserved')
 local[chunk]={version:7,chatId:'c',chunkId:'000001',messages:[{id:'m',chatId:'c',seq:1,type:'user',content:'hello',createdAt:1}]}
 await reject(()=>mod.loadStore())
 check(local[chunk] && !local['smartTeam.indexed.v1'],'interrupted migration')
 fail=false
 const read=async()=> (await mod.loadStore()).messagesById.m.content
 check(await read()==='hello' && local.unrelated===123 && !local[meta] && !local[notes] && local['smartTeam.indexed.v1'],'migration')
 await mod.updateStoreQueued((db,vault)=>{db.messagesById.m.content='ok'; vault.agent.text='changed'})
 await reject(()=>mod.updateStoreQueued((db,vault)=>{db.messagesById.m.content='bad';vault.agent.text='bad';vault.agent.invalid=()=>{}}))
 check(await read()==='ok','transaction rollback')
 let note
 await mod.updateStoreQueued((db,vault)=>{note=vault.agent.text})
 check(note==='changed','note rollback')
 let recovery
 const service=mod.createBackupService({images:{},theme:{get:()=>'dark',set:()=>{}},recovery:{get:async()=>recovery,put:async v=>{recovery=v}}})
 const password='test-password'
 const file=await service.exportFile(password)
 await mod.updateStoreQueued((db,vault)=>{db.messagesById.m.content='new';vault.agent.text='new'})
 await (await service.preview(file,password)).restore()
 check(await read()==='ok','restored')
 await (await service.preview(recovery,password)).restore()
 check(await read()==='new','recovered')
 const other=await import(path+'?other')
 check((await other.loadStore()).messagesById.m.content==='new','new connection')
 await Promise.all([other,mod].map(m=>m.updateStoreQueued(db=>{db.messagesById.m.content+='!'})))
 check(await read()==='new!!','concurrency')
 await mod.updateStoreQueued(db=>{delete db.chatsById.c;delete db.messagesById.m;db.chatOrder=[];delete db.currentChatId})
 check(!(await other.loadStore()).chatOrder.length,'delete')
}
