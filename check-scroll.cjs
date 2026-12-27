const fs=require('fs'),assert=require('assert/strict'),vm=require('vm')
const script=fs.readFileSync('dist/'+process.argv[2]+'/team.js','utf8')
const block=script.slice(script.indexOf('function stMessageList('),script.indexOf('const scrollList = stMessageList('))
const create=vm.runInNewContext('('+block+')',{Yc:48})
assert(!script.includes('e.messagesEl.replaceChildren()'))
let pos=0,empty=0
const rows=[],events={},writes=[]
const fix=()=>{if(!rows.length)empty++; pos=Math.min(pos,Math.max(0,el.scrollHeight-200))}
const el={children:rows,clientHeight:200,
 get firstElementChild(){return rows[0]||null},
 get scrollHeight(){return rows.reduce((s,r)=>s+r.h,0)},
 get scrollTop(){return pos}, set scrollTop(v){writes.push(v);pos=Math.max(0,v);fix()},
 getBoundingClientRect(){return {top:0}},
 addEventListener(k,cb){events[k]=cb},
 insertBefore(n,b){if(n.parentNode===this)rows.splice(rows.indexOf(n),1);rows.splice(b?rows.indexOf(b):rows.length,0,n);fix()},
 removeChild(n){rows.splice(rows.indexOf(n),1);fix()},
 replaceChild(n,b){rows[rows.indexOf(b)]=n;fix()}}
function row(id,h=100){return {dataset:{messageId:id},h,
 get parentNode(){return rows.includes(this)?el:null},
 get nextElementSibling(){return rows[rows.indexOf(this)+1]||null},
 getBoundingClientRect(){const top=rows.slice(0,rows.indexOf(this)).reduce((s,r)=>s+r.h,0)-pos;return {top,bottom:top+h}}}}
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
