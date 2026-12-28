const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const code=fs.readFileSync('dist/'+process.argv[2]+'/team.js','utf8')
const handlers={}, observers=[],queue=[]
let small=false
const box={focus(){document.activeElement=this},isConnected:true,getClientRects:()=>[1],matches:()=>true}
const frame={dataset:{},hasAttribute:()=>Object.hasOwn(frame.dataset,'stTab'),getAttribute:()=>null,removeAttribute(){this.tabIndex=0}}
const host={contains:t=>t===frame,querySelectorAll:()=>[frame]}
const nodes={'message-input':box,'send-message':{addEventListener(){}},app:{classList:{contains:()=>small}},'iframe-host':host}
const document={getElementById:id=>nodes[id],querySelector:()=>null,addEventListener:(k,f)=>handlers[k]=f}
vm.runInNewContext(code.slice(code.lastIndexOf('function stProtectComposer()')),{document,window:document,MutationObserver:class{constructor(fn){observers.push(fn)}observe(){}},setTimeout:fn=>queue.push(fn),clearTimeout(){}})
function drain(){while(queue.length)queue.shift()()}
drain()
assert.equal(frame.tabIndex,-1)
for(let i=0;i<4;i++){
 document.activeElement=frame
 handlers.blur()
 drain()
 assert.equal(document.activeElement,box)
}
small=true;observers[0]();document.activeElement=frame;handlers.blur();drain()
assert.equal(document.activeElement,frame)
small=false;observers[0]();drain()
assert.equal(document.activeElement,box)
let blocked=0
const key={key:'Enter',target:{closest:()=>true},preventDefault(){blocked++},stopImmediatePropagation(){}}
handlers.keydown(key)
handlers.keydown({...key,isComposing:true})
assert.equal(blocked,1)
assert(code.includes('!event.repeat && !deps.sendButtonEl.disabled) deps.composerFormEl.requestSubmit()'))
assert(code.includes('if (deps.sendButtonEl.disabled) return'))
console.log('PASS',process.argv[2],'focus, manual access, stop protection and send guards')

box.value='draft in progress'
box.selectionStart=1;box.selectionEnd=5;box.selectionDirection='backward'
box.focus=options=>{
 assert.equal(options.preventScroll,true)
 document.activeElement=box
 box.selectionStart=box.selectionEnd=box.value.length
 box.selectionDirection='none'
}
box.setSelectionRange=(start,end,direction)=>{
 box.selectionStart=start;box.selectionEnd=end;box.selectionDirection=direction
}
document.activeElement=frame;handlers.blur();drain()
assert.equal(box.value,'draft in progress')
assert.deepEqual([box.selectionStart,box.selectionEnd,box.selectionDirection],[1,5,'backward'])
const field={isConnected:true,getClientRects:()=>[1],matches:()=>true,focus(){document.activeElement=this}}
document.activeElement=frame;handlers.blur()
document.activeElement=field;handlers.focusin({target:field});drain()
assert.equal(document.activeElement,field)
document.querySelector=()=>({contains:el=>el===field,querySelector:()=>field})
document.activeElement=frame;handlers.blur();drain()
assert.equal(document.activeElement,field)
console.log('PASS restored live selection, intentional field switch and modal focus')
