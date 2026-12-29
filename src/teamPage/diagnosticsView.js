function registerTeamDiagnostics() {
  const dialog=document.getElementById('team-diagnostics')
  const list=document.getElementById('diagnostics-events')
  const names={chatgpt:'ChatGPT',claude:'Claude',gemini:'Gemini',grok:'Grok',external:'外部智能體',deepseek:'DeepSeek',other:'智能體'}
  const labels={draftChanged:'輸入已變更，未上傳',fillFailed:'輸入未完整保留，未送出',poll:'輪前排序',offer:'確認讓先或讓渡',accept:'已接受',decline:'未接受',roundLimit:'已達輪數上限',roundError:'結束時有成員異常',roundSilent:'整輪全員閉言',broadcast:'廣播排入',mention:'指定回覆排入',call:'接話排入',defer:'延後發言排入',supplement:'補充回合排入',sent:'已傳送',received:'已接收',error:'回傳失敗',stale:'略過過期回覆',fault:'操作故障',lookup:'備忘錄查閱',receipt:'操作回執送出',acknowledged:'回執已確認',interrupted:'等待中斷',duplicate:'略過重複任務',privateBlocked:'已攔截私人資料',quiet_main:'正常回合閉言',quiet_call:'指定接話閉言',quiet_defer:'延後發言閉言',quiet_supplement:'補充回合閉言',emptyReply:'擷取內容為空',mixedReceipt:'指令或回執混排',badSyntax:'指令語法錯誤',partialTag:'指令不完整'}
  const hint=document.getElementById('diagnostics-hint')
  const clearButton=document.getElementById('diagnostics-clear')
  const faultsButton=document.getElementById('diagnostics-faults')
  const recentButton=document.getElementById('diagnostics-recent')
  const causes={FORMAT:'格式錯誤',CONFLICT:'版本衝突',LIMIT:'容量超限',MISSING:'條目或上一版不存在',OTHER:'其他故障或回執無效',FAILED:'未能確認操作結果'}
  const actions={ADD:'追加',EDIT:'修改',DELETE:'刪除',SET:'覆寫',READ:'查閱',SEARCH:'搜尋',UNDO:'復原',CLEAR:'清空',UNKNOWN:'未識別操作'}
  let ticket=0,faults=true
  function selectView(selected){
    faults=selected
    faultsButton.setAttribute('aria-pressed',String(faults))
    recentButton.setAttribute('aria-pressed',String(!faults))
    list.classList.toggle('fault-list',faults)
    list.replaceChildren()
    list.scrollTop=0
    clearButton.textContent=faults?'清除異常紀錄':'清除近期事件'
    hint.textContent=faults?'本機保留最近 80 筆備忘錄異常，不含對話與備忘錄原文。':'顯示最近 80 筆事件，背景程序重啟後清空。'
    refresh()
  }
  faultsButton.onclick=()=>selectView(true)
  recentButton.onclick=()=>selectView(false)
  async function refresh(clear=false) {
    const current=++ticket
    try {
      const response=await jt('ST_DIAGNOSTICS',{clear:clear&&!faults,clearFaults:clear&&faults})
      if(current!==ticket || !dialog.open)return
      if(!response?.ok)throw Error()
      list.replaceChildren()
      if(faults)hint.textContent=response.unavailable?'本機儲存暫時不可用，紀錄可能不完整，清除結果也無法確認。':'本機保留最近 80 筆備忘錄異常，不含對話與備忘錄原文。'
      const items=faults?response.faults:response.events
      if(!items.length)list.textContent=faults?'目前沒有備忘錄異常。':'目前沒有診斷紀錄。'
      for(const item of items){
        const row=document.createElement('li')
        const fields=faults?[new Date(item.time).toLocaleString(),names[item.provider],
          actions[item.op]+' · '+item.code+'（'+causes[item.code]+'）']:
          [new Date(item.time).toLocaleTimeString(),names[item.provider],labels[item.code]]
        for(const text of fields){
          const part=document.createElement('span')
          part.textContent=text
          row.append(part)
        }
        list.append(row)
      }
    } catch { if(current===ticket)list.textContent='無法取得診斷記錄，請重新整理。' }
  }
  document.getElementById('diagnostics-open').onclick=()=>{
    document.getElementById('settings-menu').hidden=true
    document.getElementById('settings-button').setAttribute('aria-expanded','false')
    dialog.showModal()
    selectView(true)
  }
  document.getElementById('diagnostics-refresh').onclick=()=>refresh()
  document.getElementById('diagnostics-clear').onclick=()=>refresh(true)
  document.getElementById('diagnostics-close').onclick=()=>dialog.close()
  dialog.onclose=()=>{ ticket++; list.replaceChildren() }
}
registerTeamDiagnostics()
