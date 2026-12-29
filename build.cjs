const fs = require('node:fs')
const { stripTypeScriptTypes } = require('node:module')
const { join, dirname } = require('node:path')
process.chdir(__dirname)
const read = file => fs.readFileSync(file,'utf8')
const entries = require('./entries.json')

// Classic content scripts need a single file. Isolate the private names of each
// TypeScript module and connect only its listed imports and public functions.
function compile(list) {
  const modules = new Map()
  return list.map(entry => {
    if (typeof entry === 'string') return '// '+entry+'\n'+read(entry)
    const {file, inputs = {}, exports: aliases = {}} = entry
    const imported = []
    const names = []
    const code = stripTypeScriptTypes(read(file), {mode:'transform'})
      .replace(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm, (_, fields, path) => {
        const key = require('node:path').posix.join(dirname(file).replaceAll('\\','/'),path+'.ts')
        const dep = modules.get(key)
        if (!dep) throw Error(file+' needs '+key+' first')
        for (const name of fields.split(',').map(x=>x.trim()).filter(Boolean)) {
          if (!dep.names.includes(name)) throw Error(key+' does not export '+name)
        }
        imported.push('const {'+fields+'} = '+dep.id)
        return ''
      })
      .replace(/^export ((?:async )?(?:function|const|class|let) (\w+))/gm, (_, decl, name) => {
        names.push(name)
        return decl
      })
    if (/^(?:import |export )/m.test(code)) throw Error('Unlinked module '+file)
    for(const name of Object.values(aliases)) if(!names.includes(name))throw Error(file+' missing '+name)
    const id = 'module_'+file.replace(/\W/g,'_')
    modules.set(file,{id,names})
    const fields=Object.entries(aliases).map(([local,name])=>name+': '+local)
    return [
      '// '+file,
      'const '+id+' = (('+Object.values(inputs)+') => {',
      ...imported,
      code,
      'return {'+names+'}',
      '})('+Object.keys(inputs)+')',
      fields.length?'const {'+fields+'} = '+id:''
    ].join('\n')
  }).join('\n;\n')
}
const bundles = Object.fromEntries(Object.entries(entries).map(([name,list]) => [name,compile(list)]))
function build(target) {
  const ff = target === 'Firefox'
  const dest = join('dist',target)
  function emit(path,data) {
    const file = join(dest,path)
    fs.mkdirSync(dirname(file),{recursive:true})
    fs.writeFileSync(file,data)
  }
  const json = (name,data)=>emit(name,JSON.stringify(data,null,2)+'\n')
  const m = JSON.parse(read('public/manifest.json'))
  const api = 'const extensionApi = globalThis.'+(ff?'browser':'chrome')+';\n'
  const rules = JSON.parse(read('public/openteam-frame-rules.json'))
  let html = read('public/team.html')
  for(const f of [...new Set(Object.values(m.icons)),'LICENSE','team.css'])
    emit(f,fs.readFileSync('public/'+f))
  let guide=read('public/使用說明.txt').replace('{{version}}',m.version).replace('{{browser}}',target)
  if(ff){
    delete m.key
    delete m.version_name
    delete m.declarative_net_request
    m.background={scripts:['background.js'],type:'module'}
    m.browser_specific_settings={gecko_android:{strict_min_version:"142.0"},gecko:{id:'openteam-3web-local@openteam.invalid',strict_min_version:'140.0',data_collection_permissions:{required:['personalCommunications','websiteContent']}}}
    const templates=rules.map(({id,priority,action,condition})=>({id,priority,action,condition:{urlFilter:condition.urlFilter}}))
    emit('firefox-start.js',read('firefox-start.js'))
    emit('launch.js',"import {startFirefox} from './firefox-start.js'\nstartFirefox(globalThis.browser,"+JSON.stringify(templates)+")\n")
    html=html.replace('<script type="module" src="team.js"></script>',read('firefox.html').trim())
    guide=guide.slice(0,guide.indexOf('如果已安裝舊版本'))+read('Firefox.txt')+'\n'+guide.slice(guide.indexOf('常用範例'))
  }else json('openteam-frame-rules.json',rules)
  json('manifest.json',m)
  emit('team.html',html)
  emit('使用說明.txt',guide)
  // X6 labels in this editor are plain text. Never interpret them as HTML.
  const graph=fs.readFileSync('vendor/graph.js','utf8')
  const sinks=/\.innerHTML=(?!=)/g
  if(graph.match(sinks)?.length!==6)throw Error('Review updated graph label rendering')
  emit('assets/graph.js',Buffer.from(graph.replace(sinks,'.textContent=')))
  emit('assets/store.js',api+bundles.group)
  emit('background.js',api+bundles.background)
  emit('team.js',api+bundles.teamPage)
  emit('content.js','"use strict";(()=>{\n'+bundles.content+'\n})();\n')
  console.log(target,m.version)
}
build('Chrome')
build('Firefox')
