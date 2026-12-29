const fs=require('node:fs'), assert=require('node:assert/strict'),vm=require('node:vm')
const js=fs.readFileSync('dist/'+process.argv[2]+'/team.js','utf8'),html=fs.readFileSync('dist/'+process.argv[2]+'/team.html','utf8')
const bg=fs.readFileSync('dist/'+process.argv[2]+'/background.js','utf8')
assert(!/openTeamOtherGroups|其他群聊近期節錄|Recent excerpts from other group chats/.test(bg))
const store={rolesById:{},settings:{language:'en'}}
function element(){
 const fields={}
 return {events:{},hidden:false,dataset:{},setAttribute(){},focus(){},addEventListener(t,f){this.events[t]=f},querySelector(k){return fields[k]||=(element())}}
}
const buttons=[...html.matchAll(/data-site="(\w+)" data-name="(\w+)"/g)].map(m=>({...element(),dataset:{site:m[1],name:m[2]}}))
assert.equal(buttons.length,5)
const picker=vm.runInNewContext(js.slice(js.indexOf('function createMemberPicker(deps)'),js.indexOf('// src/teamPage/orchestrationPresets.js'))+';createMemberPicker',{document:{activeElement:null}})
const modal=element(),form=element(),close=element(),chat={id:'test',roleIds:[]}
modal.hidden=true;modal.querySelectorAll=()=>buttons
const history=[]
const test=picker({getStore:()=>store,getCurrentChat:()=>chat,addPersonModalEl:modal,closeAddPersonEl:close,addRoleFormEl:form,showError(err){throw Error(err)},async runCommand(type,data){
 assert.equal(type,'GROUP_ROLE_CREATE');assert.equal(data.modelSource,'site');assert.equal(data.chatId,'test')
 history.push(data.name)
 await Promise.resolve()
 chat.roleIds.push(data.name)
 store.rolesById[data.name]={...data,name:'alias'}
}})
async function main(){
 test.registerPeopleLibraryEvents()
 test.renderAddPersonDialog()
 for(const label of ['加入智能體','選擇智能體','本群智能體','添加外部智能體','智能體名稱'])assert.ok(html.includes('>'+label+'<'),label)
 assert(!/加入模型|選擇模型|本群模型|添加大模型|模型名稱|模型名称/.test(js+html))
 assert.equal(form.querySelector('button').textContent,'Add agent')
 store.settings.language='zh'
 test.renderAddPersonDialog()
 assert.equal(form.querySelector('button').textContent,'加入智能體')
 assert.equal(modal.querySelector('h2').textContent,'選擇智能體')
 assert.equal(form.querySelector('#open-external-models').textContent,'添加外部智能體')
 console.log('PASS agent labels in markup and live picker')
 for(const b of buttons){
 form.events.submit({preventDefault(){}})
 assert.ok(!modal.hidden)
 assert.ok(!b.disabled)
 await Promise.all([b.events.click(),b.events.click()])
 assert.ok(modal.hidden && b.disabled)
 }
 assert.equal(form.querySelector('button').disabled,true)
 assert.equal(form.querySelector('button').textContent,'已加入全部智能體')
 assert.deepEqual(history,['ChatGPT','Claude','Gemini','Grok','DeepSeek'])
 chat.roleIds=[];test.renderAddPersonDialog();assert.equal(form.querySelector('button').disabled,false)
 test.openAddPersonDialog();chat.id='other';await buttons[0].events.click()
 assert.equal(history.length,buttons.length)
 console.log('PASS single click, double-click lock, no alias duplicates, chat switch')
}
main().catch(e=>{console.error(e);process.exitCode=1})
