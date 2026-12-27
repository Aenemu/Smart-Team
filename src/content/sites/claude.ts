import type { ChatSiteAdapter, ConversationSnapshot, SiteStatusInfo } from './types'
import { keepDeepestResponseContainers } from '../responseContainers'
import { findClickableCopyButton, readResponseTextFromCopyAction } from './clipboardCopy'
import { readEditorText, setContentEditableText } from './contentEditable'
import { extractMarkdownFromDom } from './domMarkdown'
import { buttonLabelMatches, describeElement, extractCleanTextFromDom, findClosestMatchingAncestor } from './domText'
import { isClickableButton, waitForClickableButton, waitForElement } from './waitForElement'

const CLAUDE_HOSTS = new Set(['claude.ai'])
const DEFAULT_INPUT_TIMEOUT_MS = 9000
const DEFAULT_CLIPBOARD_TIMEOUT_MS = 900
const DEFAULT_CLIPBOARD_POLL_MS = 40

const CLAUDE_SELECTORS = {
  editor: '[data-testid="chat-input"][contenteditable="true"], div[contenteditable="true"][aria-label*="Claude"]',
  sendButton:
    'button[aria-label*="Send"], button[aria-label*="发送"], button[aria-label*="Submit"], button[aria-label*="发送消息"]',
  response: '.font-claude-response,.font-claude-response-body,[data-testid="assistant-message"]',
  copyButton:
    'button[data-testid="action-bar-copy"], [role="group"][aria-label="Message actions"] button[aria-label="Copy"], button[aria-label="Copy"], button[aria-label="复制"]',
  blocker: '[role="dialog"], .cookie-banner, [aria-label*="Cookie"], [aria-label*="Consent"]',
  loginOverlay: 'div[role="dialog"] button[aria-label*="Sign in"], div[role="dialog"] button[aria-label*="登录"]',
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'BUTTON', 'TEXTAREA', 'SVG'])

interface ClaudeAdapterOptions {
  href?: string
  inputTimeoutMs?: number
  clipboardTimeoutMs?: number
  clipboardPollMs?: number
}

export function createClaudeAdapter(options: ClaudeAdapterOptions = {}): ChatSiteAdapter {
  const inputTimeoutMs = options.inputTimeoutMs ?? DEFAULT_INPUT_TIMEOUT_MS
  const clipboardTimeoutMs = options.clipboardTimeoutMs ?? DEFAULT_CLIPBOARD_TIMEOUT_MS
  const clipboardPollMs = options.clipboardPollMs ?? DEFAULT_CLIPBOARD_POLL_MS

  function currentHref(): string {
    return options.href ?? location.href
  }

  function getConversationSnapshot(): ConversationSnapshot {
    return getClaudeConversationLocation(currentHref())
  }

  function getConversationId(): string {
    return getConversationSnapshot().conversationId || '__default__'
  }

  function getResponseContainers(): Element[] {
    return [...document.querySelectorAll(CLAUDE_SELECTORS.response)]
  }

  function getAllAssistantReplies(): string[] {
    return keepDeepestResponseContainers(getResponseContainers()).map(container => extractCleanText(container)).filter(Boolean)
  }

  async function fillAndSend(content: string, autoSend = true): Promise<void> {
    const editor = await waitForElement(CLAUDE_SELECTORS.editor, inputTimeoutMs)

    setContentEditableText(editor, content)
    if (readEditorText(editor, { normalizeNbsp: true }) !== content.trim()) {
      throw new Error('Claude editor did not accept the prompt text')
    }

    if (!autoSend) return

    const sendButton = await waitForClickableButton(CLAUDE_SELECTORS.sendButton, inputTimeoutMs, 'Claude 傳送按鈕暫不可用，請稍後重試')
    sendButton.click()
  }

  return {
    id: 'claude',
    getConversationSnapshot,
    getConversationId,
    getResponseContainers,
    getAllAssistantReplies,
    readResponseText: extractCleanText,
    readResponseTextFromCopy: node => readResponseTextFromCopy(node, clipboardTimeoutMs, clipboardPollMs),
    readResponseMarkdown: node => otClaudeBody(node, extractMarkdownFromDom),
    findResponseContainer,
    isGenerating: isClaudeGenerating,
    checkStatus: checkClaudeStatus,
    stopGenerating: stopClaudeGenerating,
    fillAndSend,
    collectPromptDiagnostics,
  }
}

export function getClaudeConversationLocation(href: string): ConversationSnapshot {
  const url = parseSafeClaudeUrl(href)
  if (!url) return {}

  return {
    conversationId: extractConversationId(url),
    conversationUrl: url.href,
  }
}

function parseSafeClaudeUrl(value: string | undefined): URL | undefined {
  if (!value) return undefined

  try {
    const url = new URL(value)
    return url.protocol === 'https:' && CLAUDE_HOSTS.has(url.hostname) ? url : undefined
  } catch {
    return undefined
  }
}

