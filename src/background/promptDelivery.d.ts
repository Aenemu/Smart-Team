import type { SendPromptMessage } from '../group/runtimeProtocol'
import type { ChatSite } from '../group/types'

export interface PromptDelivery {
  roleId: string
  chatSite?: ChatSite
  tabId: number
  frameId: number
  message: SendPromptMessage
}

export type PromptSender = (delivery: PromptDelivery, isTest?: boolean) => Promise<void>

