// Take a baseline once, before filling the editor. A newly appended response can
// legitimately repeat an earlier answer, but a remounted old row is not new.
function captureReplyBaseline(site) {
  const elements = keepDeepestResponseContainers(site.getResponseContainers())
  const keys = new Set()
  const previous = new WeakMap()
  for (const element of elements) {
    const {key} = replySnapshot(site, element)
    previous.set(element, key)
    keys.add(key)
  }
  return {count:elements.length, keys, previous}
}

function latestReplySnapshot(site, baseline) {
  const rows = keepDeepestResponseContainers(site.getResponseContainers())
  const element = rows.at(-1)
  if (!element || element.isConnected === false) return
  const snapshot = replySnapshot(site, element)
  if (!snapshot.text.trim() && !snapshot.images.length) return
  if (baseline.previous.get(element) === snapshot.key) return
  if (rows.length <= baseline.count && baseline.keys.has(snapshot.key)) return
  return snapshot
}

function createReplyObserver(options) {
  const {siteAdapter:site, roleSession:session, log} = options
  const tracker = createReplyTracker()
  const timeout = createReplyTimeout(120000, onTimeout)
  let baseline, active, pollTimer, observer, mutationTimer
  const current = turn => !!turn && active === turn &&
    session.getActiveMessageId() === turn.messageId &&
    session.getActiveReplyAttemptId() === turn.replyAttemptId &&
    session.getAssignedRole()?.roleId === turn.roleId &&
    session.getAssignedChatId() === turn.chatId

  function stopTimers() {
    timeout.clear()
    window.clearTimeout(active?.grace)
    window.clearTimeout(pollTimer)
    window.clearTimeout(mutationTimer)
    pollTimer = mutationTimer = undefined
    observer?.disconnect()
  }
  function clearReplyPolling() {
    stopTimers()
    active = undefined
  }
  function capturePromptReplyBaseline(messageId) {
    clearReplyPolling()
    baseline = {...captureReplyBaseline(site), messageId}
  }
  function finish(turn) {
    if (!current(turn)) return
    clearReplyPolling()
    baseline = undefined
    session.clearActivePrompt(turn.messageId)
  }
  function sample(turn) {
    if (!current(turn) || turn.reporting || !baseline) return
    try {
      if (site.isGenerating()) {
        turn.candidate = undefined
        return
      }
      const snapshot = latestReplySnapshot(site, baseline)
      if (!snapshot) {
        turn.candidate = undefined
        return
      }
      const now = Date.now()
      if (snapshot.key !== turn.candidate?.key) {
        turn.candidate = {key:snapshot.key, since:now}
        return
      }
      const length = normalizedReplyText(snapshot.text).length
      const settleMs = length > 0 && length <= 50 ? 3000 : 1500
      if (now - turn.candidate.since < settleMs) return

      const reply = readReportableReply(site, snapshot, log)
      if (!current(turn) || site.isGenerating() || snapshot.element.isConnected === false) {
        turn.candidate = undefined
        return
      }
      if (!tracker.consumeIfNewForMessage(site.getConversationId(), snapshot.key, turn.replyAttemptId || turn.messageId)) return
      turn.reporting = true
      stopTimers()
      log.info('reply:accepted', {messageId:turn.messageId, roleId:turn.roleId, textLength:reply.text.length})
      void reportAcceptedReply(options, turn, reply, () => current(turn))
        .catch(error => {
          if (current(turn)) options.reportRoleError(turn.messageId, String(error), turn.chatId, turn.roleId, turn.replyAttemptId)
        }).finally(() => finish(turn))
    } catch (error) {
      turn.candidate = undefined
      log.warn('reply:read-failed', {messageId:turn.messageId, error:String(error)})
    }
  }
  function poll(turn) {
    if (!current(turn) || turn.reporting) return
    sample(turn)
    if (current(turn) && !turn.reporting) pollTimer = window.setTimeout(() => poll(turn), 1000)
  }
  function onTimeout(messageId, reason) {
    const turn = active
    if (!current(turn) || turn.messageId !== messageId || turn.reporting) return
    let generating = false
    try {
      generating = site.isGenerating()
    } catch (error) {
      log.warn('reply:status-read-failed', {messageId, error:String(error)})
    }
    if (generating) {
      turn.candidate = undefined
      options.sendRuntimeMessage({type:'TEAM_ROLE_STATUS',status:'generating',chatId:turn.chatId,roleId:turn.roleId})
        .catch(error => log.warn('reply:heartbeat-failed', {messageId, error:String(error)}))
      timeout.arm(messageId)
      return
    }
    sample(turn)
    if (!current(turn) || turn.reporting) return
    // A response arriving just before timeout still needs a full stability check.
    if (turn.candidate && !turn.grace) {
      turn.grace = window.setTimeout(() => { if (current(turn)) onTimeout(messageId, reason) }, 4000)
      return
    }
    finish(turn)
    options.sendRuntimeMessage({type:'TEAM_ROLE_STATUS', status:'error', chatId:turn.chatId, roleId:turn.roleId, error:reason})
      .catch(error => log.warn('reply:status-failed', {messageId, error:String(error)}))
    options.reportRoleError(messageId, reason, turn.chatId, turn.roleId, turn.replyAttemptId)
  }
  function startReplyReporting() {
    if (observer) return
    observer = new MutationObserver(() => {
      const turn = active
      if (!current(turn) || turn.reporting || mutationTimer !== undefined) return
      mutationTimer = window.setTimeout(() => {
        mutationTimer = undefined
        sample(turn)
      }, 300)
    })
    if (active && !active.reporting) observe()
  }
  function observe() {
    observer?.observe(document.body, {
      childList:true, subtree:true, characterData:true, attributes:true,
      attributeFilter:['src','data-turn-status','data-final-response','aria-busy']
    })
  }
  function startReplyPolling(messageId, replyAttemptId) {
    const role = session.getAssignedRole()
    if (!role || session.getActiveMessageId() !== messageId ||
        session.getActiveReplyAttemptId() !== replyAttemptId || baseline?.messageId !== messageId) return
    if (current(active)) return
    clearReplyPolling()
    const turn = {messageId, replyAttemptId, roleId:role.roleId, chatId:session.getAssignedChatId()}
    active = turn
    timeout.arm(messageId)
    observe()
    pollTimer = window.setTimeout(() => poll(turn), 1000)
  }
  return {
    capturePromptReplyBaseline, clearReplyPolling, startReplyPolling, startReplyReporting,
    clearPromptReplyBaseline() { baseline = undefined },
    seedStoredRoleReplies(replies) { tracker.seedGlobal(replies ?? []) },
    resetForAssignedRole() {
      clearReplyPolling()
      baseline = undefined
      tracker.seed(site.getConversationId(), site.getAllAssistantReplies())
    }
  }
}
