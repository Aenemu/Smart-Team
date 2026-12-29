// Refresh the control rules once when upgrading existing conversations.
function promptSessionKey(input, frame, automatic, language) {
  const {chat, role, roles} = input
  return JSON.stringify([155, automatic, chat.id, role.id, role.name, role.systemPrompt, role.description,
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
  const followUp = chat.otWave?.messageId === userMessage.id && chat.otWave.round > 1
  const returned = wave?.groups[wave.index].deferred
  const task = wave ? stTask(wave, role, language) : ''
  const key = promptSessionKey(input, frame, !!wave, language)
  const last = role.stSession
  const first = external || !last || last.key !== key || last.conversation !== role.geminiConversationId ||
    role.status === 'error' || (last.message === userMessage.id && !followUp && !returned && !chat.otWave?.voters)
  const legend = chat.directKey ? '' : language==='en'
    ? 'In the speaking order, + means simultaneous replies without seeing one another’s answers. → means successive batches.'
    : '發言隊列中「+」代表同批發言，彼此尚未看到對方本次的回覆；「→」代表依次發言。'
  const body = first ? joinSections([legend, stRules(!!wave, language === 'en', !external), full, task]) :
    buildIncrementalPrompt(input, context, last, language, task)
  const report = userMessage.stTask ? stReportHint(userMessage,chat,language==='en',role,input.messages,first) : ''
  const hints = collectPromptHints(input, first)
  const wake = chat.directKey ? {code:'mention',text:language==='en'?'[Private chat]':'[私聊]'} : stWake(input, wave, followUp, returned, language === 'en')
  if (typeof logTeamEvent === 'function') logTeamEvent(role, chat.otWave?.activePoll?'poll':chat.otWave?.groups?.[chat.otWave.index]?.offer?'offer':wake.code)
  const missed = role.stUndelivered ? (language==='en'?'Your previous reply was not delivered.':'上次回覆未送達，其他成員沒有看到。') : ''
  const upload = role.stUploadMissed ? (language==='en'?'Private notice: your previous input was not uploaded. Do not repeat it. Follow this turn only.':'【私人通知】上次輸入未上傳，請勿補發或轉述，只處理本次指示。') : ''
  const prompt = [wake.text, missed, upload, hints.text, body, scheduleText(input,language==="en",!!report), report].filter(Boolean).join('\n')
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
  delete role.stUndelivered
  delete role.stUploadMissed
  const {receipt, publicReplyId, ...session} = role.stPending
  if (receipt) acknowledgePromptHints(role, receipt)
  if (!session.external) {
    role.stSession = {...session, conversation:role.geminiConversationId}
    if (Number.isSafeInteger(session.cursor)) role.contextCursor = Math.max(role.contextCursor || 0,session.cursor)
  }
  delete role.stPending
}
