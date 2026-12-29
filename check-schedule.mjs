import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const code = fs.readFileSync('dist/'+process.argv[2]+'/background.js','utf8')
const start = code.indexOf('// src/background/privateNotes.js')
const end = code.indexOf('// src/background/index.js',start)
assert(start>=0 && end>start)
const math = Object.create(Math)
const api = vm.runInNewContext(code.slice(start,end)+';({finishPoll,scheduleControl,startReplySchedule,replyGroupFinished,stFinish,applyReplyRequests,startNextReplyRound,stReply})',{Math:math})
{
 const wave={base:[{number:1,ids:['A','B','C']},{number:2,ids:['D','E','F','G','H']},{number:3,ids:['I','J']}],
   groups:[{poll:true,ids:Array.from('ABCDEFGHIJ')}],votes:{},index:0,activePoll:true}
 const tags=['DEFER:2','FIRST:1','DEFER:1','WAIT','FIRST:2','FIRST:1','FIRST','DEFER','DEFER:2','FIRST:2']
 for(let i=9;i>=0;i--){
   const id=wave.groups[0].ids[i]
   assert.equal(api.scheduleControl(wave,{id},'<ST_'+tags[i]+'>'),true)
 }
 api.finishPoll(wave)
 assert.equal(wave.groups.map(g=>g.ids.join('')).join('|'),'EJ|B|FG|D|C|H|A|I')
 assert.equal(wave.deferred.join(''),'CHAI')
 const equal={base:[{number:0,ids:['A','B','C']}],groups:[{ids:['A','B','C'],poll:true}],index:0,votes:{}}
 for(const [id,tag] of [['A','<ST_FIRST:3>'],['B','<ST_FIRST:Claude>'],['C','<ST_DEFER:2>']])api.scheduleControl(equal,{id},tag)
 api.finishPoll(equal)
 assert.equal(equal.groups.map(g=>g.ids.join('')).join('|'),'AB|C')
 console.log('PASS five priority levels, original draw, exact ties, reversed arrivals, legacy and invalid votes')
}
const roles = ['A','B','C','D'].map(id=>({id,name:id,status:'ready',chatId:'room'}))
const message = {id:'m',deliveryStatus:{A:'received',B:'sent',C:'received',D:'received'}}
const db = {messagesById:{m:message},rolesById:Object.fromEntries(roles.map(r=>[r.id,r]))}
const chat = {id:'room',randomReplies:true,supplementReplies:true,autoLimit:2,nextMessageSeq:7}
const draws=[0,.01,.5,.99]
math.random=()=>draws.shift()??0
assert.equal(api.startReplySchedule(chat,message,roles,roles).length,4)
const w=chat.otWave
assert(w.activePoll)
assert(!api.replyGroupFinished(db,chat))
message.deliveryStatus.B='received'
assert(api.replyGroupFinished(db,chat))
console.log('PASS polling waits for the last response')
for(const [i,value] of ['<ST_WAIT>','<ST_WAIT>','<ST_DEFER>','<ST_FIRST>'].entries())api.stReply(db,chat,roles[i],'m',value)
assert.equal(w.votes.D,'FIRST')
assert.equal(w.votes.C,'DEFER')
assert.equal(w.quiet.length,0)
console.log('PASS poll timing is separate from silence')
w.activePoll=false
w.groups=w.base
w.deferred=[]
assert.equal(api.stFinish(db,chat,roles[0],'m','<ST_FIRST:2>'),'<ST_QUIET>')
assert.equal(w.requests.length,0)
const order=()=>w.groups.map(g=>g.ids.join('')).join('|')
for(const r of roles.slice(0,2))api.stFinish(db,chat,r,'m','hello\n<ST_SEND:D>')
api.applyReplyRequests(w)
assert.equal(order(),'AB|D|C')
assert.equal(w.calls.length,2)
console.log('PASS tied calls promote one target')
api.stReply(db,chat,roles[0],'m','<ST_DEFER>')
api.stReply(db,chat,roles[0],'m','<ST_DEFER>')
assert.equal(order(),'AB|D|C|A')
w.index=1
api.stFinish(db,chat,roles[3],'m','hello\n<ST_SEND:A,B>')
api.applyReplyRequests(w)
assert.equal(order(),'AB|D|C|A|B')
assert.equal(w.round,1)
console.log('PASS defer once, follow-up stays in same round')
assert(api.startNextReplyRound(w,message,roles,chat))
assert.equal(w.round,2)
assert(!api.startNextReplyRound(w,message,roles,chat))
console.log('PASS equal rounds with a hard cap')
const statusStart = code.indexOf('function refreshDeliveryStatus(')
const statusEnd = code.indexOf('async function isPromptDeliveryStillActive',statusStart)
assert(statusStart>0 && statusEnd>statusStart)
const orderApi = vm.runInNewContext(code.slice(statusStart,statusEnd)+code.slice(start,end)+
  ';({cancelQueuedReplies,advanceReplySchedule})',{getChatRoles:()=>roles,Math:math})
const settings={id:'room',autoChat:false,pollOrder:false,randomReplies:true,supplementReplies:true}
draws.push(0,.25,.5,.75)
api.startReplySchedule(settings,message,roles,roles)
message.deliveryStatus={A:'sent',B:'pending',C:'error',D:'received'}
orderApi.cancelQueuedReplies(db,settings)
assert.deepEqual(message.deliveryStatus,{A:'sent',C:'error',D:'received'})
assert.equal(message.status,'sent')
assert.equal(settings.otWave,undefined)
console.log('PASS cancellation clears queued work and preserves completed delivery states')

settings.randomReplies=false
message.deliveryStatus={A:'received',B:'received',C:'error',D:'received'}
api.startReplySchedule(settings,message,roles,roles)
draws.push(.2,.8,.1,.75,.25)
const resumed=JSON.parse(JSON.stringify(settings.otWave))
assert(api.startNextReplyRound(resumed,message,roles,settings))
assert.equal(resumed.groups.map(g=>g.ids.join('')).join('|'),'ABCD')
resumed.quiet=resumed.ids.slice()
assert(!api.startNextReplyRound(resumed,message,roles,settings))
assert.equal(message.roundEnd,"quiet")
delete db.messagesById.m
orderApi.advanceReplySchedule(db,settings,{now:()=>8,getChatStatusFromRoles:()=> 'idle'})
assert.equal(settings.otWave,undefined)
assert.equal(settings.status,'idle')
console.log('PASS continued round after reload and cleanup of a removed prompt')
