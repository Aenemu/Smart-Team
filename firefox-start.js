// Loaded only by the Firefox workspace, before any model frames exist.
export function createFrameRules(url, templates) {
  const page = new URL(url)
  if (page.protocol !== 'moz-extension:' || !page.hostname) throw Error('無法確認 Firefox 擴充功能網址')
  const allowed = ['chatgpt.com','claude.ai','gemini.google.com','grok.com']
  return templates.map(rule => {
    const filter = rule.condition.urlFilter
    if (!allowed.some(host => filter === '|https://' + host + '/')) throw Error('嵌入規則網站不符')
    return {...rule, condition: {urlFilter:filter, resourceTypes:['sub_frame'], initiatorDomains:[page.hostname]}}
  })
}

export async function installRules(api, templates) {
  const rules = createFrameRules(api.runtime.getURL('team.html'), templates)
  const ids = rules.map(r=>r.id)
  await api.declarativeNetRequest.updateSessionRules({removeRuleIds:ids,addRules:rules})
  const installed = await api.declarativeNetRequest.getSessionRules()
  for(const rule of rules) {
    const current=installed.find(r=>r.id===rule.id)
    if(!current || current.condition.initiatorDomains?.length!==1 ||
        current.condition.initiatorDomains[0]!==rule.condition.initiatorDomains[0] ||
        current.condition.urlFilter!==rule.condition.urlFilter) throw Error('Firefox 嵌入規則未生效')
  }
}

export async function startFirefox(api, templates) {
  const origins = api.runtime.getManifest().host_permissions
  const panel = document.getElementById('firefox-check')
  const status = panel.querySelector('p')
  const action = panel.querySelector('button')
  async function start(){
    action.disabled=true
    try {
      if (!await api.permissions.contains({origins})) {
        status.textContent='要連接 ChatGPT、Claude、Gemini 和 Grok，請先允許這四個網站的存取權。'
        action.textContent='授予四站權限'
        action.onclick=async()=>{
          try {
            if (await api.permissions.request({origins})) await start()
            else status.textContent='尚未授權。可以在 Firefox 附加元件的權限頁面設定。'
          } catch(e) {status.textContent=e.message}
        }
        panel.hidden=false
        return
      }
      await installRules(api,templates)
      await import('./team.js')
      panel.remove()
    } catch(error) {
      panel.hidden=false
      status.textContent='Smart Team 啟動失敗。'+error.message
      action.textContent='重新載入'
      action.onclick=()=>location.reload()
    } finally {action.disabled=false}
  }
  await start()
}
