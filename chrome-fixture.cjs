// Run after build.cjs. Uses only local HTML. No AI site is contacted.
const fs=require('node:fs'),http=require('node:http')
process.chdir(__dirname)
const source=fs.readFileSync('dist/Chrome/content.js','utf8')
function demo(site,quiet){
 const gem=site==='Gemini'
 const adapter=gem?'pt()':'Qe()'
 const app=source.replace('x=otComposer(Et())','x=otComposer('+adapter+')')
 if(app===source)throw Error('unknown site switch')
 const text=quiet?'OTQUIET123456789ABCDE':'測試成功'
 const markup=gem?
 '<div data-testid="latest-turn-exchange"><section data-test-id="user-query"><div data-testid="user-prompt-bubble"><div data-testid="user-prompt-content"><p id="question"></p></div><button>展開</button></div></section><section data-test-id="model-response" data-turn-status="streaming"><div data-model-response-turn-id="r_test"><div data-inline-copy-host><p><span id="body">生成中</span></p></div></div><div data-testid="chat-response-action-bar" role="toolbar"><button>content_copy</button></div></section></div>':
 '<div data-user-message-bubble="true"><div id="question"></div></div><div data-chatgpt-assistant-response><div data-response-body="test"><div data-markdown-text-style="assistant-message"><div data-dil-response><p data-d-component="text"><span data-d-stream-run id="body">生成中</span></p></div></div></div><button>複製</button></div>'
 return `<!DOCTYPE html><meta charset="UTF-8"><style>body{font:15px system-ui}output{display:block;font-weight:bold;color:#066}</style>
 <b>${site} ／ ${quiet?'閉言':'正常回覆'}</b>
 <output id="push">等待回傳</output><output id="pull">等待查詢</output>
 <main><article></article><form onsubmit="return false"><rich-textarea><textarea aria-label="message" id="prompt-textarea"></textarea></rich-textarea><button id="send" type="button" data-testid="send-button" aria-label="Send message">送出</button></form></main>
 <script>
 const expected=${JSON.stringify(text)}, token='OTQUIET123456789ABCDE',events=[]
 const req={chatId:'group',roleId:'agent',messageId:'first',replyAttemptId:'attempt-123456789abcde',marker:token}
 const field=document.querySelector('textarea')
 const emit=(type,callback)=>events.forEach(fn=>fn({...req,type,content:'本機測試 '+token},{id:'local'},callback))
 let ready=false,done=false
 const check=(id,actual)=>{
   document.getElementById(id).textContent=id+' '+(actual===expected?'PASS':'FAIL')+' '+actual
 }
 const runtime={id:'local',onMessage:{addListener(fn){events.push(fn)}},sendMessage(msg,respond){
   if(msg.type==='TEAM_FRAME_ROLE_READY'){
     respond({ok:true,role:{name:'tester',id:req.roleId,chatId:req.chatId}})
     if(!ready)setTimeout(()=>emit('TEAM_SEND_PROMPT',ack=>{if(!ack.ok)check('push',ack.error)}),80)
     ready=true
     return
   }
   if(msg.type==='TEAM_ROLE_REPLY')check('push',msg.content)
   if(msg.type==='TEAM_ROLE_ERROR')check('push',msg.reason)
   respond({ok:true})
 }}
 document.querySelector('#send').onclick=()=>{
   document.querySelector('article').innerHTML=${JSON.stringify(markup)}
   document.querySelector('#question').textContent=field.value
   field.value=''
   setTimeout(()=>{
     document.querySelector('#body').textContent=expected
     document.querySelector('[data-test-id=model-response]')?.setAttribute('data-turn-status','settled')
     document.querySelector('[data-chatgpt-assistant-response]')?.setAttribute('data-final-response','')
     done=true
   },4200)
   const interval=setInterval(()=>emit('OT_READ_TURN',result=>{
     if(result.stage==='done'){check('pull',result.content);clearInterval(interval)}
     else document.querySelector('#pull').textContent='pull '+result.stage
   }),450)
 }
 window.addEventListener('error',e=>check('push',e.message))
 window.addEventListener('unhandledrejection',e=>check('push',String(e.reason)))
 ;(function(chrome){${app}
 })({runtime})
 window.postMessage({type:'OPENTEAM_ASSIGN_FRAME_ROLE',chatId:req.chatId,roleId:req.roleId,hostTabId:1},location.origin==='null'?'*':location.origin)
 </script>`
}
const routes=['/ChatGPT','/Gemini','/ChatGPT-quiet','/Gemini-quiet']
const page='<meta charset=utf-8><title>OpenTeam · Chrome 本機測試</title><h2>OpenTeam · Chrome 本機測試</h2>'
if(process.argv.includes('--static')){
 const frames=routes.map(url=>{
   const markup=demo(url.slice(1).split('-')[0],url.endsWith('quiet')).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
   return '<iframe width="47%" height="300" sandbox="allow-scripts" srcdoc="'+markup+'"></iframe>'
 })
 const path=require('node:path').resolve('../OpenTeam-local-test.html')
 fs.writeFileSync(path,'<!doctype html>'+page+frames.join(''))
 console.log(path)
 process.exit(0)
}
const server=http.createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:18172'){res.writeHead(403);res.end();return}
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'none'; frame-src 'self'; frame-ancestors 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'")
 if(req.url==='/')res.end('<!DOCTYPE html><meta charset=utf-8><title>OpenTeam · Chrome 本機測試</title><h2>OpenTeam · Chrome 本機測試</h2>'+routes.map(url=>'<iframe width="47%" height="300" src="'+url+'"></iframe>').join(''))
 else if(routes.includes(req.url))res.end(demo(req.url.slice(1).split('-')[0],req.url.endsWith('quiet')))
 else {res.writeHead(404);res.end()}
})
server.listen(18172,'127.0.0.1',()=>console.log('http://127.0.0.1:18172/'))
setTimeout(()=>server.close(),300000)
