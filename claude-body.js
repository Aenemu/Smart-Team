// Keep the answer Markdown, never the full message card.
function otClaudeBody(el,render){
  const omit=[
    'button','[role="button"]','[role="toolbar"]','[role="status"]','[role="timer"]',
    '[hidden]','[aria-hidden="true"]','[aria-expanded]','[aria-controls]','time','details','summary',
    '[data-testid*="thinking" i]','[data-testid*="reasoning" i]','[data-testid*="thought" i]',
    '[data-testid*="timestamp" i]','[data-testid*="action-bar" i]','[data-testid*="tool-use" i]',
    '[data-test-id*="thinking" i]','[data-thinking]','[data-reasoning]',
    '[class*="thinking" i]','[class*="reasoning" i]','[data-testid*="process-summary" i]',
    '.sr-only','script','style','svg'
  ].join(',')
  if(!el||el.closest(omit)||el.closest('[data-is-streaming="true"]'))return ''
  const clean=el.cloneNode(true)
  for(const node of clean.querySelectorAll(omit))node.remove()
  for(const node of clean.querySelectorAll('.text-text-300,.text-text-400,.text-text-500,.text-tertiary,.text-secondary')){
    if(!node.closest('pre,code,blockquote')&&!node.querySelector('.standard-markdown,.progressive-markdown'))node.remove()
  }
  const markdown='.standard-markdown,.progressive-markdown,[data-testid="final-answer"],[data-testid="response-content"]'
  const choose=selector=>clean.matches(selector)?[clean]:Array.from(clean.querySelectorAll(selector))
  let parts=choose(markdown)
  if(!parts.length)parts=choose('.font-claude-response-body')
  if(!parts.length)parts=choose('p,ul,ol,blockquote,pre,table,h1,h2,h3,h4')
  const top=parts.filter((node,i)=>!parts.slice(0,i).some(parent=>parent.contains(node)))
  return top.map(node=>render(node).trim()).filter(Boolean).join('\n\n')
}
