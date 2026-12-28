// Retry delivery to the extension, never the original question to the site.
async function reportAcceptedReply(options, turn, reply, isCurrent) {
  const {siteAdapter, sendRuntimeMessage, reportRoleError, log} = options
  const {chatId, roleId, messageId, replyAttemptId} = turn
  const {conversationId, conversationUrl} = siteAdapter.getConversationSnapshot()
  const payload = {
    type:'TEAM_ROLE_REPLY', chatId, roleId, messageId, replyAttemptId,
    content:reply.text, contentFormat:reply.contentFormat, images:reply.images,
    conversationId, conversationUrl
  }
  for (let index=0; index<3 && isCurrent(); index++) {
    let timer
    try {
      const result = await Promise.race([
        sendRuntimeMessage(payload),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('群聊回傳逾時')), 8000)
        })
      ])
      if (result?.ok) return
      throw Error(result?.error || '群聊未確認接收')
    } catch (error) {
      if (!isCurrent()) return
      log.warn('reply:report-failed', {messageId, error:String(error)})
      if (index === 2) {
        reportRoleError(messageId, '已擷取回覆，但群聊未確認接收。請檢查原始視窗。', chatId, roleId, replyAttemptId)
        return
      }
    } finally {
      clearTimeout(timer)
    }
    await new Promise(resolve => setTimeout(resolve, 500 * (index+1)))
  }
}
