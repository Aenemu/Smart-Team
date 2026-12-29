const otRoute = createMessageRouter([
    {type:"ST_REPORT_FILES",handler:stManageReports},
    {type:"ST_DIAGNOSTICS",handler:readTeamEvents},
    {
        type: "OT_COLLECT",
        handler: otCollect
    },
    {
        type: "GROUP_STORE_GET",
        handler: handleStoreGet
    },
    ...createChatHandlers({
        broadcastStoreUpdated: broadcastStoreUpdated,
        getChatStatusFromRoles: getChatStatusFromRoles,
        imageAttachments: imageAttachments,
        log: backgroundLog,
        newId: Or,
        now: Qt,
        runtimeFrames: frameRegistry
    }),
    {
        type: "GROUP_SETTINGS_UPDATE",
        handler: vC
    },
    ...createExternalModelHandlers({
        broadcastStoreUpdated: broadcastStoreUpdated,
        externalModelClient: Xn,
        newId: Or,
        now: Qt
    }),
    ...createRoleHandlers({
        broadcastStoreUpdated: broadcastStoreUpdated,
        externalModelClient: Xn,
        log: backgroundLog,
        newId: Or,
        now: Qt,
        runtimeFrames: frameRegistry,
        sendPrompt: fa
    }),
    ...createOrchestrationHandlers({
        broadcastStoreUpdated: broadcastStoreUpdated,
        broadcastAutoGenerateStream: yC,
        externalModelClient: Xn,
        getChatStatusFromRoles: getChatStatusFromRoles,
        log: backgroundLog,
        newId: Or,
        now: Qt,
        promptDeliveryLimiter: Dc,
        requestRoleRecovery: Hs,
        runtimeFrames: frameRegistry,
        sendPrompt: fa
    }),
    ...createReplyHandlers({
        broadcastStoreUpdated: broadcastStoreUpdated,
        externalModelClient: Xn,
        getChatStatusFromRoles: getChatStatusFromRoles,
        imageAttachments: hC,
        log: backgroundLog,
        newId: Or,
        now: Qt,
        promptDeliveryLimiter: Dc,
        requestRoleRecovery: Hs,
        runtimeFrames: frameRegistry,
        sendError: ga,
        sendPrompt: fa,
        sendRoleMessage: sendRoleMessage
    })
]), wC = createControlActionExecutor({
    markTaskRead:stMarkTaskRead,
    loadTaskView,
    loadStore: loadStore,
    routeRuntimeMessage (e) {
        return Promise.resolve(routeMessage(e, {}));
    },
    runtimeFrames: frameRegistry,
    openTeamPage: bC,
    waitFor (e) {
        return new Promise((t)=>globalThis.setTimeout(t, e));
    },
    now: Qt
});
backgroundLog.info("control-client:create", {
    extensionId: getExtensionId(),
    extensionVersion: om()
});
const nm = createControlClient({
    loadStore: loadControlSettings,
    executeCommand: wC,
    getExtensionVersion () {
        return om();
    },
    getProfileId () {
        return getExtensionId();
    },
    log: backgroundLog,
    setTimer (e, t) {
        return globalThis.setTimeout(e, t);
    },
    clearTimer (e) {
        globalThis.clearTimeout(e);
    },
    onStatusChange (e) {
        return Pm(e);
    }
});
let zc = !1;
function scheduleImageCleanup() {
    withStoreLock(cleanupOrphanedImageAttachments).catch(error=>{
        backgroundLog.warn("image-attachments:orphan-cleanup-failed",{error:br(error)});
    });
}
async function cleanupOrphanedImageAttachments() {
    const store = await loadStore();
    const live = new Set();
    for (const message of Object.values(store.messagesById)) {
        for (const file of message.attachments ?? []) if (file.status === "ready") live.add(file.id);
    }
    await imageAttachments.deleteOrphans(live);
}
function Ts() {
    return backgroundLog.info("control-client:sync"), nm.sync();
}
function initializeControlClient() {
    var e, t;
    if (!zc) {
        zc = !0;
        try {
            (t = (e = extensionApi.alarms) == null ? void 0 : e.create) == null || t.call(e, $a, {
                periodInMinutes: Pc
            }), backgroundLog.info("control-client:keepalive-alarm-scheduled", {
                alarm: $a,
                periodInMinutes: Pc
            });
        } catch (r) {
            or("control-client:keepalive-alarm-failed", r);
        }
        backgroundLog.info("control-client:initial-sync-scheduled"), Ts().catch((r)=>{
            backgroundLog.warn("control-client:initial-sync-failed", {
                error: br(r)
            });
        });
    }
}
function om() {
    var e, t;
    try {
        return ((t = (e = extensionApi.runtime).getManifest) == null ? void 0 : t.call(e).version) ?? "unknown";
    } catch  {
        return "unknown";
    }
}
function getExtensionId() {
    return extensionApi.runtime.id ?? "unknown-extension";
}
async function bC() {
    await extensionApi.tabs.create({
        url: extensionApi.runtime.getURL("team.html"),
        active: !0
    });
}
extensionApi.runtime.onInstalled.addListener(()=>{
    try {
        backgroundLog.info("extension-installed"), initializeControlClient();
        scheduleImageCleanup();
    } catch (e) {
        or("extension-installed:failed", e);
    }
});
var jc;
(jc = extensionApi.runtime.onStartup) == null || jc.addListener(()=>{
    scheduleImageCleanup();
    initializeControlClient();
});
var Bc, Fc;
(Fc = (Bc = extensionApi.alarms) == null ? void 0 : Bc.onAlarm) == null || Fc.addListener((e)=>{
    e.name === $a && Ts().catch((t)=>backgroundLog.warn("control-client:keepalive-sync-failed", {
            error: br(t)
        }));
});
extensionApi.runtime.onMessage.addListener((e, t, r)=>{
    var n;
    try {
        if ((e == null ? void 0 : e.type) === "OPENTEAM_PING") return Qn(r, {
            ok: !0,
            tabId: ((n = t.tab) == null ? void 0 : n.id) ?? null
        }), !0;
        Promise.resolve().then(()=>routeMessage(e, t)).then((o)=>Qn(r, o?.store && e.pageView && t.url?.split(/[?#]/)[0]===extensionApi.runtime.getURL("team.html") ? {...o,store:recentStoreView(o.store)} : o)).catch((o)=>{
            const a = br(o);
            backgroundLog.warn("message-handler:failed", {
                type: e == null ? void 0 : e.type,
                error: a
            }), ga(a).catch(()=>{}), Qn(r, {
                ok: !1,
                error: a
            });
        });
    } catch (o) {
        const a = br(o);
        or("message-listener:failed", o, {
            type: e == null ? void 0 : e.type
        }), ga(a).catch(()=>{}), Qn(r, {
            ok: !1,
            error: a
        });
    }
    return !0;
});
extensionApi.action.onClicked.addListener(()=>{
    try {
        extensionApi.tabs.create({
            url: extensionApi.runtime.getURL("team.html"),
            active: !0
        }).catch((e)=>{
            or("open-team-page:failed", e);
        });
    } catch (e) {
        or("open-team-page:failed", e);
    }
});
extensionApi.tabs.onRemoved.addListener((e)=>{
    try {
        $n(e);
        const t = frameRegistry.removeTab(e);
        if (t.length === 0) return;
        mutateStore((r)=>{
            const n = Qt();
            for (const o of t){
                const a = r.rolesById[o.roleId];
                !a || a.chatId !== o.chatId || a.status === "thinking" || (a.status = "loading", a.updatedAt = n);
            }
        }).then(({ store: r })=>broadcastStoreUpdated(r)).catch((r)=>or("tab-removed:update-failed", r, {
                tabId: e
            }));
    } catch (t) {
        or("tab-removed:failed", t, {
            tabId: e
        });
    }
});
initializeControlClient();

