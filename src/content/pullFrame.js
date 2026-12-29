function otReader(site,session){
  const selectors={
    chatgpt:['[data-user-message-bubble],[data-message-author-role="user"],[data-turn="user"],.user-message-bubble-color','[data-chatgpt-assistant-response][data-final-response] [data-response-body],[data-message-author-role="assistant"],[data-turn="assistant"] .markdown,[data-testid^="conversation-turn-"] .markdown,article .markdown.prose'],
    gemini:['[data-testid="user-prompt-content"],user-query,user-query-content,.user-query-container,.query-text','section[data-test-id="model-response"][data-turn-status="settled"] [data-model-response-turn-id],model-response message-content,.model-response-text,model-response .markdown,model-response,.response-container-content message-content'],
    claude:['[data-testid="user-message"],.font-user-message','[data-testid="assistant-message"],.font-claude-response,.font-claude-response-body'],
    deepseek:['[data-message-author-role="user"],[data-virtual-list-item-key] .ds-message--user','[data-virtual-list-item-key] .ds-message .ds-markdown:not(.ds-think-content .ds-markdown)'],
    grok:['[data-testid="user-message"],[data-message-author-role="user"]','[data-testid="assistant-message"],[data-message-author-role="assistant"]']
  }
  let sent,stable
  const nodes=q=>Array.from(document.querySelectorAll(q)).filter(el=>!el.closest('textarea,[contenteditable=true],[contenteditable="plaintext-only"],nav,aside,[hidden],dialog,[role=dialog]'))
  const raw=el=>(el?.textContent||'').trim()
  const compact=value=>value.replace(/[\s\u200b-\u200f\ufeff]/gu,'')
  const token=value=>compact(value).match(/(?:OTQUIET|#ST)[A-Z0-9]{14}/gi)?.at(-1)?.toUpperCase().replace(/^#ST/,"OTQUIET")
  const read=el=>{
    const copy=el.cloneNode(true)
    copy.querySelectorAll('button,svg,style,script,[aria-hidden=true],[role=button],.sr-only,model-thoughts,[data-testid="thinking"]').forEach(n=>n.remove())
    copy.querySelectorAll('br,p,li,div,h1,h2,h3,pre,tr').forEach(n=>n.append('\n'))
    return raw(copy).replace(/\n{3,}/g,'\n\n')
  }
  function snapshot(){
    const [user,answer]=selectors[site.id]
    const outer=list=>list.reduce((out,el)=>{if(!out.at(-1)?.contains(el))out.push(el);return out},[])
    const users=outer(nodes(user))
    const last=users.at(-1)
    const replies=outer(nodes(answer).filter(el=>!el.closest(user)))
    const leaf=replies.at(-1)
    const root=leaf&&(!last||!!(last.compareDocumentPosition(leaf)&4))?leaf:null
    const body=root?((site.id==='claude'||site.id==='deepseek')?site.readResponseText(root):read(root)):''
    return {last,users:users.length,count:replies.length,root,body}
  }
  function start(value=''){
    stable=null
    sent=null
    const task=session.getActivePrompt()
    if(!task||!selectors[site.id])return
    try{
      const {users,last,body,count}=snapshot()
      sent={...task,users,user:raw(last),body,count,marker:token(value),prefix:compact(value).slice(0,36)}
    }catch{}
  }
  function query(req){
    const {messageId,replyAttemptId,roleId,chatId,marker}=req
    const role=session.getAssignedRole()
    const task=session.getActivePrompt()
    const wait=stage=>{stable=null;return {stage}}
    if(!role||role.roleId!==roleId||session.getAssignedChatId()!==chatId)return wait('binding')
    if(task&&(task.messageId!==messageId||task.replyAttemptId!==replyAttemptId))return wait('changed')
    const {last,body,users,root,count}=snapshot()
    const live=sent&&sent.messageId===messageId&&sent.replyAttemptId===replyAttemptId&&sent.marker===marker
    const prompt=raw(last)
    const visibleToken=token(prompt)
    if(visibleToken!==marker){
      if(!live)return wait('baseline')
      const sameOld=users===sent.users&&prompt===sent.user
      if(visibleToken&&!sameOld)return wait('different')
      const partial=last&&!sameOld&&sent.prefix&&compact(prompt).includes(sent.prefix)
      if(!partial){
        if(last&&!sameOld)return wait('different')
        // Missing question node: only accept one new assistant response after a confirmed send.
        if(!task||!site.otState?.confirmed)return wait('confirm')
        if(!root)return wait('missing')
        if(count!==sent.count+1)return wait('count')
        if(!body||body===sent.body)return wait('unchanged')
      }
    }
    if(!body||body.includes('閉言時只輸出')||body.includes('output only '+marker))return wait('answer')
    if(site.readResponseImages?.(root)?.length)return wait('images')
    if(nodes('button[data-testid="stop-button"],button[data-testid="stop-response"],button[aria-label*="停止"],button[aria-label*="Stop"],[aria-busy="true"].result-streaming').some(el=>!el.disabled&&el.getClientRects().length))return wait('writing')
    if(site.isGenerating()&&!root.closest('article,section,model-response')?.querySelector('button[data-testid="copy-turn-action-button"],button[data-test-id="copy-button"]'))return wait('writing')
    const now=Date.now()
    if(!stable||stable.id!==replyAttemptId||stable.body!==body)stable={id:replyAttemptId,body,since:now}
    if(now-stable.since<3500)return {stage:'stable'}
    return {stage:'done',messageId,replyAttemptId,roleId,chatId,content:body,...site.getConversationSnapshot()}
  }
  return {start,query}
}
const otFrameReader=otReader(x,w)
chrome.runtime.onMessage.addListener((req,sender,reply)=>{
  if(req?.type==='OT_TURN_COMMITTED'&&sender.id===chrome.runtime.id){
    const current=w.getActivePrompt()
    if(current&&current.messageId===req.messageId&&current.replyAttemptId===req.replyAttemptId){
      w.clearActivePrompt(req.messageId)
      H?.clearPromptReplyBaseline()
      H?.clearReplyPolling()
    }
    reply({ok:true})
    return false
  }
  if(req?.type!=='OT_READ_TURN'||sender.id!==chrome.runtime.id)return false
  try{reply(otFrameReader.query(req))}catch{reply({stage:'read'})}
  return false
})
