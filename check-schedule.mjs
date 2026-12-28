import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const code = fs.readFileSync('dist/'+process.argv[2]+'/background.js','utf8')
const start = code.indexOf('// src/background/privateNotes.js')
const end = code.indexOf('// src/background/index.js',start)
assert(start>=0 && end>start)
const math = Object.create(Math)
const api = vm.runInNewContext(code.slice(start,end)+';({startReplySchedule,replyGroupFinished,stFinish,applyReplyRequests,startNextReplyRound,stReply})',{Math:math})
const roles = ['A','B','C','D'].map(id=>({id,name:id,status:'ready',chatId:'room'}))
const message = {id:'m',deliveryStatus:{A:'received',B:'sent',C:'received',D:'received'}}
const db = {messagesById:{m:message},rolesById:Object.fromEntries(roles.map(r=>[r.id,r]))}
const chat = {id:'room',randomReplies:true,supplementReplies:true,autoLimit:2,nextMessageSeq:7}
const draws=[0,.01,.5,.99]
math.random=()=>draws.shift()
assert.equal(api.startReplySchedule(chat,message,roles,roles).map(r=>r.id).join(''),'AB')
const w=chat.otWave
const order=()=>w.groups.map(g=>g.ids.join('')).join('|')
assert.equal(order(),'AB|C|D')
assert.equal(api.replyGroupFinished(db,chat),false)
message.deliveryStatus.B='received'
assert(api.replyGroupFinished(db,chat))
console.log('PASS tied turns wait for both participants')

assert.equal(api.stFinish(db,chat,roles[0],'m','<ST_SEND:D>'),'<ST_QUIET>')
assert.equal(api.stFinish(db,chat,roles[1],'m','hello\n<ST_SEND:D>'),'hello')
api.applyReplyRequests(w)
assert.equal(order(),'AB|D|C')
assert.equal(w.calls.length,2)
assert.equal(w.next.length,0)
console.log('PASS simultaneous mentions promote one recipient without dropping other members')

assert.equal(api.stReply(db,chat,roles[0],'m','<ST_DEFER>'),'<ST_QUIET>')
api.stReply(db,chat,roles[0],'m','<ST_DEFER>')
assert.equal(order(),'AB|D|C|A')
w.index=1
api.stFinish(db,chat,roles[3],'m','<ST_SEND:A,B>')
api.applyReplyRequests(w)
assert.equal(order(),'AB|D|C|A')
assert.equal(w.next.length,1)
console.log('PASS deferral is limited to once and keeps its position after a mention')

draws.push(.49,.5,.99,0)
assert(api.startNextReplyRound(w,message,roles,chat))
assert.equal(order(),'B|A')
assert.equal(w.startSeq,7)
api.stFinish(db,chat,roles[1],'m','<ST_SEND:ALL>')
api.applyReplyRequests(w)
assert.equal(w.next.length,0)
assert.equal(api.startNextReplyRound(w,message,roles,chat),false)
console.log('PASS half-probability supplement excludes named replies and respects round limit')

const statusStart = code.indexOf('function refreshDeliveryStatus(')
const statusEnd = code.indexOf('async function isPromptDeliveryStillActive',statusStart)
assert(statusStart>0 && statusEnd>statusStart)
const orderApi = vm.runInNewContext(code.slice(statusStart,statusEnd)+code.slice(start,end)+
  ';({cancelQueuedReplies,advanceReplySchedule})',{getChatRoles:()=>roles,Math:math})
const settings={id:'room',autoChat:false,randomReplies:true,supplementReplies:true}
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
assert.equal(resumed.groups.map(g=>g.ids.join('')).join('|'),'D|A')
assert(!api.startNextReplyRound(resumed,message,roles,settings))
assert.equal(draws.length,0)
delete db.messagesById.m
orderApi.advanceReplySchedule(db,settings,{now:()=>8,getChatStatusFromRoles:()=> 'idle'})
assert.equal(settings.otWave,undefined)
assert.equal(settings.status,'idle')
console.log('PASS standalone supplement after reload and cleanup of a removed prompt')
