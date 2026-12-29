import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
const variant=process.argv.at(-1)
const docs=new Map()
globalThis.reportStorage={open(){
 const req={result:{close(){},transaction(){
   const tx={objectStore:()=>({
     delete(key){docs.delete(JSON.stringify(key))},
     getAllKeys(){return {result:[...docs.keys()].map(key=>JSON.parse(key))}},
     add(value,key){docs.set(JSON.stringify(key),value);return {}},
     get(key){return {result:docs.get(JSON.stringify(key))}}
   })}
   queueMicrotask(()=>tx.oncomplete())
   return tx
 }}}
 queueMicrotask(()=>req.onsuccess())
 return req
}}
registerHooks({load(url,ctx,next){
 const ret=next(url,ctx)
 if(url.endsWith('/background.js')){
   return {...ret,source:String(ret.source).replace('function stReportKeys(remove){','function stReportKeys(remove){const indexedDB=globalThis.reportStorage;').replace('async function stFileIO(meta,text){','async function stFileIO(meta,text){const indexedDB=globalThis.reportStorage;')+
     '\n;globalThis.testReport={nm,stManageReports,team:extensionApi.runtime.getURL("team.html"),cmd:wC,stSplitReport,stReportHint,buildUnsyncedContext,stDownloadReport,stFileIO};'}
 }
 return ret
}})
globalThis.testReportTask=async (test,room,names,urls,calls)=>{
 const {cmd,stSplitReport,stReportHint,buildUnsyncedContext}=globalThis.testReport
 const bad=await cmd({id:'bad',action:'task.post',payload:{chatId:room.id,content:'不可發布',waitUntil:'name:no-such-member'}})
 assert.equal(bad.ok,false)
 assert.equal(calls(test.tabsSendMessage).length,0)
 const post=await cmd({id:'unique',action:'task.post',payload:{publisherId:'ChatGPT',chatId:room.id,content:'測試任務',target:'all'}})
 assert.ok(post.ok,JSON.stringify(post.error))
 const task=post.data.message
 assert.ok(task.stTask)
 const prompts=calls(test.tabsSendMessage).map(x=>x[1])
 assert.equal(prompts.length,2)
 const wait=(until='first',after='')=>cmd({id:crypto.randomUUID(),action:'task.wait',payload:{chatId:room.id,messageId:task.id,until,after,timeoutMs:15}})
 const empty=await wait()
 assert.equal(empty.data.waitState,'timeout')
 let cursor
 for(const [j,msg] of prompts.entries()){
   assert.match(msg.content,/ST_END_REPORT/)
   const i=names.indexOf(msg.roleId)
   const body=j?'## 僅限本地二\n\n- **測試**':'僅限本地一'
   const resp=await test.invoke({type:'TEAM_ROLE_REPLY',chatId:room.id,roleId:msg.roleId,messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,content:'<ST_REPORT>\n'+body+'\n<ST_END_REPORT>'},{tab:{id:101+i},frameId:i+1,url:urls[i]})
   assert.ok(resp.ok,resp.error)
   assert.ok(!JSON.stringify(resp).includes(body))
   assert.ok(!JSON.stringify(test.getStore()).includes(body))
   const m=resp.message
   if(!j){
     const first=await wait()
     assert.equal(first.data.complete,false)
     assert.equal(first.data.waitState,'report')
     assert.equal(first.data.reports[0].text,body)
     assert.equal((await test.invoke({type:'GROUP_STORE_GET'})).store.messagesById[m.id].stCliReadBy,'ChatGPT')
     cursor=first.data.cursor
     assert.equal((await wait('name:'+prompts[1].roleId)).data.waitState,'timeout')
   }
   assert.equal(await testReport.stFileIO({...m,chatId:'foreign'}),undefined)
   let link
   globalThis.document={createElement:()=>({click(){link=this}})}
   await testReport.stDownloadReport(m)
   assert.match(link.download,/\.md$/)
   assert.match((await import('node:buffer')).resolveObjectURL(link.href).type,/^text\/markdown/)
   assert.match(msg.content,/Markdown/)
   assert.equal(await (await import('node:buffer')).resolveObjectURL(link.href).text(),body)
   const legacy={...m,stFile:{id:crypto.randomUUID()}}
   await testReport.stFileIO(legacy,'舊報告')
   await testReport.stDownloadReport(legacy)
   assert.match(link.download,/\.txt$/)
   assert.equal(await (await import('node:buffer')).resolveObjectURL(link.href).text(),'舊報告')
 }
 const result=await cmd({id:'read',action:'task.read',payload:{chatId:room.id,messageId:task.id}})
 const second=await wait('first',cursor)
 assert.deepEqual(second.data.reports.map(x=>x.text),['## 僅限本地二\n\n- **測試**'])
 assert.equal((await wait('first',second.data.cursor)).data.reports.length,0)
 assert.equal((await wait('name:'+prompts[1].roleId)).data.reports[0].text,'## 僅限本地二\n\n- **測試**')
 assert.equal((await wait('role:'+prompts[0].roleId)).data.reports[0].text,'僅限本地一')
 assert.equal((await wait('first','unknown-file')).ok,false)
 assert.equal((await wait()).data.reports.length,1)
 console.log('PASS '+variant+' first, role, name, deadline, resume, invalid cursor and preflight')
 assert.ok(result.ok,JSON.stringify(result.error))
 assert.deepEqual(result.data.reports.map(r=>r.text),['僅限本地一','## 僅限本地二\n\n- **測試**'])
 assert.ok(result.data.reports.every(r=>r.format==='md' && r.name.endsWith('.md')))
 assert.ok(result.data.replies.every(r=>r.content==='【MD】'))
 assert.ok(!JSON.stringify(calls(test.tabsSendMessage)).includes('僅限本地'))
 assert.ok(stSplitReport('<ST_REPORT>\n未完成').invalid)
 assert.ok(stSplitReport('內容\n<ST_END_REPORT>').invalid)
 assert.ok(stSplitReport('<ST_REPORT>\n<ST_MEMO:READ>\n<ST_END_REPORT>').invalid)
 assert.equal(stSplitReport('收到\n&lt;ST_REPORT&gt;\n原文\n&lt;ST_END_REPORT&gt;').summary,'收到')
 assert.equal(stReportHint(task,{otWave:{messageId:task.id,activePoll:true}},false),'')
 assert.equal(stReportHint({},room,false),'')
 const {nm,stManageReports,team}=testReport
 const sender={url:team},saved=result.data.reports
 const req={op:'delete',chatId:room.id,ids:[saved[0].id]}
 const count=docs.size
 nm.reportFiles=async()=>{throw Error('offline')}
 assert.equal((await stManageReports(req,{url:'https://example.com'})).ok,false)
 await assert.rejects(stManageReports(req,sender),/offline/)
 assert.equal(docs.size,count)
 nm.reportFiles=async(op,names)=>{
   assert.equal(op,'delete')
   assert(!names.some(n=>n.includes('/')))
   return {ok:true}
 }
 const other={id:'other-msg',sourceMessageId:'other-task',roleId:'other-role',chatId:'other',stFile:{id:crypto.randomUUID()}}
 await testReport.stFileIO(other,'keep')
 await assert.rejects(stManageReports({...req,chatId:'other'},sender))
 await assert.rejects(stManageReports({...req,ids:[saved[0].id,other.stFile.id]},sender))
 assert.equal(await testReport.stFileIO(other),'keep')
 const removed=await stManageReports(req,sender)
 assert.equal(docs.size,count)
 const residue=removed.store.messagesById[saved[0].messageId]
 assert.equal(residue.stFile.cleared,true)
 assert.equal(residue.roleName,saved[0].roleName)
 assert.equal(residue.content,'【MD】')
 assert.equal(await testReport.stFileIO(residue),undefined)
 const readBack=async()=> (await cmd({id:'again',action:'task.read',payload:{chatId:room.id,messageId:task.id}})).data
 assert.equal((await readBack()).reports.length,1)
 await stManageReports({...req,ids:[saved[1].id]},sender)
 assert.equal(docs.size,count-1)
 assert.equal(await testReport.stFileIO(other),'keep')
 assert.equal((await readBack()).reports.length,0)
 console.log('PASS '+variant+' offline, single and bulk cleanup, message retained, CLI no longer serves deleted content')
 console.log('PASS '+variant+' task post, document isolation, tags, two authors, private read')
}
process.argv.splice(-1,0,'--mio')
await import('./next-groups.mts')
