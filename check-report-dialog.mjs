import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
for(const browser of ['Firefox','Chrome']){
 const js=fs.readFileSync('dist/'+browser+'/team.js','utf8')
 const src=js.slice(js.indexOf('function stReportDialog(chat)'),js.indexOf('// src/teamPage/index.js',js.indexOf('function stReportDialog(chat)')))
 const make=(tag,cls,label)=>({tag,cls,label,children:[],append(...args){this.children.push(...args)},replaceChildren(){this.children=[]},setAttribute(){},showModal(){}})
 const body=make(),calls=[]
 const show=vm.runInNewContext(src+';stReportDialog',{stLabel:s=>s,stNode:make,document:{body},stButton:(label,onclick)=>({label,onclick,setAttribute(){}}),loadStore:async()=>({messagesById:['a','b','a'].map((chatId,i)=>({chatId,seq:i,stFile:{id:String(i)}}))}),stFileName:m=>m.stFile.id,ve:async(type,data)=>calls.push(data),confirm:s=>s.includes('2 份')&&s.includes('目前對話')})
 show({name:'test',id:'a'})
 await new Promise(setImmediate)
 const foot=body.children[0].children.at(-1)
 assert.equal(foot.children.length,1)
 assert.equal(foot.children[0].label,'刪除全部任務文件')
 await foot.children[0].onclick()
 assert.equal(calls[0].chatId,'a')
 assert.deepEqual(Array.from(calls[0].ids),['2','0'])
 console.log('PASS',browser,'current chat only, two files in a and one in b')
}
