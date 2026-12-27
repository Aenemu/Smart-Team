const variant=process.argv.at(-1)

import assert from 'node:assert/strict'
globalThis.fetch=()=>{throw Error('Offline test')}
globalThis.WebSocket=class { constructor(){throw Error('Offline test')} }
const expect=v=>({toHaveLength:n=>assert.equal(v.length,n)})
const vi={resetModules(){},stubGlobal(k,v){globalThis[k]=v},fn(f=()=>{}){let g=(...a)=>{g.mock.calls.push(a);return f(...a)};g.mock={calls:[]};g.mockResolvedValue=x=>{f=async()=>x;return g};return g}}
async function setupBackground(initialStore: OpenTeamStore) {
  vi.resetModules()
  const { STORE_KEY, loadStore } = {STORE_KEY:'openteam.groupStore',loadStore:()=>stored}
  const stored: Record<string, unknown> = { [STORE_KEY]: structuredClone(initialStore) }
  const listeners: Array<(message: RuntimeMessage, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean> = []
  const tabsSendMessage = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal(variant==='Firefox'?'browser':'chrome', {
    runtime: {
      onInstalled: { addListener: vi.fn() },
      onMessage: { addListener: vi.fn(listener => listeners.push(listener)) },
      sendMessage: vi.fn().mockResolvedValue({ ok: true }),
      getURL: vi.fn((path: string) => `${variant==='Firefox'?'moz-extension':'chrome-extension'}://test/${path}`),
    },
    storage: {
      local: {
        get: vi.fn(async (key?: string | string[] | null) => {
          if (key === null || typeof key === 'undefined') return structuredClone(stored)
          if (Array.isArray(key)) return Object.fromEntries(key.map(item => [item, structuredClone(stored[item])]))
          return { [key]: structuredClone(stored[key]) }
        }),
        set: vi.fn(async (items: Record<string, unknown>) => Object.assign(stored, structuredClone(items))),
        remove: vi.fn(async (keys: string | string[]) => {
          for (const key of Array.isArray(keys) ? keys : [keys]) delete stored[key]
        }),
      },
    },
    tabs: { sendMessage: tabsSendMessage, create: vi.fn().mockResolvedValue({}), onRemoved: { addListener: vi.fn() } },
    action: { onClicked: { addListener: vi.fn() } },
  })
  await import('./dist/'+variant+'/background.js')
  expect(listeners).toHaveLength(1)
  return {
    tabsSendMessage,
    getStore: loadStore,
    invoke: (message: RuntimeMessage, sender = { tab: { id: 900 } as chrome.tabs.Tab, frameId: 0, url: 'https://gemini.google.com/app/test' }) => new Promise(resolve => listeners[0](message, sender, resolve)),
  }
}

type PromptCall = [number, { type?: string; roleId: string; messageId: string; content: string }, { frameId: number }]

function promptCalls(mock: ReturnType<typeof vi.fn>): PromptCall[] {
  return mock.mock.calls.filter(call => call[1]?.type === 'TEAM_SEND_PROMPT') as PromptCall[]
}

function firstPromptMessageId(mock: ReturnType<typeof vi.fn>): string {
  return promptCalls(mock)[0][1].messageId
}

function lastPromptMessageId(mock: ReturnType<typeof vi.fn>): string {
  const calls = promptCalls(mock)
  return calls[calls.length - 1][1].messageId
}

async function waitForPromptCallCount(mock: ReturnType<typeof vi.fn>, count: number): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (promptCalls(mock).length === count) return
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  expect(promptCalls(mock)).toHaveLength(count)
}

async function waitForCondition(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (condition()) return
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  expect(condition()).toBe(true)
}

function latestUserMessage(store: OpenTeamStore, chatId: string) {
  const chat = store.chatsById[chatId]
  const messages = chat.messageIds.map(messageId => store.messagesById[messageId])
  const message = [...messages].reverse().find(item => item?.type === 'user')
  if (!message) throw new Error('Expected a user message')
  return message
}

