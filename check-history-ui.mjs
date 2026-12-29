import vm from 'node:vm'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const target=process.argv[2]
const js=fs.readFileSync('dist/'+target+'/team.js','utf8')
const start=js.indexOf('// src/teamPage/historyView.js')
const end=js.indexOf('// src/teamPage/messagesView.js',start)
assert.ok(start>=0 && end>start)
const handlers={},list={scrollTop:1600,scrollHeight:2000,clientHeight:400,addEventListener(k,fn){handlers[k]=fn}}
let fade
let room={id:'demo'}, rows, items, finish
const latest=Array.from({length:100},(_,i)=>({id:String(i+101)}))
const factory=vm.runInNewContext(js.slice(start,end)+';createHistoryView',{
 clearTimeout(){},setTimeout(fn){fade=fn},
 document:{createElement:()=>({children:[],append(node){this.children.push(node)}})},
 readHistoryPage:()=>new Promise(r=>{finish=r})
})
const view=factory({
 getCurrentChat:()=>room,getCurrentMessages:()=>latest,
 getStore:()=>({settings:{language:'en'},historyCounts:{demo:200}}),
 messagesEl:list,render,showError:assert.fail
})
function render(){
 items=view.select(room,latest)
 rows=[]
 view.controls({rows},room,latest)
}
const older={start:0,end:100,total:200,messages:latest.map((m,i)=>({id:String(i+1)}))}
render()
assert.doesNotMatch(rows[0].className,/is-visible/)
for(const top of [1599,1200,801]){
 list.scrollTop=top;handlers.scroll()
 assert.doesNotMatch(rows[0].className,/is-visible/)
}
list.scrollTop=800;handlers.scroll()
assert.match(rows[0].className,/is-visible/)
list.scrollTop=805;handlers.scroll()
assert.doesNotMatch(rows[0].className,/is-visible/)
list.clientHeight=500
list.scrollTop=501;handlers.scroll()
assert.doesNotMatch(rows[0].className,/is-visible/)
list.scrollTop=500;handlers.scroll()
assert.match(rows[0].className,/is-visible/)
fade()
list.scrollHeight=900
list.scrollTop=50;handlers.scroll()
assert.doesNotMatch(rows[0].className,/is-visible/)
list.scrollTop=0;handlers.scroll()
assert.match(rows[0].className,/is-visible/)
fade()
assert.doesNotMatch(rows[0].className,/is-visible/)
list.scrollTop=0;handlers.wheel({deltaY:-20})
assert.match(rows[0].className,/is-visible/)
rows[0].children[0].onclick()
finish(older)
await new Promise(setImmediate)
assert.equal(items[0].id,'1')
assert.equal(view.find('100').id,'100')
rows[0].children.at(-1).onclick()
assert.equal(items[0].id,'101')
rows[0].children[0].onclick()
room={id:'different'}
render()
finish(older)
await new Promise(setImmediate)
assert.equal(view.find('100'),undefined)
assert.equal(rows.length,0)
console.log('PASS '+target+' earlier page, back to latest and late result after room switch')
