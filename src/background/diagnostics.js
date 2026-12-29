// No free-form fields, prompts, identifiers or memo activity. Reset on worker restart.
const teamEvents=[]
const teamEventCodes = new Set(['draftChanged','fillFailed','poll','offer','accept','decline','roundLimit','roundError','roundSilent','broadcast','mention','call','defer','supplement','sent','received','error','stale','fault','lookup','receipt','acknowledged','interrupted','duplicate','privateBlocked','quiet_main','quiet_call','quiet_defer','quiet_supplement','emptyReply','mixedReceipt','badSyntax','partialTag'])
function logTeamEvent(role,code) {
  if (!teamEventCodes.has(code)) return
  const site=role?.modelSource==='external'?'external':role?.chatSite
  const provider=['chatgpt','claude','gemini','grok','external','deepseek'].includes(site)?site:'other'
  teamEvents.unshift({time:Date.now(),provider,code})
  if(teamEvents.length>80) teamEvents.pop()
  return provider
}
// This separate bounded log never receives user text, account IDs or note contents.
let temporaryFaults=[]
function faultHistory(action,entry){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('smartTeam.diagnostics',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('faults')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      try{
        const tx=db.transaction('faults',action==='list'?'readonly':'readwrite')
        const store=tx.objectStore('faults')
        let rows=[]
        tx.oncomplete=()=>resolve(rows)
        tx.onabort=()=>reject(tx.error)
        if(action==='clear')store.clear()
        else{
          const read=store.get('recent')
          read.onsuccess=()=>{
            rows=read.result||[]
            if(action==='add'){
              rows=[entry,...rows].slice(0,80)
              store.put(rows,'recent')
            }
          }
        }
      }catch(e){reject(e)}finally{db.close()}
    }
  })
}
async function recordNoteFault(role,operation,reason){
  const provider=logTeamEvent(role,'fault')
  const op=['READ','SEARCH','ADD','SET','EDIT','DELETE','UNDO','CLEAR'].includes(operation)?operation:'UNKNOWN'
  const code=['CONFLICT','LIMIT','MISSING','FORMAT','FAILED'].includes(reason)?reason:'OTHER'
  const entry={provider,time:Date.now(),op,code}
  try{await faultHistory('add',entry)}
  catch{temporaryFaults=[entry,...temporaryFaults].slice(0,80)}
}
async function readTeamEvents(req,sender) {
  if(sender.url?.split(/[?#]/)[0]!==extensionApi.runtime.getURL('team.html'))return {ok:false}
  if(req.clear===true)teamEvents.length=0
  const clear=req.clearFaults===true
  if(clear)temporaryFaults=[]
  let stored=[],unavailable=false
  try{stored=await faultHistory(clear?'clear':'list')}catch{unavailable=true}
  const faults=[...temporaryFaults,...stored].sort((a,b)=>b.time-a.time).slice(0,80)
  return {ok:true,events:teamEvents.slice(),faults,unavailable:unavailable||temporaryFaults.length>0}
}
