function otComposer(adapter) {
  const sites={
    chatgpt:['ChatGPT','#prompt-textarea','[data-testid="composer-text-input"]','form[data-type="unified-composer"]','[data-testid="composer"]','[id="composer-background"]','chat-input'],
    claude:['Claude','[data-testid="chat-input"]','[data-testid="chat-input-container"]','[data-testid="composer"]','[data-testid="chat-input-textarea"]','.is-editor-empty.ProseMirror'],
    gemini:['Gemini','rich-textarea','quill-editor','.ql-editor','.text-input-field','input-area-v2','input-area','[data-test-id="input-area"]','[data-testid="chat-input"]'],
    deepseek:['DeepSeek','textarea[name="search"]','textarea[placeholder*="DeepSeek"]','textarea[placeholder*="发送消息"]','textarea[placeholder*="傳送訊息"]'],
    grok:['Grok','.query-bar','[data-testid="chat-input"]','[data-testid="query-bar"]','[data-testid="message-input"]','[data-testid="chat-composer"]']
  }
  if(!sites[adapter.id])return adapter
  const [name,...anchors]=sites[adapter.id]
  const editors='textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"],input[type="text"]'
  const excluded='[hidden],[inert],[aria-hidden="true"],[role="search"],[role="searchbox"],[contenteditable="false"][role="textbox"],nav,aside,[data-message-author-role],[data-testid="user-message"],model-response,pre,code,.monaco-editor,.cm-editor'
  const get=(node,key)=>node.getAttribute(key)||''
  const describe=node=>['id','class','aria-label','title','placeholder','data-testid','data-test-id','data-placeholder','name','mattooltip'].map(k=>adapter.id==='deepseek'&&k==='name'&&node.matches('textarea[name="search"]')?'':get(node,k)).join(' ')
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const visible=node=>{
    if(!node?.isConnected||node.disabled||node.readOnly||get(node,'aria-disabled')==='true'||node.closest(excluded))return false
    const style=getComputedStyle(node),box=node.getBoundingClientRect()
    return style.visibility!=='hidden'&&style.display!=='none'&&style.opacity!=='0'&&box.width>1&&box.height>1
  }
  const native=node=>node.matches('textarea,input')
  const hint=/prompt|message|ask me|ask (chatgpt|grok|claude|gemini)|chat[-_ ]?input|composer|回覆|回复|對話|对话|訊息|消息|輸入|输入|提問|提问|想什麼|メッセージ|質問/i
  const skip=/search|find in|rename|e-?mail|password|feedback|搜尋|搜索|查找|密碼|密钥|名稱|重新命名|検索/i
  let shadows=[],lastScan=-Infinity
  function roots(){
    if(Date.now()-lastScan>=1200){
      lastScan=Date.now()
      shadows=[]
      const queue=[document]
      // Only look inside open shadow roots. Each frame is responsible for its own DOM.
      for(let i=0;i<queue.length&&i<32;i++){
        for(const el of queue[i].querySelectorAll('*')){
          if(el.shadowRoot&&queue.length<32){
            queue.push(el.shadowRoot)
            shadows.push(el.shadowRoot)
          }
        }
      }
    }
    return shadows.filter(root=>root.host.isConnected)
  }
  function rank(el){
    if(!visible(el)||!native(el)&&!el.isContentEditable&&!el.hasAttribute('contenteditable'))return 0
    const info=describe(el)
    if(skip.test(info)||el.matches('input:not([type="text"])')||get(el,'role')==='combobox')return 0
    const host=el.getRootNode().host
    const scope=el.closest(anchors.join(','))||host?.closest(anchors.join(','))
    if(scope&&skip.test(describe(scope)))return 0
    if(el.closest('[role="dialog"],dialog')&&!scope)return 0
    if(scope&&el===scope&&el.querySelector('textarea,[contenteditable="true"],[contenteditable="plaintext-only"]'))return 0
    if(el.id==='prompt-textarea'&&adapter.id==='chatgpt')return 110
    if(scope)return 90+(hint.test(info)?3:0)
    if(hint.test(info))return 72
    if(el.matches('.ProseMirror,.tiptap,.ql-editor'))return 48
    if(el.closest('main,[role="main"]')&&el.closest('form')&&el.matches('textarea,[contenteditable][role="textbox"]'))return 40
    return 0
  }
  function editor(){
    const found=[]
    for(const root of [document,...roots()]){
      for(const el of root.querySelectorAll(editors)){
        const score=rank(el)
        if(score)found.push({el,score})
      }
    }
    found.sort((a,b)=>b.score-a.score)
    if(found.length>1&&found[0].score===found[1].score)return null
    return found[0]?.el
  }
  const clean=s=>(s||'').replace(/\r\n?/g,'\n').replace(/[\u00a0\u202f]/g,' ').replace(/[\u200b\ufeff]/g,'').trim()
  function text(el){
    if(native(el))return clean(el.value)
    const rows=Array.from(el.children)
    if(rows.length&&rows.every(r=>r.matches('p,div'))&&[...el.childNodes].every(n=>n.nodeType!==3||!n.textContent.trim())){
      return clean(rows.map(r=>r.innerText||r.textContent||'').join('\n'))
    }
    return clean(el.innerText||el.textContent)
  }
  function same(el,value){
    const actual=text(el)
    if(actual===clean(value))return true
    if(native(el))return false
    // Quill and ProseMirror may merge blank paragraphs and visual line breaks.
    return actual.replace(/\s+/gu,' ')===clean(value).replace(/\s+/gu,' ')
  }
  function select(el){
    el.focus({preventScroll:true})
    const sel=el.getRootNode().getSelection?.()||document.getSelection()
    if(!sel)return false
    const range=document.createRange()
    range.selectNodeContents(el)
    sel.removeAllRanges()
    sel.addRange(range)
    return el.contains(sel.anchorNode)&&el.contains(sel.focusNode)
  }
  function putNative(el,value){
    el.focus({preventScroll:true})
    const proto=el.matches('textarea')?HTMLTextAreaElement.prototype:HTMLInputElement.prototype
    const desc=Object.getOwnPropertyDescriptor(proto,'value')
    if(desc?.set)desc.set.call(el,value)
    else el.value=value
    el.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:value}))
    el.dispatchEvent(new Event('change',{bubbles:true}))
  }
  function paste(el,value){
    if(!select(el))return
    const data=new DataTransfer()
    data.setData('text/plain',value)
    const ev=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true,composed:true})
    if(ev.clipboardData?.getData('text/plain')===value)el.dispatchEvent(ev)
  }
  function insert(el,value){
    if(!select(el))return
    // execCommand routes through Firefox's native editing implementation when supported.
    if((el.getRootNode().activeElement||document.activeElement)===el)document.execCommand?.('insertText',false,value)
  }
  function blocks(el,value,old,live){
    const init={bubbles:true,composed:true,data:value,inputType:'insertText'}
    if(!el.dispatchEvent(new InputEvent('beforeinput',{...init,cancelable:true}))||!live()||text(el)!==old)return
    const parts=value.replace(/\r\n?/g,'\n').split('\n').map(line=>{
      const p=document.createElement('p')
      if(line)p.textContent=line
      else p.append(document.createElement('br'))
      return p
    })
    el.replaceChildren(...parts)
    el.dispatchEvent(new InputEvent('input',init))
  }
  const controls='button,[role="button"],input[type="submit"]'
  const stopRE=/\bstop(?:ping)?\b|停止|中止|中断|中斷|生成を停止|中断する|キャンセル生成/i
  const sendRE=/\bsend\b|\bsubmit\b|composer-submit|chat-submit|傳送|發送|送出|发送|提交|送信/i
  const unsafe=/voice|audio|microphone|dictat|feedback|share|invite|report|upload|attachment|image|search|sign.?in|log.?in|copy|語音|录音|錄音|分享|回饋|反馈|上傳|上传|搜尋|搜索|登入|登录|画像/i
  function label(btn){
    return [describe(btn),btn.textContent?.slice(0,90),btn.querySelector('mat-icon')?.textContent].join(' ')
  }
  function buttonsFor(el){
    const nodes=[],seen=new Set()
    const scope=el?.closest('form,'+anchors.join(','))||el?.getRootNode().host
    const add=(root,local)=>{
      if(!root)return
      for(const btn of root.querySelectorAll(controls)){
        if(seen.has(btn)||!visible(btn)||getComputedStyle(btn).pointerEvents==='none')continue
        seen.add(btn)
        nodes.push({btn,local})
      }
    }
    if(scope)add(scope,true)
    if(el){
      let parent=el.parentElement
      for(let i=0;parent&&i<4&&parent!==document.body;i++,parent=parent.parentElement){
        if(parent.matches('main,section[role="main"],[role="main"]'))break
        add(parent,true)
      }
    }
    for(const root of [document,...roots()])add(root,false)
    return nodes
  }
  function button(el,stopping){
    const eligible=[]
    for(const {btn,local} of buttonsFor(el)){
      const desc=label(btn)
      if(unsafe.test(desc)||btn.closest('[role="dialog"],dialog,[role="menu"]'))continue
      if(stopping){
        if(stopRE.test(desc)&&(local||/generat|response|reply|stop-button|生成|回覆|回复|回答|回應/i.test(desc)))eligible.push({btn,local})
      } else {
        if(stopRE.test(desc))continue
        const form=el.closest('form')
        const submit=local&&form&&btn.closest('form')===form&&get(btn,'type')==='submit'
        const testId=get(btn,'data-testid')||get(btn,'data-test-id')||btn.id
        if(!local&&!btn.matches('.send-button')&&!/^(?:send-button|chat-submit|composer-submit-button|send-message-button)$/i.test(testId)&&!/send message|傳送訊息|送出訊息|发送消息|送信する/i.test(desc))continue
        if(sendRE.test(desc)||submit&&!get(btn,'aria-label')&&!btn.textContent?.trim())eligible.push({btn,local})
      }
    }
    const nearby=eligible.filter(item=>item.local)
    const pool=nearby.length?nearby:eligible
    if(!stopping&&!pool.length&&el?.matches('textarea')&&adapter.findSendButton){
      const candidate=adapter.findSendButton(el)
      if(candidate&&visible(candidate)&&!unsafe.test(label(candidate))&&!stopRE.test(label(candidate)))return candidate
    }
    return pool.length===1?pool[0].btn:null
  }
  const check=live=>{if(!live())throw Error('已取消這次傳送。')}
  const error=reason=>Error(name+'：'+reason)
  const state={clicked:false}
  async function send(value,auto=true,live=()=>true){
    check(live)
    state.clicked=false;state.confirmed=false
    if(!clean(value))throw error('訊息是空的。')
    const end=Date.now()+18000
    let el
    while(!(el=editor())&&Date.now()<end){check(live);await wait(220)}
    check(live)
    if(!el)throw error('找不到可用的對話輸入框。請點 ↗ 查看原始視窗，確認已登入且沒有彈窗，再重新連線。')
    const old=text(el)
    // Only an automatic group send may replace an existing draft.
    if(old&&!same(el,value)&&(!auto||!we()||!w.getAssignedRole()))throw error('已保留原有草稿，請到群聊內傳送。')
    // Retry only the fill. Once the button is clicked there is no path back here.
    const guarded=auto && we() && !!w.getAssignedRole()
    const changed=()=>error('輸入內容已變更，未傳送。')
    const waitForEditor=async ms=>{
      let edited=false
      const onEdit=event=>{if(event.isTrusted)edited=true}
      document.addEventListener?.('beforeinput',onEdit,true)
      try{await wait(ms)}finally{document.removeEventListener?.('beforeinput',onEdit,true)}
      check(live)
      if(edited)throw changed()
    }
    let stable=false
    for(let index=0;index<3;index++){
      if(index){
        await waitForEditor(index===1?350:800)
        check(live)
        el=editor()
        if(!el)continue
      }
      const before=text(el)
      if(!same(el,value)){
        if(before && before!==old && !clean(value).startsWith(before))throw changed()
        const method=native(el)?putNative:[paste,insert,blocks][index]
        try{method(el,value,before,live)}catch{}
      }
      await waitForEditor(180)
      if(!visible(el))el=editor()
      if(el && same(el,value)){
        await waitForEditor(180)
        if(visible(el)&&same(el,value)){stable=true;break}
      }
      if(el && visible(el)){
        const actual=text(el)
        if(actual && actual!==old && !clean(value).startsWith(actual))throw changed()
        if(!guarded && actual!==old)break
      }else if(!guarded)break
    }
    if(!stable)throw error('網頁沒有完整保留輸入文字，未傳送。請點 ↗ 檢查草稿。')
    if(!auto)return
    const due=Date.now()+7500
    let btn
    do{
      check(live)
      if(!visible(el)||!same(el,value))throw error('輸入內容已變更，未傳送。')
      btn=button(el,false)
      if(btn)break
      await waitForEditor(190)
    }while(Date.now()<due)
    if(!btn)throw error('找不到可用的傳送按鈕，已保留草稿。請點 ↗ 檢查頁面。')
    check(live)
    if(typeof otFrameReader!=='undefined')otFrameReader.start(value)
    state.clicked=true
    btn.click()
    const after=Date.now()+6000
    do{
      await wait(160)
      check(live)
      if(!el.isConnected||!text(el)||button(el,true)){state.confirmed=true;return}
    }while(Date.now()<after)
    throw error('已點擊傳送，未能確認送出。請先到 ↗ 核對是否已有訊息，避免重複傳送。')
  }
  adapter.fillAndSend=send
  const nativeStop=adapter.id==='deepseek'?adapter.stopGenerating:null
  adapter.stopGenerating=async()=>{
    const stop=button(editor(),true)
    if(!stop)return nativeStop?nativeStop():false
    stop.click()
    return true
  }
  if(adapter.id==='grok'){
    adapter.isGenerating=()=>!!button(editor(),true)||!![...document.querySelectorAll('[data-testid="assistant-message"][aria-busy="true"],[data-testid="generating"],[data-testid="thinking"]')].find(visible)
  }
  adapter.otState=state
  return adapter
}
