// Run with node check-indexed.mjs Chrome|Firefox on Windows. Only synthetic data, isolated profile.
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
async function test(){
 const app={url:'test/team.html'}
 const api=await import('/diag.js?a')
 await Promise.all(Array.from({length:82},()=>api.recordNoteFault({chatSite:'gemini',name:'private-data'},'READ','FORMAT')))
 const restarted=await import('/diag.js?b')
 const check=(ok,label)=>{if(!ok)throw Error(label)}
 const read=async(req={})=>restarted.readTeamEvents(req,app)
 const result=await read()
 check(result.events.length===0&&!result.unavailable&&result.faults.length===80,'persistent bounded list')
 check(!JSON.stringify(result).includes('private-data'),'private text')
 document.body.innerHTML=await (await fetch('/dialog')).text()
 window.jt=(_,req)=>read(req)
 await import('/view.js')
 const click=id=>document.getElementById('diagnostics-'+id).click()
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))} throw Error('view: '+document.body.innerText.slice(0,100))}
 click('open')
 await until(()=>document.querySelectorAll('#diagnostics-events li').length===80)
 check(document.body.innerText.includes('Gemini')&&document.body.innerText.includes('FORMAT（格式錯誤）'),'fault row')
 click('recent')
 await until(()=>document.body.innerText.includes('目前沒有診斷紀錄'))
 click('faults')
 await until(()=>document.body.innerText.includes('FORMAT'))
 click('clear')
 await until(()=>document.body.innerText.includes('目前沒有備忘錄異常'))
 check(!(await api.readTeamEvents({},app)).faults.length,'clear')
}
const target=process.argv[2], ff=target==='Firefox'
if(!ff && target!=='Chrome')throw Error('Choose Chrome or Firefox')
const dialog=readFileSync('dist/'+target+'/team.html','utf8').match(/<dialog id="team-diagnostics"[\s\S]*?<\/dialog>/)[0]
const moduleCode=readFileSync('src/background/diagnostics.js','utf8')+'\nconst extensionApi={runtime:{getURL:()=> "test/team.html"}}; export {readTeamEvents,recordNoteFault}'
const view=readFileSync('src/teamPage/diagnosticsView.js','utf8')
const profile=mkdtempSync(join(tmpdir(),'smart-team-indexed-'))
let finish
const result=new Promise(resolve=>{finish=resolve})
const server=createServer((req,res)=>{
 if(req.url.startsWith('/diag.js'))return res.writeHead(200,{'Content-Type':'text/javascript'}).end(moduleCode)
 if(req.url==='/view.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(view)
 if(req.url==='/dialog')return res.end('<button id="settings-button"></button><div id="settings-menu"></div>'+dialog)
 if(req.url==='/result'){
  let text=''
  req.on('data',b=>text+=b)
  req.on('end',()=>{res.end('ok');finish(text)})
  return
 }
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<script type="module">('+test.toString()+')().then(()=> "PASS",e=>String(e)+" "+e.stack).then(body=>fetch("/result",{method:"POST",body}))</script>')
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/'
const child=spawn(join(process.env.ProgramFiles,ff?'Mozilla Firefox/firefox.exe':'Google/Chrome/Application/chrome.exe'),
 ff?['-headless','-no-remote','-profile',profile,url]:['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+profile,url],{windowsHide:true,stdio:['ignore','ignore','inherit']})
child.on('error',e=>finish(String(e)))
child.on('exit',code=>finish('early exit '+code))
const timer=setTimeout(()=>finish('timeout'),45000)
const message=await result
clearTimeout(timer)
server.close()
server.closeAllConnections()
if(child.pid && child.exitCode===null)await new Promise(r=>{child.once('exit',r);child.kill()})
try{rmSync(profile,{recursive:true,maxRetries:5,retryDelay:250})}catch{console.warn('Temporary test profile retained',profile)}
if(message!=='PASS')throw Error(message)
console.log('PASS '+target+' diagnostics restart, capacity, view and clear')