function extractConversationId(url: URL): string | undefined {
  if (!url.pathname.startsWith('/chat/')) return undefined

  const conversationId = url.pathname.slice('/chat/'.length).split('/')[0]
  return conversationId ? decodeURIComponent(conversationId) : undefined
}

function collectPromptDiagnostics(): Record<string, unknown> {
  return {
    href: location.href,
    readyState: document.readyState,
    visibilityState: document.visibilityState,
    title: document.title,
    editorMatches: [...document.querySelectorAll(CLAUDE_SELECTORS.editor)].slice(0, 5).map(describeElement),
    sendButtonMatches: [...document.querySelectorAll(CLAUDE_SELECTORS.sendButton)].slice(0, 5).map(describeElement),
    visibleButtonSamples: [...document.querySelectorAll('button')].slice(0, 12).map(describeElement),
  }
}

function extractCleanText(node: Node): string {
  return otClaudeBody(node, el => extractCleanTextFromDom(el, { skipTags: SKIP_TAGS }))
}

function findResponseContainer(element: Element | null): Element | null {
  return findClosestMatchingAncestor(element, CLAUDE_SELECTORS.response)
}

async function readResponseTextFromCopy(node: Node, timeoutMs: number, pollMs: number): Promise<string | undefined> {
  return readResponseTextFromCopyAction({ node, timeoutMs, pollMs, findCopyButton })
}

function findCopyButton(response: Element): HTMLButtonElement | undefined {
  let scope: Element | null = response
  while (scope && scope !== document.body) {
    const copyButton = findClickableCopyButton(scope, CLAUDE_SELECTORS.copyButton)
    if (copyButton) return copyButton
    scope = scope.parentElement
  }

  return findClickableCopyButton(document.body, CLAUDE_SELECTORS.copyButton)
}

function isClaudeGenerating(): boolean {
  return Boolean(findClaudeStopButton())
}

async function stopClaudeGenerating(): Promise<boolean> {
  const button = findClaudeStopButton()
  if (!button) return false
  button.click()
  return true
}

function findClaudeStopButton(): HTMLButtonElement | undefined {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => buttonLabelMatches(button, /stop|stopping|停止|中止/) && isClickableButton(button))
}

function checkClaudeStatus(): SiteStatusInfo {
  const timestamp = Date.now()

  if (location.pathname.includes('/login') || location.pathname.includes('/auth')) {
    return { status: 'unauthorized', detail: 'Session expired, please login', timestamp }
  }

  const editorExists = !!document.querySelector(CLAUDE_SELECTORS.editor)
  const blockerExists = !!document.querySelector(CLAUDE_SELECTORS.blocker)

  if (!editorExists && blockerExists) {
    return { status: 'blocked', detail: 'Cookie banner or overlay blocking access', timestamp }
  }

  if (document.querySelector(CLAUDE_SELECTORS.loginOverlay)) {
    return { status: 'unauthorized', detail: 'Login required', timestamp }
  }

  if (isClaudeGenerating()) {
    return { status: 'generating', detail: 'Claude is thinking...', timestamp }
  }

  return { status: 'ready', timestamp }
}

// Keep the answer Markdown, never the full message card.
function otClaudeBody(el: Node,render: (element: Node) => string){
  const omit=[
    'button','[role="button"]','[role="toolbar"]','[role="status"]','[role="timer"]',
    '[hidden]','[aria-hidden="true"]','[aria-expanded]','[aria-controls]','time','details','summary',
    '[data-testid*="thinking" i]','[data-testid*="reasoning" i]','[data-testid*="thought" i]',
    '[data-testid*="timestamp" i]','[data-testid*="action-bar" i]','[data-testid*="tool-use" i]',
    '[data-test-id*="thinking" i]','[data-thinking]','[data-reasoning]',
    '[class*="thinking" i]','[class*="reasoning" i]','[data-testid*="process-summary" i]',
    '.sr-only','script','style','svg'
  ].join(',')
  if(!el||!(el as Element).closest|| (el as Element).closest(omit)||(el as Element).closest('[data-is-streaming="true"]'))return ''
  const clean=el.cloneNode(true) as Element
  for(const node of clean.querySelectorAll(omit))node.remove()
  for(const node of clean.querySelectorAll('.text-text-300,.text-text-400,.text-text-500,.text-tertiary,.text-secondary')){
    if(!node.closest('pre,code,blockquote')&&!node.querySelector('.standard-markdown,.progressive-markdown'))node.remove()
  }
  const markdown='.standard-markdown,.progressive-markdown,[data-testid="final-answer"],[data-testid="response-content"]'
  const choose=(selector: string)=>clean.matches(selector)?[clean]:Array.from(clean.querySelectorAll(selector))
  let parts=choose(markdown)
  if(!parts.length)parts=choose('.font-claude-response-body')
  if(!parts.length)parts=choose('p,ul,ol,blockquote,pre,table,h1,h2,h3,h4')
  const top=parts.filter((node,i)=>!parts.slice(0,i).some(parent=>parent.contains(node)))
  return top.map(node=>render(node).trim()).filter(Boolean).join('\n\n')
}
