import type { ChatSite, MessageReference, OpenTeamStore } from '../group/types'
declare function createDefaultStore(): OpenTeamStore
declare const OPENTEAM_CONTROL_DEFAULT_PORT: number
import type { OpenTeamControlConnectionStatus } from '../shared/localControlProtocol'

export type CachedMessageNode = { signature: string; node: HTMLElement; streamingSignature?: string }

export interface RoleReadyWaiter {
  chatId: string
  roleIds: Set<string>
  resolve: () => void
  reject: (error: Error) => void
  timeoutId: number
  pollTimeoutId?: number
}

export interface TeamPageState {
  store: OpenTeamStore
  controlStatus: OpenTeamControlConnectionStatus
  selectedChatId?: string
  selectedRoleId?: string
  selectedReference?: MessageReference
  hostTabId?: number
  mentionIndex: number
  peopleDrawerOpen: boolean
  chatMenuChatId?: string
  roleSiteMenuRoleId?: string
  roleActionMenuRoleId?: string
  addPersonSiteMenuId?: string
  pendingSwitchAnimationFrame?: number
  thinkingTimeoutTimers: number[]
  loggedThinkingTimeoutRoleIds: Set<string>
  messageNodeCache: Map<string, CachedMessageNode>
  preserveNextMessageScroll: boolean
  reconnectingRoleKeys: Set<string>
  roleReadyWaiters: Set<RoleReadyWaiter>
}

export function createTeamPageState(): TeamPageState {
  return {
    store: createDefaultStore(),
    controlStatus: { state: 'disabled', port: OPENTEAM_CONTROL_DEFAULT_PORT },
    mentionIndex: 0,
    peopleDrawerOpen: false,
    thinkingTimeoutTimers: [],
    loggedThinkingTimeoutRoleIds: new Set<string>(),
    messageNodeCache: new Map<string, CachedMessageNode>(),
    preserveNextMessageScroll: false,
    reconnectingRoleKeys: new Set<string>(),
    roleReadyWaiters: new Set<RoleReadyWaiter>(),
  }
}

export function pickSelectedChatId(state: TeamPageState): string | undefined {
  const store = state.store
  if (store.currentChatId && store.chatsById[store.currentChatId]) return store.currentChatId
  if (state.selectedChatId && store.chatsById[state.selectedChatId]) return state.selectedChatId
  return [...store.chatOrder]
    .sort((left, right) => (store.chatsById[right]?.updatedAt ?? 0) - (store.chatsById[left]?.updatedAt ?? 0))
    .find(chatId => Boolean(store.chatsById[chatId]))
}
