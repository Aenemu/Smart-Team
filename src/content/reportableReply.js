function replySnapshot(site, element) {
  const text = site.readResponseText(element)
  const images = site.readResponseImages?.(element) ?? []
  const key = text.trim() + "\0" + images.map(image => image.sourceUrl).sort().join("\0")
  return {element, text, images, key}
}

function readReportableReply(site, snapshot, log) {
  const {element, text, images} = snapshot
  const reply = {text}
  if (images.length) reply.images = images
  if (!text.trim()) return reply
  try {
    const markdown = site.readResponseMarkdown?.(element)?.trim()
    if (markdown) return {...reply, text:markdown, contentFormat:"markdown"}
  } catch (error) {
    log.warn("reply-markdown:failed", {error:String(error)})
  }
  return reply
}

async function readReplyForResync(site, currentContent, log) {
  const candidate = findResyncReplyCandidate(site, currentContent)
  if (!candidate) throw new Error("當前頁面沒有可同步的回覆內容")
  return readReportableReply(site, replySnapshot(site, candidate.element), log)
}

function normalizedReplyText(text) {
  return (text ?? "").replace(/\s+/g, "")
}

function findResyncReplyCandidate(site, currentContent, log) {
  const candidates = keepDeepestResponseContainers(site.getResponseContainers()).map(element => ({
    element, text:normalizedReplyText(site.readResponseText(element)),
    hasImages:!!site.readResponseImages?.(element)?.length
  })).filter(item => item.text || item.hasImages).reverse()
  if (!candidates.length) return
  const current = normalizedReplyText(currentContent)
  const latest = candidates[0]
  if (!current) return latest
  const longer = candidates.find(item => item.text.length > current.length && item.text.includes(current))
  if (longer) return longer
  const exact = candidates.find(item => item.text === current)
  if (exact) return exact
  if (latest.text.length > current.length) return latest
  return candidates.find(item => item.text && current.includes(item.text)) ?? latest
}
