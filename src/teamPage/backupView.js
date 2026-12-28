// One encrypted pre-restore snapshot, separate from the live attachment database.
function backupRecoveryStore() {
    function access(mode, value) {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open("smartTeam.recovery", 1)
            request.onupgradeneeded = () => request.result.createObjectStore("snapshots")
            request.onerror = () => reject(request.error)
            request.onsuccess = () => {
                const db = request.result
                try {
                    const tx = db.transaction("snapshots", mode)
                    const table = tx.objectStore("snapshots")
                    const operation = mode === "readonly" ? table.get("previous") : table.put(value,"previous")
                    tx.oncomplete = () => resolve(operation.result)
                    tx.onabort = () => reject(tx.error || Error("無法儲存還原副本。"))
                } catch (error) { reject(error) }
                finally { db.close() }
            }
        })
    }
    return {get:()=>access("readonly"), put:value=>access("readwrite",value)}
}

function registerBackupDialog() {
    const byId = id => document.getElementById("backup-"+id)
    const dialog = byId("dialog")
    const password = byId("password")
    const repeat = byId("repeat")
    const file = byId("file")
    const status = byId("status")
    const apply = byId("apply")
    const service = createBackupService({
        images:ed, recovery:backupRecoveryStore(),
        theme:{get:()=>localStorage.getItem("openteam.theme") || "auto", set:mode=>localStorage.setItem("openteam.theme",mode)}
    })
    let pending, busy = false
    function reset() {
        pending = undefined
        apply.hidden = true
        status.textContent = ""
    }
    const importKey = byId("key")
    const undo = byId("undo")
    const tabs = [byId("tab-export"),byId("tab-import")]
    function clearFields() {
        reset()
        password.value = repeat.value = importKey.value = file.value = ""
        byId("filename").textContent = "尚未選擇檔案"
        undo.open = false
    }
    function selectTab(index) {
        if (busy || tabs[index].getAttribute("aria-selected") === "true") return
        clearFields()
        tabs.forEach((tab,i)=>{
            tab.setAttribute("aria-selected",String(i===index))
            tab.tabIndex = i===index ? 0 : -1
            document.getElementById(tab.getAttribute("aria-controls")).hidden = i!==index
        })
        undo.hidden = index!==1
    }
    tabs.forEach((tab,index)=>{
        tab.onclick = ()=>selectTab(index)
        tab.onkeydown = event=>{
            if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return
            event.preventDefault()
            const next = event.key==="Home" ? 0 : event.key==="End" ? 1 : 1-index
            selectTab(next)
            tabs[next].focus()
        }
    })
    file.addEventListener("change",()=>{
        reset()
        byId("filename").textContent = file.files[0]?.name || "尚未選擇檔案"
    })
    function download(text, type) {
        const link = document.createElement('a')
        const url = URL.createObjectURL(new Blob([text], {type:"application/json"}))
        link.href = url
        link.download = "Smart-Team-" + type + "-" + new Date().toISOString().replace(/[:.]/g,"-") + ".json"
        link.click()
        setTimeout(()=>URL.revokeObjectURL(url),60000)
    }
    function bind(name, action) {
        byId(name).addEventListener("click", async () => {
            if (busy) return
            busy = true
            const controls = dialog.querySelectorAll("button,input")
            controls.forEach(control => control.disabled = true)
            try {
                if (!Jn.isPrimary()) throw Error("請在主要的 Smart Team 分頁操作。")
                await action()
            } catch (error) {
                reset()
                status.textContent = error.message || "操作失敗，請確認瀏覽器剩餘空間。"
            } finally {
                busy = false
                controls.forEach(control => control.disabled = false)
            }
        })
    }
    byId("open").onclick = () => {
        document.getElementById("settings-menu").hidden = true
        document.getElementById("settings-button").setAttribute("aria-expanded","false")
        selectTab(0)
        dialog.showModal()
        tabs[0].focus()
    }
    dialog.oncancel = event => { if (busy) event.preventDefault() }
    dialog.onclose = clearFields
    byId("close").onclick = () => dialog.close()
    for (const control of [file,password,repeat,importKey]) control.addEventListener("input",reset)
    function secret() {
        if (password.value.length < 10) throw Error("請輸入至少 10 個字元的備份密碼。")
        return password.value
    }
    bind("export",async () => {
        reset()
        const key = secret()
        if (key !== repeat.value) throw Error("兩次輸入的密碼不一致。")
        status.textContent = "正在整理並加密備份…"
        download(await service.exportFile(key),"backup")
        password.value = repeat.value = ""
        status.textContent = "已送出下載請求。請確認檔案已儲存，並另行保管密碼。"
    })
    bind("preview",async () => {
        reset()
        if (!file.files.length) throw Error("請選擇備份 JSON 檔。")
        const key = importKey.value
        if (!key) throw Error("請輸入匯出時設定的備份密碼。")
        status.textContent = "正在解密並核對資料…"
        pending = await service.preview(await file.files[0].text(),key)
        const {createdAt,chats,messages,images,notes,models} = pending.summary
        status.textContent = new Date(createdAt).toLocaleString() + "\n" +
            chats+" 個群聊 · "+messages+" 則訊息 · "+images+" 張圖片 · "+notes+" 份備忘錄 · "+models+" 個外部智能體\n"+
            "還原會取代目前資料，並關閉本機智能體控制。還原前副本會使用本次密碼加密，僅保留最近一份。"
        apply.hidden = false
        apply.scrollIntoView({block:"nearest"})
    })
    bind("apply",async () => {
        if (!pending || !window.confirm("確定以這份備份取代目前的群聊、設定、圖片及智能體備忘錄？還原後將重新載入頁面，未送出的草稿會消失。")) return
        status.textContent = "正在建立安全副本並還原，請勿關閉分頁…"
        const warnings = await pending.restore()
        reset()
        if (warnings.length) window.alert("已還原。"+warnings.join(""))
        window.location.reload()
    })
    bind("recovery",async () => {
        reset()
        const text = await service.recoveryFile()
        if (!text) throw Error("還沒有還原前副本。")
        download(text,"recovery")
        status.textContent = "請使用上次還原時的密碼，將下載的副本當作備份檔還原。"
    })
}
registerBackupDialog()
