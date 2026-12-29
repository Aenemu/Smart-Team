const frameRegistry = createRuntimeFrameRegistry(), backgroundLog = createLogger("background"), $a = "openteam-control-keepalive", Pc = .4, fa = createPromptSender({
    log: backgroundLog
}), Dc = createSitePromptDeliveryLimiter({
    log: backgroundLog
}), Xn = createExternalModelClient(), imageAttachments = createIndexedDbImageAttachmentRepository(), hC = createImageAttachmentService({
    fetchImage (e, t) {
        return fetch(e, t);
    },
    repository: imageAttachments,
    newId: ()=>Or("attachment"),
    now: Qt
});
function sendRoleMessage(e, t, r) {
    return extensionApi.tabs.sendMessage(e, r, {
        frameId: t
    });
}
function Qt() {
    return Date.now();
}
function Or(e) {
    var r;
    const t = globalThis.crypto;
    return `${e}-${((r = t == null ? void 0 : t.randomUUID) == null ? void 0 : r.call(t)) ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
}
async function broadcastStoreUpdated(e, t) {
    await $m(e, {
        excludeTabId: t
    });
}
async function yC(e) {
    try {
        await extensionApi.runtime.sendMessage(e);
    } catch (t) {
        backgroundLog.debug("auto-orchestration-stream:runtime-failed", {
            error: t instanceof Error ? t.message : String(t)
        });
    }
}
function getChatStatusFromRoles(e, t) {
    const r = getChatRoles(e, t);
    return r.length === 0 ? "draft" : r.some((n)=>n.status === "thinking" || n.status === "loading") ? "running" : r.some((n)=>n.status === "error") ? "error" : "ready";
}
async function handleStoreGet(e, t) {
    return Jc(t, e.hostTabId), {
        ok: !0,
        store: e.pageView ? await loadRecentStore() : await loadStore(),
        bindings: frameRegistry.list(),
        controlStatus: nm.status()
    };
}
async function vC(e) {
    const { store: t } = await mutateStore((r)=>{
        if(typeof e.personalName==="string"){
            const name=e.personalName.trim();
            if(name){
                assertValidRoleName(name);
                if (/[<>＠]/.test(name) || /^(所有人|編排|编排|orchestration)$/i.test(name)) throw Error("請換一個個人名字");
                r.settings.personalName=name;
            }else delete r.settings.personalName;
        }
        const n = Uc(e.defaultChatSite);
        (n === "chatgpt" || n === "gemini" || n === "claude" || n === "deepseek" || n === "grok") && (r.settings.defaultChatSite = n), typeof e.agentControlEnabled == "boolean" && (r.settings.agentControlEnabled = e.agentControlEnabled), typeof e.agentControlPort == "number" && Number.isInteger(e.agentControlPort) && e.agentControlPort >= 1024 && e.agentControlPort <= 65535 && (r.settings.agentControlPort = e.agentControlPort);
        const o = Uc(e.language);
        (o === "en" || o === "zh-CN") && (r.settings.language = o);
    });
    return await broadcastStoreUpdated(t), Ts().catch((r)=>backgroundLog.warn("control-client:settings-sync-failed", {
            error: br(r)
        })), {
        ok: !0,
        store: t
    };
}
function Uc(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function br(e) {
    return e instanceof Error ? e.message : String(e).trim() || "Unknown Smart Team background error";
}
function or(e, t, r = {}) {
    backgroundLog.warn(e, {
        ...r,
        error: br(t)
    });
}
function Qn(e, t) {
    try {
        e(t);
    } catch (r) {
        or("message-response:failed", r);
    }
}

