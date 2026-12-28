function stProtectComposer(){
  const app=document.getElementById('app')
  const host=document.getElementById('iframe-host')
  const input=document.getElementById('message-input')
  const send=document.getElementById('send-message')
  if(!app||!host||!input||!send)return
  const locked=()=>!app.classList.contains('minimized')
  const visible=el=>el?.isConnected&&!el.disabled&&el.getClientRects().length>0
  const modal=()=>document.querySelector('dialog[open],.modal-backdrop:not([hidden])')
  let last=input, timer
  function focus(el){
    if(!visible(el)||document.activeElement===el)return
    // Preserve the live selection, never a stale copy of the draft.
    const selection=el===input && typeof input.selectionStart==="number"
      ? [input.selectionStart,input.selectionEnd,input.selectionDirection] : null
    const value=input.value
    el.focus({preventScroll:true})
    if(selection && document.activeElement===input && input.value===value &&
      (selection[0]!==input.selectionStart||selection[1]!==input.selectionEnd||selection[2]!==input.selectionDirection)){
      input.setSelectionRange(...selection)
    }
  }
  function restore(){
    if(!locked()||!host.contains(document.activeElement))return
    const box=modal()
    if(box){
      focus(box.contains(last)&&visible(last)?last:box.querySelector('input:not([type=hidden]):not(:disabled),textarea:not(:disabled),button:not(:disabled)'))
    }else focus(visible(last)&&last.matches('input,textarea,select,[contenteditable="true"]')?last:input)
  }
  // Let the site's synchronous selection and insertion complete first.
  function check(){
    clearTimeout(timer)
    timer=setTimeout(restore,0)
  }
  window.addEventListener('blur',check)
  window.addEventListener('focus',check)
  document.addEventListener('focusin',ev=>{
    if(host.contains(ev.target))check()
    else if(locked())last=ev.target
  },true)
  function sync(){
    const lock=locked()
    for(const frame of host.querySelectorAll('iframe')){
      if(lock&&!frame.hasAttribute('data-st-tab')){
        frame.dataset.stTab=frame.getAttribute('tabindex')??''
        frame.tabIndex=-1
      }else if(!lock&&frame.hasAttribute('data-st-tab')){
        if(frame.dataset.stTab)frame.setAttribute('tabindex',frame.dataset.stTab)
        else frame.removeAttribute('tabindex')
        delete frame.dataset.stTab
      }
    }
    if(lock)check()
  }
  let minimized=!locked()
  new MutationObserver(()=>{
    if(minimized===!locked())return
    minimized=!locked()
    sync()
    if(!minimized&&!modal()){last=input;focus(input)}
  }).observe(app,{attributes:true,attributeFilter:['class']})
  new MutationObserver(sync).observe(host,{childList:true,subtree:true})
  sync()
  send.addEventListener('click',()=>{if(locked()&&!modal())focus(input)})
  document.addEventListener('keydown',ev=>{
    if(!locked()||ev.key!=='Enter'||ev.isComposing||ev.keyCode===229)return
    if(ev.target.closest?.('[data-st-stop]')){
      ev.preventDefault()
      ev.stopImmediatePropagation()
      focus(input)
    }
  },true)
}
stProtectComposer()