function makeStore(roleIds: string[]): OpenTeamStore {
  return {
    version: 5,
    chatOrder: ['chat-1'],
    chatsById: { 'chat-1': makeChat('chat-1', roleIds) },
    rolesById: Object.fromEntries(roleIds.map(roleId => [roleId, makeRole('chat-1', roleId)])),
    messagesById: {},
    roleTemplateOrder: [],
    roleTemplatesById: {},
    orchestrationFlowsById: {},
    orchestrationFlowOrderByChatId: { 'chat-1': ['flow-1'] },
    orchestrationRunsById: {},
    activeOrchestrationRunIdByChatId: {},
    settings: { defaultMode: 'independent', maxContextChars: 6000, defaultChatSite: 'gemini', externalModelOrder: [], externalModelsById: {}, agentControlEnabled: false, agentControlPort: 19305, language: 'en' },
  }
}

function makeChat(id: string, roleIds: string[]): GroupChat {
  return { id, name: id, mode: 'independent', roleIds, messageIds: [], nextMessageSeq: 1, status: 'ready', createdAt: 1, updatedAt: 1 }
}

function makeRole(chatId: string, id: string): GroupRole {
  return { id, chatId, name: id, status: 'ready', contextCursor: 0, createdAt: 1, updatedAt: 1 }
}

function makeFlow(chatId: string, stages: OrchestrationFlow['stages'], maxRounds = 1): OrchestrationFlow {
  return { id: 'flow-1', chatId, name: 'Flow', stages, maxRounds, createdAt: 1, updatedAt: 1 }
}

const names=['ChatGPT','Claude','Gemini','Grok']
const urls=['https://chatgpt.com/c/test','https://claude.ai/chat/test','https://gemini.google.com/app/test','https://grok.com/c/test']
const order=(process.argv[2]||'0101').split('').map(Number)
const store=makeStore(names)
const silent=process.argv.includes('--quiet')
const review=process.argv.includes('--review')
store.chatsById['chat-1'].mode='collaborative'
names.forEach(n=>store.rolesById[n].chatSite=n.toLowerCase())
store.orchestrationFlowsById['flow-1']=makeFlow('chat-1',order.map((j,i)=>({id:'step-'+i,kind:'roles',name:'Step '+i,roleIds:[names[j]],description:'Compare notes.'})))
if(review){
 const flow=store.orchestrationFlowsById['flow-1']
 flow.stages[1]={id:'step-1',name:'Review',kind:'review',roleIds:[],review:{reviewerRoleIds:[names[1]],instructions:'Check the answer',maxAttempts:1,onMaxAttempts:'stop'}}
}
const h=await setupBackground(store)
for(const [i,roleId] of names.entries())await h.invoke({type:'TEAM_FRAME_ROLE_READY',chatId:'chat-1',roleId},{tab:{id:101+i},frameId:i+1,url:urls[i]})
const started=await h.invoke({type:'GROUP_ORCHESTRATION_RUN',chatId:'chat-1',flowId:'flow-1',task:'Offline conversation'})
assert.equal(started.ok,true,started.error)
for(const [i,j] of order.entries()){
  const calls=promptCalls(h.tabsSendMessage)
  assert.equal(calls.length,i+1)
  const msg=calls[i][1]
  assert.equal(msg.roleId,names[j])
  if(i>0&&!silent)assert.ok(msg.content.includes('CheckReply'+(i-1)),msg.content)
  const tokens=msg.content.match(/OTQUIET[A-Z0-9]+/g)
  assert.equal(tokens?.length,1)
  const quiet=silent||(review&&i===1)
  const res=await h.invoke({type:'TEAM_ROLE_REPLY',chatId:'chat-1',roleId:names[j],messageId:msg.messageId,replyAttemptId:msg.replyAttemptId,content:quiet?tokens[0]:'CheckReply'+i},{tab:{id:101+j},frameId:j+1,url:urls[j]})
  assert.equal(res.ok,true,res.error)
  if(quiet)assert.equal(res.message,undefined)
  if(quiet&&review)break
}
assert.equal(promptCalls(h.tabsSendMessage).length,review?2:order.length)
const state=JSON.stringify(h.getStore())
assert.ok(!state.includes('OTQUIET'))
const result=(await h.invoke({type:'GROUP_STORE_GET'})).store
const run=Object.values(result.orchestrationRunsById)[0]
assert.equal(run.status,review?'stopped':'completed')
if(silent)assert.ok(!Object.values(result.messagesById).some(m=>m.type==='assistant'))
console.log('PASS',review?'silent reviewer stops without decision':silent?'silent tasks progress with no assistant messages':order.map(x=>names[x]).join(' -> ')+' previous reply received and flow ended')
