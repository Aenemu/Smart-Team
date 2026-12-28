// Refresh the control rules once when upgrading existing conversations.
function promptSessionKey(input, frame, automatic, language) {
  const {chat, role, roles} = input
  return JSON.stringify([134, automatic, chat.id, role.id, role.name, role.systemPrompt, role.description,
    roles.map(member => [member.id, member.name, member.description]), frame?.tabId, frame?.frameId, language])
}

function buildIncrementalPrompt(input, context, last, language, task) {
  const {userMessage, role, store} = input
  const changes = context.messages
    .filter(item => item.seq > last.cursor && item.roleId !== role.id && item.id !== userMessage.id)
    .map(item => formatContextMessage(item, language)).join('\n')
  const parts = [changes.slice(-contextCharBudgetForRole(store, role))]
  if (last.message !== userMessage.id) {
    const english = language === 'en'
    const sender = userMessage.senderName || (english ? 'User' : '使用者')
    parts.push(buildReferenceBlock(input.reference ?? userMessage.references?.[0], language),
      sender + (english ? ': ' : '：') + userMessage.content)
  }
  return [...parts,task].filter(Boolean).join('\n')
}

function stPrompt(input, attempt, full, context, frame, external = false) {
  const {userMessage, role, chat, store} = input
  const language = normalizeLanguage(store.settings.language)
  if (userMessage.orchestrationRunId || userMessage.orchestrationKind) {
    delete role.stSession
    delete role.stPending
    return otAllowSilence(full, attempt, language)
  }

  const wave = stActive(chat, userMessage.id)
  const followUp = chat.otWave?.messageId === userMessage.id && chat.otWave.second
  const returned = wave?.groups[wave.index].deferred
  const task = wave ? stTask(wave, role, language) : followUp ? '<ST_SUPPLEMENT>' : ''
  const key = promptSessionKey(input, frame, !!wave, language)
  const last = role.stSession
  const first = external || !last || last.key !== key || last.conversation !== role.geminiConversationId ||
    role.status === 'error' || (last.message === userMessage.id && !followUp && !returned)
  const body = first ? joinSections([stRules(!!wave, language === 'en', !external), full, task]) :
    buildIncrementalPrompt(input, context, last, language, task)
  const resume = returned ? (language === 'en' ? 'Your deferred turn. Reply or stay silent.' :
    '現在輪到你延後的發言，請回覆或閉言。') : ''
  const hints = collectPromptHints(input, first)
  const wake = stWake(input, wave, followUp, returned, language === 'en')
  if (typeof logTeamEvent === 'function') logTeamEvent(role, wake.code)
  const prompt = [wake.text, hints.text, body, resume].filter(Boolean).join('\n')
  if (external) {
    role.stPending = {external:true,attempt,receipt:hints.receipt}
    return prompt
  }
  // Persist only the revision and cursors. The note text stays in the private vault.
  role.stPending = {key, attempt, cursor:context.latestSeq, message:userMessage.id, receipt:hints.receipt}
  return prompt + '\n#ST' + otQuietToken(attempt).slice(7)
}

function stConfirm(role, attempt) {
  if (!attempt || role.stPending?.attempt !== attempt) return
  const {receipt, publicReplyId, ...session} = role.stPending
  if (receipt) acknowledgePromptHints(role, receipt)
  if (!session.external) {
    role.stSession = {...session, conversation:role.geminiConversationId}
    if (Number.isSafeInteger(session.cursor)) role.contextCursor = Math.max(role.contextCursor || 0,session.cursor)
  }
  delete role.stPending
}
