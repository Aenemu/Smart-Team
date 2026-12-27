import type { OpenTeamStore } from '../group/types'
import type { OpenTeamControlConnectionState, OpenTeamControlConnectionStatus } from '../shared/localControlProtocol'

export function agentControlStatusState(store: OpenTeamStore, status: OpenTeamControlConnectionStatus): OpenTeamControlConnectionState {
  if (!store.settings.agentControlEnabled) return 'disabled'
  if (status.port === store.settings.agentControlPort && status.state !== 'disabled') return status.state
  return 'connecting'
}

export function agentControlStatusText(store: OpenTeamStore, status: OpenTeamControlConnectionStatus): string {
  const port = store.settings.agentControlPort
  const state = agentControlStatusState(store, status)
  if (state === 'disabled') return `連接埠 ${port}，僅允許本機連線。開啟後本機工具可建立群聊並傳送任務。`
  if (state === 'connected') return `已連線 OpenTeam CLI daemon（連接埠 ${port}）。本機工具可以建立群聊並傳送任務。`
  if (state === 'connecting') return `正在連線 OpenTeam CLI daemon（連接埠 ${port}）。`
  return `未連線 OpenTeam CLI daemon（連接埠 ${port}）。請安裝 OpenTeam CLI，或运行 openteamcli daemon start 啟動守護進程。`
}
