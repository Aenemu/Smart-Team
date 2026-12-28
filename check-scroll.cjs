const fs=require('fs'),assert=require('assert/strict'),vm=require('vm')
const script=fs.readFileSync('dist/'+process.argv[2]+'/team.js','utf8')
const start=script.indexOf('// src/teamPage/messageViewport.js')
const end=script.indexOf('// src/teamPage/messagesView.js',start)
assert(start>0 && end>start)
let resized
const {createMessageViewport:create,pruneMessageCache,reuseTimeDivider}=vm.runInNewContext(script.slice(start,end)+';({createMessageViewport,pruneMessageCache,reuseTimeDivider})',{
 ResizeObserver:class{constructor(fn){resized=fn}observe(){}},document:{createElement:()=>({})}
})
assert(!script.includes('e.messagesEl.replaceChildren()'))
let pos=0,empty=0,moves=0
const rows=[],events={},writes=[]
const fix=()=>{if(!rows.length)empty++; pos=Math.min(pos,Math.max(0,el.scrollHeight-el.clientHeight))}
const el={children:rows,clientHeight:200,
 get firstElementChild(){return rows[0]||null},
 get scrollHeight(){return rows.reduce((s,r)=>s+r.h,0)},
 get scrollTop(){return pos}, set scrollTop(v){writes.push(v);pos=Math.max(0,v);fix()},
 getBoundingClientRect(){return {top:0}},
 addEventListener(k,cb){events[k]=cb},
 insertBefore(n,b){moves++;if(n.parentNode===this)rows.splice(rows.indexOf(n),1);rows.splice(b?rows.indexOf(b):rows.length,0,n);fix()},
 removeChild(n){rows.splice(rows.indexOf(n),1);fix()},
 replaceChild(n,b){rows[rows.indexOf(b)]=n;fix()}}
function row(id,h=100){return {dataset:{messageId:id},h,
 get parentNode(){return rows.includes(this)?el:null},
 get nextElementSibling(){return rows[rows.indexOf(this)+1]||null},
 getBoundingClientRect(){const top=rows.slice(0,rows.indexOf(this)).reduce((s,r)=>s+r.h,0)-pos;return {top,bottom:top+this.h}}}}
const list=create(el)
function render(chat,items){const plan=list.begin(chat,false);plan.rows=items;list.commit(plan);assert.deepEqual(rows,items)}
const items=Array.from({length:10},(_,i)=>row(String(i)))
render('a',items);assert.equal(pos,800)
render('a',[...items,row('pending')]);assert.equal(pos,900)
render('a',[...items,row('answer',300)]);assert.equal(pos,1100)
events.load({target:{tagName:'IMG'}});assert.equal(pos,1100)
pos=320;events.scroll({})
render('a',[row('0',140),...items.slice(1),row('answer',340)]);assert.equal(pos,360)
events.load({target:{tagName:'IMG'}});assert.equal(pos,360)
render('b',items.slice(0,6));assert.equal(pos,400)
assert.equal(empty,0);assert(!writes.includes(0))
console.log('PASS live message rows, bottom follow, reading anchor, chat change and no transient clearing')

pos=215;events.scroll({})
rows[0].h+=65
events.load({target:{tagName:'IMG'}})
assert.equal(pos,280)
rows[5].h+=50
events.load({target:{tagName:'IMG'}})
assert.equal(pos,280)
const nextRow=rows[3],before=nextRow.getBoundingClientRect().top
render('b',rows.filter(item=>item!==items[2]))
assert.equal(nextRow.getBoundingClientRect().top,before)
pos=el.scrollHeight-el.clientHeight
events.scroll({})
el.clientHeight=120
resized()
assert.equal(pos,el.scrollHeight-120)
console.log('PASS late images above and below, removed anchor fallback and bottom on resize')

const viewEnd=script.indexOf('// src/teamPage/memberPicker.js',end)
assert(viewEnd>end)
const uiDoc={
 addEventListener(){},
 createElement(){return Object.assign(row(''),{append(){}})},
 createTextNode(text){return {text}}
}
const viewFactory=vm.runInNewContext(script.slice(start,viewEnd)+';createMessagesView',{
 document:uiDoc,window:{addEventListener(){}},defaultMessageHighlightColor:'yellow',Ne:class{},
 buildChatRenderItems:messages=>[{type:'time',id:'divider',label:'12:00'},...messages.map(message=>({type:'message',message}))],
 getVisibleThinkingRoles:()=>[],getStoppedReplyRoles:()=>[]
})
const state={messageNodeCache:new Map(),thinkingTimeoutTimers:[]}
const history=Array.from({length:550},(_,i)=>({id:'msg'+i,type:'system',content:'msg'+i}))
const room={id:'long'}
const view=viewFactory({messagesEl:el,state,getStore:()=>({}),getCurrentChat:()=>room,
 getCurrentMessages:()=>history,getCurrentRoles:()=>[]})
view.renderMessages()
const previous=rows.slice()
history.push({id:'next',type:'system',content:'next'})
view.renderMessages()
assert.equal(rows.length,552)
assert(previous.every((node,i)=>node===rows[i]))
history[230].content='changed'
view.renderMessages()
assert.notEqual(rows[231],previous[231])
assert.equal(rows[232],previous[232])
const beforeDelete=moves
history.shift()
view.renderMessages()
assert.equal(moves,beforeDelete)
assert(!state.messageNodeCache.has('msg0'))
room.id='other'
history.splice(1)
view.renderMessages()
assert.equal(state.messageNodeCache.size,1)
assert.notEqual(rows[1],previous[2])
console.log('PASS 550 mounted messages and divider reused, selective update, deletion and chat switch')
