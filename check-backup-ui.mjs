import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
for(const target of ['Chrome','Firefox']){
 const read=file=>readFileSync('dist/'+target+'/'+file,'utf8')
 const html=read('team.html'), script=read('team.js'), css=read('team.css')
 assert.ok(css.includes('.settings-toggle + .settings-toggle'))
 assert.ok(script.includes('匯出聊天文字'))
 const controls={}
 for(const [,tag,id] of html.matchAll(/(<[^>]+id="(backup-[^"]+)"[^>]*>)/g)){
  const attrs=Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v]))
  controls[id]={hidden:tag.includes(' hidden'),getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,
    addEventListener(k,fn){this[k]=fn},focus(){},scrollIntoView(){},querySelectorAll(){return []}}
 }
 const el=name=>controls['backup-'+name]
 let used
 const service={async preview(text,key){used=[text,key];return {summary:{createdAt:1}}}}
 const start=script.indexOf('function backupRecoveryStore()')
 assert.ok(start>=0)
 vm.runInNewContext(script.slice(start,script.indexOf('\nregisterBackupDialog()',start))+'\nregisterBackupDialog()',{
   document:{getElementById:id=>controls[id]},Jn:{isPrimary:()=>true},ed:{},createBackupService:()=>service
 })
 assert.equal(el('panel-import').hidden,true)
 el('password').value='password-test'
 el('repeat').value='mismatch'
 await el('export').click()
 assert.match(el('status').textContent,/不一致/)
 el('tab-import').onclick()
 assert.equal(el('password').value,'')
 assert.ok(el('panel-export').hidden && !el('panel-import').hidden)
 el('file').files=[{name:'sample.json',text:async()=> 'file'}]
 el('file').change()
 assert.equal(el('filename').textContent,'sample.json')
 el('key').value='import-pass'
 await el('preview').click()
 assert.deepEqual(used,['file','import-pass'])
 assert.equal(el('apply').hidden,false)
 el('key').input()
 assert.equal(el('apply').hidden,true)
 await el('preview').click()
 el('file').change()
 assert.equal(el('apply').hidden,true)
 el('tab-import').onkeydown({key:'ArrowLeft',preventDefault(){}})
 assert.equal(el('key').value,'')
 assert.ok(el('panel-import').hidden && !el('panel-export').hidden)
 console.log('PASS '+target+' backup tabs, password isolation, preview reset and spacing')
}