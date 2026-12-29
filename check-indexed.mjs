// Run with node check-indexed.mjs Chrome|Firefox on Windows. Only synthetic data, isolated profile.
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import { test } from './indexed-scenarios.mjs'
const target=process.argv[2], ff=target==='Firefox'
if(!ff && target!=='Chrome')throw Error('Choose Chrome or Firefox')
const script=readFileSync('dist/'+target+'/assets/store.js')
const profile=mkdtempSync(join(tmpdir(),'smart-team-indexed-'))
let finish
const result=new Promise(resolve=>{finish=resolve})
async function testFiles(){
 const {stFileIO,stDownloadReport}=await import('/files.js')
 const m={chatId:'room',id:'reply',roleId:'a',roleName:'測試',sourceMessageId:'task',stFile:{id:crypto.randomUUID()}}
 await stFileIO(m,'測試秘密')
 if(await stFileIO(m)!=='測試秘密'||await stFileIO({...m,chatId:'other'})!==undefined)throw Error('file scope')
 let link;HTMLAnchorElement.prototype.click=function(){link=this};await stDownloadReport(m)
 if(!link.download.endsWith('.txt')||await (await fetch(link.href)).text()!=='測試秘密')throw Error('invalid local TXT')
}
const server=createServer((req,res)=>{
 if(req.url==='/files.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(readFileSync('src/group/reportFiles.js','utf8')+'\nexport {stFileIO,stFileName,stDownloadReport}')
 if(req.url.startsWith('/store.js'))return res.writeHead(200,{'Content-Type':'text/javascript'}).end(script)
 if(req.url==='/result'){
  let text=''
  req.on('data',b=>text+=b)
  req.on('end',()=>{res.end('ok');finish(text)})
  return
 }
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<script type="module">('+test.toString()+')().then('+testFiles.toString()+').then(()=> "PASS",e=>String(e)+" "+e.stack).then(body=>fetch("/result",{method:"POST",body}))</script>')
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
console.log('PASS '+target+' native IndexedDB migration, interruption, rollback, encrypted restore, concurrent updates and deletion')
