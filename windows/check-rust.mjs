// Integration fixture. No real profile, credential or extension is used.
import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createServer} from 'node:net'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
const exe=resolve(process.argv[2]),probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(r=>probe.close(r))
const dir=mkdtempSync(resolve(tmpdir(),'smart-test-'))
const env={...process.env,USERPROFILE:dir,OPENTEAM_DAEMON_PORT:String(port),PATH:process.env.SystemRoot+'\\System32'}
const child=spawn(exe,process.argv.includes('--tray')?[]:['--headless'],{env,cwd:dir,windowsHide:true})
const exited=once(child,'exit')
const timer=setTimeout(()=>child.kill(),20000)
const base='http://127.0.0.1:'+port
const cli=async(...a)=>JSON.parse((await promisify(execFile)(exe,a,{env,windowsHide:true,cwd:dir,timeout:5000})).stdout)
const status=async()=>await (await fetch(base+'/status')).json()
const socket=async()=>{const ws=new WebSocket('ws://127.0.0.1:'+port+'/ext?profileId=mock');await once(ws,'open');ws.send(JSON.stringify({type:'hello',extensionVersion:'mock',protocolVersion:1,reportWait:1}));return ws}
const next=async ws=>JSON.parse((await once(ws,'message'))[0].data).command
const reply=(ws,cmd,data)=>ws.send(JSON.stringify({type:'result',result:{id:cmd.id,ok:true,data}}))
try{
 for(let i=0;i<80;i++){if(await status().catch(()=>null))break;await delay(50)}
 assert.equal((await status()).pid,child.pid)
 const key=readFileSync(resolve(dir,'.openteam/control-token'),'utf8').trim()
 const headers={'X-OpenTeam':'1',Authorization:'Bearer '+key}
 const post=async(timeoutMs=1000)=>await (await fetch(base+'/command',{method:'POST',headers,body:JSON.stringify({action:'chat.list',id:'repeat',timeoutMs})})).json()
 assert.equal((await fetch(base+'/logs')).status,401)
 assert.equal((await fetch(base+'/shutdown',{method:'POST'})).status,401)
 assert.equal((await post()).error.code,'extension_not_connected')
 let ws=await socket()
 const receive=next(ws)
 const task=cli('task','post','--chat','example','--content','測試','--publisher-id','agent','--request-id','one','--target','name:成員')
 const cmd=await receive
 assert.deepEqual(cmd.payload,{chatId:'example',publisherId:'agent',content:'測試',requestId:'one',target:{roleNames:['成員']}})
 reply(ws,cmd,'accepted')
 assert.equal((await task).data,'accepted')
 assert.equal((await cli('doctor')).extension.version,'mock')
 const one=next(ws),pending=post(150),old=await one
 assert.equal((await post()).error.code,'busy')
 assert.equal((await pending).error.code,'task_timeout')
 const two=next(ws),active=post(),fresh=await two
 reply(ws,old,'late');reply(ws,fresh,'fresh')
 assert.equal((await active).data,'fresh')
 const three=next(ws),orphan=post();await three
 ws=await socket()
 assert.equal((await orphan).error.code,'extension_not_connected')
 assert.equal((await status()).pending,0)
 const four=next(ws),read=cli('task','read','--chat','example','--message','m')
 const query=await four;assert.equal(query.action,'task.read')
 reply(ws,query,{replies:['收到']})
 assert.deepEqual((await read).data.replies,['收到'])
 assert.ok((await cli('daemon','logs')).logs.length)
 for(const wait of [true,false]){
   const id=crypto.randomUUID()
   const incoming=next(ws)
   const output=cli('task','post','--chat','room','--content','回報',...(wait?['--wait']:[]))
   const postCmd=await incoming
   const watch=next(ws)
   reply(ws,postCmd,{message:{id:'task',chatId:'room',stTask:true}})
   const follow=await watch
   assert.equal(follow.action,'task.wait')
   assert.equal(follow.payload.messageId,'task')
   const doc={id,text:'測試\n\nresult',name:'../../outside.txt',...(wait?{format:'md'}:{})}
   reply(ws,follow,{reports:[doc],timedOut:false})
   const answer=await output
   const file=resolve(dir,'.openteam/Reports','report-'+id+(wait?'.md':'.txt'))
   if(wait)assert.equal(answer.data.reports[0].localPath,file)
   for(let i=0;i<50;i++){try{readFileSync(file);break}catch{await delay(30)}}
   assert.equal(readFileSync(file,'utf8'),'\ufeff'+doc.text)
   const duplicate=next(ws)
   const reread=cli('task','read','--chat','room','--message','task')
   reply(ws,await duplicate,{reports:[doc,{id:'../oops',text:'invalid'}]})
   const docs=(await reread).data.reports
   assert.equal(docs[0].localPath,file)
   assert.ok(docs[1].saveError)
 }
 console.log('PASS Markdown and legacy TXT, --wait, Unicode, idempotent reads and invalid paths')
 const waitArgs=['task','wait','--chat','room','--message','task']
 const stream=promisify(execFile)(exe,[...waitArgs,'--follow'],{env,windowsHide:true,cwd:dir,timeout:5000})
 let progress=''
 for(let i=0;i<3;i++){
   const request=await next(ws)
   assert.equal(request.action,'task.wait')
   assert.equal(request.payload.until,'first')
   assert.equal(request.payload.after,progress)
   if(!i){reply(ws,request,{timedOut:true,waitState:'timeout',reports:[]});continue}
   const id=crypto.randomUUID()
   progress=[progress,id].filter(Boolean).join(',')
   reply(ws,request,{timedOut:false,waitState:'report',cursor:progress,complete:i===2,reports:[{id,text:'file'+i}]})
 }
 const rows=(await stream).stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line))
 assert.deepEqual(rows.map(v=>v.data.reports[0].text),['file1','file2'])
 const resume=cli(...waitArgs,'--until','name:Claude','--after',progress,'--forever')
 const resumed=await next(ws)
 assert.equal(resumed.payload.after,progress)
 assert.equal(resumed.payload.until,'name:Claude')
 const renewal=next(ws)
 reply(ws,resumed,{timedOut:true,waitState:'timeout',waitRoleId:'fixed',reports:[]})
 const renewed=await renewal
 assert.equal(renewed.payload.until,'role:fixed')
 reply(ws,renewed,{waitState:'no-report',complete:true,reports:[]})
 assert.equal((await resume).data.waitState,'no-report')
 const interrupted=promisify(execFile)(exe,[...waitArgs,'--after',progress,'--forever'],{env,windowsHide:true,cwd:dir,timeout:5000}).catch(e=>JSON.parse(e.stdout))
 await next(ws)
 ws=await socket()
 assert.equal((await interrupted).resume.after,progress)
 console.log('PASS streaming, renewed long wait, exact resume, member pinning and disconnect')
 ws.close()
 const source=readFileSync(new URL('../src/background/controlClient.js',import.meta.url),'utf8')
 const log={info(){},warn(){}}
 const createClient=runInNewContext(source+'\ncreateControlClient',{
   console:log,URL,crypto,WebSocket:class extends WebSocket{
     constructor(url){super(url,{headers:{Origin:'moz-extension://12345678-1234-1234-1234-123456789abc'}})}
   },defaultControlPort:port,protocolVersion:1,
   controlActions:['chat.list'],isControlRecord:v=>v && typeof v==='object'
 })
 // Exercise the real extension wait logic and socket client against a synthetic two-member task.
 const js=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8')
 const {waitForTask,postTask}=runInNewContext(js('background/reports.js')+'\n'+js('background/controlHandlers.js')+'\n;({waitForTask,postTask})',{
   isControlRecord:v=>v&&typeof v==='object',stFileName:m=>m.roleName+'.txt',stFileIO:async m=>'report from '+m.roleName
 })
 const authors=['Claude','Gemini']
 const room={id:'room',messageIds:['task','a','b'],roleIds:authors,otWave:{messageId:'task'}}
 const taskMsg={id:'task',type:'user',stTask:true,chatId:'room',targetRoleIds:authors,deliveryStatus:{Claude:'sent',Gemini:'received'}}
 const fixture={settings:{agentControlEnabled:true},chatsById:{room},rolesById:{},messagesById:{task:taskMsg}}
 for(const [i,name] of authors.entries()){
   fixture.rolesById[name]={name,id:name,chatId:room.id}
   const id=room.messageIds[i+1]
   fixture.messagesById[id]={id,roleId:name,roleName:name,chatId:room.id,sourceMessageId:'task',type:'assistant',status:i?'received':'pending',stFile:{id:crypto.randomUUID()},content:'【TXT】'}
 }
 let posts=0
 const deps={now:Date.now,waitFor:delay,loadStore:async()=>fixture,routeRuntimeMessage:async()=>{posts++;return {ok:true,message:taskMsg}}}
 const client=createClient({
   log,getProfileId:()=>'openteam-3web-local@openteam.invalid',getExtensionVersion:()=>'test-client',
   loadStore:async()=>({settings:{agentControlEnabled:true,agentControlPort:port}}),
   executeCommand:async({id,action,payload})=>({ok:true,id,data:
     action==='task.wait'?await waitForTask(payload,deps,fixture):
     action==='task.post'?await postTask(payload,fixture,deps,id):action}),
   setTimer:setTimeout,clearTimer:clearTimeout
 })
 await client.sync()
 for(let i=0;i<40&&(await status()).extensionVersion!=='test-client';i++)await delay(50)
 assert.equal((await status()).profiles[0].profileId,'openteam-3web-local@openteam.invalid')
 assert.equal((await cli('chat','list')).data,'chat.list')
 const first=await cli('task','post','--chat','room','--content','test','--until','first')
 assert.equal(first.data.complete,false)
 assert.equal(first.data.reports[0].roleName,'Gemini')
 assert.equal(readFileSync(first.data.reports[0].localPath,'utf8'),'\ufeffreport from Gemini')
 assert.equal((await cli(...waitArgs,'--until','name:Claude','--timeout','40')).data.waitState,'timeout')
 const late=cli(...waitArgs,'--after',first.data.cursor,'--forever')
 await delay(120)
 fixture.messagesById.a.status='received'
 taskMsg.deliveryStatus.Claude='received'
 delete room.otWave
 const final=await late
 assert.equal(final.data.reports.length,1)
 assert.equal(final.data.reports[0].roleName,'Claude')
 assert.equal(final.data.complete,true)
 assert.equal(posts,1)
 delete fixture.messagesById.a.stFile
 assert.equal((await cli(...waitArgs,'--until','name:Claude','--forever')).data.waitState,'no-report')
 console.log('PASS CLI + socket + extension: one post, first file, deadline, late placeholder, silent member')
 const before=await client.reportFiles('list')
 const fileName='report-'+first.data.reports[0].id+'.txt'
 assert(before.names.includes(fileName))
 await client.reportFiles('delete',[fileName])
 const after=await client.reportFiles('list')
 assert(!after.names.includes(fileName))
 assert.equal(after.names.length,before.names.length-1)
 console.log('PASS extension to EXE report deletion, unrelated files retained')
 client.stop()
 assert.ok((await cli('daemon','stop')).ok)
 assert.equal((await exited)[0],0)
 console.log('PASS',process.argv[3]||'headless','auth, offline, WebSocket, publisher, timeout, duplicate, late reply, reconnect, read, logs, shutdown')
}finally{clearTimeout(timer);if(child.exitCode===null)child.kill()}
