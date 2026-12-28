// Serve only the storage test and its module on a random loopback port.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {test} from './indexed-scenarios.mjs'
async function paging() {
 const api=await import('/store.js')
 const s=api.createDefaultStore()
 s.currentChatId='a'
 s.chatOrder=['a']
 const chat=s.chatsById.a={id:'a',name:'fixture',roleIds:[],messageIds:[],nextMessageSeq:348,createdAt:1,updatedAt:1}
 for(let i=1;i<=347;i++){
   const id='a'+i
   chat.messageIds.push(id)
   s.messagesById[id]={id,chatId:'a',type:'user',content:'demo',seq:i,createdAt:i}
 }
 await api.saveStore(s)
 const recent=await api.loadRecentStore()
 const older=await api.readHistoryPage('a','a248','older')
 if(recent.chatsById.a.messageIds.length!==100||older.messages.length!==100||older.messages[0].id!=='a148')throw Error('history')
 await api.switchStoredChat('a',()=>{},Date.now)
 if((await api.loadStore()).chatsById.a.messageIds.length!==347)throw Error('lost records')
}
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost')
 if(url.pathname==='/store.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(readFileSync('dist/Chrome/assets/store.js','utf8'))
 if(url.pathname!=='/')return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<title>Smart Team storage test</title><main>Testing…</main><script type="module">('+test.toString()+')().then('+paging.toString()+').then(()=> "PASS • migration • rollback • encrypted restore • second connection • history paging 347",e=>String(e)+" "+e.stack).then(text=>document.querySelector("main").textContent=text)</script>')
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
setTimeout(()=>server.close(),120000)
