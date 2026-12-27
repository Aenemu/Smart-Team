// Build-time integration into the original content-script closure.
const fs=require('node:fs')
const assert=require('node:assert/strict')
module.exports=function patchContent(js){
 const insert=(old,val)=>{
   const i=js.indexOf(old)
   assert(i>=0&&js.lastIndexOf(old)===i,old)
   js=js.slice(0,i)+val+js.slice(i+old.length)
 }
 const section=(a,b,val)=>{
   const i=js.indexOf(a),j=js.indexOf(b,i+1)
   assert(i>=0&&j>i,a)
   insert(js.slice(i,j),val)
 }
 insert('var Tt="__OPENTEAM_LOADED__",x=Et(),','\n'+fs.readFileSync('web-composer.js','utf8')+'\nvar Tt="__OPENTEAM_LOADED__",x=otComposer(Et()),')
 insert('async function Hr(e,t=!0)','async function Hr(e,t=!0,active)')
 insert('await x.fillAndSend(e,t)','await x.fillAndSend(e,t,active)')
 insert('clearReplyPolling:Z,','clearReplyPolling:()=>{g.clear();Z()},')
 section('x.stopGenerating().then(r=>{','function qr(e,t){',`
 // Cancel local polling even when an idle site has no remote stop button.
 const running=Boolean(n&&x.otState?.clicked)
 w.clearActivePrompt(e.messageId)
 H?.clearPromptReplyBaseline()
 H?.clearReplyPolling()
 Promise.resolve().then(()=>running?x.stopGenerating():false).catch(()=>false)
   .then(stopped=>t({ok:true,localOnly:!stopped&&(running||!n)}))
}
`)
 insert('H?.capturePromptReplyBaseline(e.messageId),w.startPrompt(e.messageId,e.replyAttemptId),K(se("sending",n,r))',`
 const current=()=>{const now=w.getActivePrompt();return now?.messageId===e.messageId&&now?.replyAttemptId===e.replyAttemptId}
 const ensure=()=>{if(!current())throw Error('取消傳送')}
 if(x.otState)x.otState.clicked=false
 H?.capturePromptReplyBaseline(e.messageId),w.startPrompt(e.messageId,e.replyAttemptId),K(se("sending",n,r))`)
 insert('Hr(e.content,e.autoSend!==!1)).then(()=>{re?.reportConversationUpdate()', 'Hr(e.content,e.autoSend!==!1,current)).then(()=>{ensure();re?.reportConversationUpdate()')
 insert('then(()=>K(se("generating",n,r))).then(()=>{H?.startReplyPolling','then(()=>{ensure();return K(se("generating",n,r))}).then(()=>{ensure();H?.startReplyPolling')
 insert('let s=o instanceof Error?o.message:String(o);y.warn("message:send-prompt:failed"', 'if(!current()){t({ok:true,cancelled:true});return}let s=o instanceof Error?o.message:String(o);y.warn("message:send-prompt:failed"')
 insert('t({ok:!1,messageId:e.messageId,error:s})','t({ok:!1,messageId:e.messageId,error:s,noRetry:true})')
 // A repeated frame handshake must not cancel an in-flight request.
 insert('assignRole(o){t=o,n=void 0','assignRole(o){if(n&&t?.roleId===o.roleId&&i(t)===i(o)){t=o;return}t=o,n=void 0')
 // Each frame reads its own DOM. Never race the other frames for the clipboard.
 section('try{let s=(await e.readResponseTextFromCopy','try{let o=e.readResponseMarkdown','')
 insert('let c=n.getActiveMessageId();if(!c)', 'let attempt=n.getActiveReplyAttemptId(),c=n.getActiveMessageId();if(!c||t.otState?.clicked===false)')
 const active='n.getActiveMessageId()===c&&n.getActiveReplyAttemptId()===attempt'
 insert('let P=n.getAssignedRole();if(P){if(!p.consume','let P=n.getAssignedRole();if(P&&'+active+'){if(!p.consume')
 insert('let m=n.getAssignedRole();if(m){if(!p.consume','let m=n.getAssignedRole();if(m&&'+active+'){if(!p.consume')
 insert('let m=n.clearActivePrompt(a);ce(),g.clear(),Z();','let m=n.getActiveReplyAttemptId();ce(),g.clear(),Z();')
 insert('e.sendRuntimeMessage({type:"TEAM_ROLE_REPLY",chatId:n.getAssignedChatId(c)', 'const payload={type:"TEAM_ROLE_REPLY",chatId:n.getAssignedChatId(c)')
 section('conversationUrl:M.conversationUrl}).then(()=>{let C=n.getActivePrompt()', 'function ge(){let a=n.getAssignedRole()', 
 'conversationUrl:M.conversationUrl};'+fs.readFileSync('report-reply.js','utf8')+'\n}')
 insert('Ut=2e3,Gt=12e4,Ft=50,Oe=5e3','Ut=1000,Gt=12e4,Ft=50,Oe=3000')
 // The same user message may receive a second, independently identified turn.
 insert('consumeIfNewForMessage(B(),l.key,a)','consumeIfNewForMessage(B(),l.key,n.getActiveReplyAttemptId()||a)')
 insert('consumeIfNewForMessage(B(),Ne(v),a)','consumeIfNewForMessage(B(),Ne(v),l||a)')
 insert('consumeIfNewForMessage(B(),Ne(m),c)','consumeIfNewForMessage(B(),Ne(m),attempt||c)')
 insert('consumeIfNewForMessage(B(),a,c)','consumeIfNewForMessage(B(),a,attempt||c)')
 // Use the final message body (not action bars, thinking or prompt text).
 insert('response:".font-claude-response"',`response:'.font-claude-response,.font-claude-response-body,[data-testid="assistant-message"]'`)
 insert('function ze(e){return $(e,{skipTags:Jt})}',fs.readFileSync('claude-body.js','utf8')+'\nfunction ze(e){return otClaudeBody(e,node=>$(node,{skipTags:Jt}))}')
 insert('readResponseMarkdown:q,findResponseContainer:rn','readResponseMarkdown:el=>otClaudeBody(el,q),findResponseContainer:rn')
 const chatBody='[data-chatgpt-assistant-response][data-final-response] [data-response-body]'
 const gemBody='section[data-test-id="model-response"][data-turn-status="settled"] [data-model-response-turn-id]'
 insert(`response:'[data-message-author-role="assistant"]'`,`response:'[data-message-author-role="assistant"],${chatBody}'`)
 insert(`userTurn:'[data-turn="user"], [data-message-author-role="user"]'`,`userTurn:'[data-turn="user"], [data-message-author-role="user"],[data-user-message-bubble]'`)
 insert('response:"model-response, .model-response-text, message-content"',`response:'model-response, .model-response-text, message-content,${gemBody}'`)
 insert('function lr(){return!!mt()}',`function lr(){
   const latest=document.querySelector('[data-testid="latest-turn-exchange"] section[data-test-id="model-response"]')
   const status=latest?.getAttribute('data-turn-status')
   return status?status!=='settled':!!mt()
 }`)
 insert('attributeFilter:["src"]','attributeFilter:["src","data-turn-status","data-final-response"]')
 insert('return kn([...u.length>0?u:[...document.querySelectorAll(R.response)],...p])',
   'return kn([...u,...document.querySelectorAll(R.response),...p]).sort((a,b)=>a===b?0:a.compareDocumentPosition(b)&4?-1:1)')
 insert('return[...document.querySelectorAll(Q.response)]','return[...document.querySelectorAll(Q.response)].filter(el=>!el.closest("user-query, user-query-content, [data-message-author-role=user], [contenteditable=true]"))')
 const reader=fs.readFileSync('pull-frame.js','utf8').replace('__CHAT_BODY__',chatBody).replace('__GEM_BODY__',gemBody)
 insert('re=Me({siteAdapter:x,','\n'+reader+'\nre=Me({siteAdapter:x,')
 return js
}
