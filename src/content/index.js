re = Me({
    siteAdapter: x,
    roleSession: w,
    log: y,
    sendRuntimeMessage: (e)=>K(e)
});
H = createReplyObserver({
    siteAdapter: x,
    roleSession: w,
    log: y,
    sendRuntimeMessage: (e)=>K(e),
    reportRoleError: Rt
});
function oe() {
    return {
        site: x.id,
        assignedRole: w.getAssignedRole(),
        ...x.collectPromptDiagnostics()
    };
}
function K(e) {
    return Ge(e, y);
}
function startStatusHeartbeat() {
    setInterval(()=>{
        try {
            let t = getCurrentSiteStatus();
            (!de || t.status !== de.status || t.detail !== de.detail) && (de = t, K({
                type: "TEAM_SITE_STATUS_UPDATE",
                siteId: x.id,
                status: t.status,
                detail: t.detail
            }).catch((n)=>y.warn("status-heartbeat:report-failed", {
                    error: n instanceof Error ? n.message : String(n)
                })));
        } catch (t) {
            y.warn("status-heartbeat:check-failed", {
                error: t instanceof Error ? t.message : String(t)
            });
        }
    }, 5e3);
}
function getCurrentSiteStatus() {
    return x.checkStatus ? x.checkStatus() : {
        status: x.isGenerating() ? "generating" : "ready",
        timestamp: Date.now()
    };
}
async function Hr(e, t = !0, active) {
    y.info("fill-send:start", {
        site: x.id,
        contentLength: e.length,
        autoSend: t,
        diagnostics: oe()
    }), await x.fillAndSend(e, t, active), y.info("fill-send:done", {
        site: x.id,
        contentLength: e.trim().length,
        autoSend: t
    });
}
function Rt(e, t, n = w.getAssignedChatId(), r = w.getAssignedRole()?.roleId || "", i = w.getActiveReplyAttemptId()) {
    let o = w.getAssignedRole();
    if (!n || !r) {
        y.warn("role-error:skipped-missing-identity", {
            messageId: e,
            reason: t,
            assignedRole: o
        });
        return;
    }
    y.warn("role-error:report", {
        chatId: n,
        roleId: r,
        messageId: e,
        reason: t,
        diagnostics: oe()
    }), K({
        type: "TEAM_ROLE_ERROR",
        chatId: n,
        roleId: r,
        messageId: e,
        replyAttemptId: i,
        reason: t
    }).catch((s)=>y.warn("role-error:failed", {
            error: s instanceof Error ? s.message : String(s)
        }));
}
function registerMessageHandlers() {
    chrome.runtime.onMessage.addListener((e, t, n)=>e?.type === "TEAM_SEND_PROMPT" ? (handleSendPromptMessage(e, n), !0) : e?.type === "TEAM_STOP_GENERATION" ? (handleStopGenerationMessage(e, n), !0) : e?.type === "TEAM_RESYNC_REPLY" ? (handleResyncReplyMessage(e, n), !0) : !1);
}
function handleResyncReplyMessage(e, t) {
    y.warn("message:resync-reply:start", {
        chatId: e.chatId,
        roleId: e.roleId,
        messageId: e.messageId,
        currentContentLength: e.currentContent?.length ?? 0
    }), readReplyForResync(x, e.currentContent, y).then((n)=>{
        y.warn("message:resync-reply:read", {
            chatId: e.chatId,
            roleId: e.roleId,
            messageId: e.messageId,
            contentLength: n.text.length,
            contentFormat: n.contentFormat
        });
        let r = x.getConversationSnapshot();
        return K({
            type: "TEAM_ROLE_REPLY_RESYNC",
            chatId: e.chatId,
            roleId: e.roleId,
            messageId: e.messageId,
            content: n.text,
            contentFormat: n.contentFormat,
            images: n.images,
            conversationId: r.conversationId,
            conversationUrl: r.conversationUrl
        });
    }).then((n)=>{
        let r = typeof n == "object" && n !== null ? n : void 0;
        y.warn("message:resync-reply:reported", {
            chatId: e.chatId,
            roleId: e.roleId,
            messageId: e.messageId,
            ok: r?.ok,
            hasStore: !!r?.store
        }), t(n ?? {
            ok: !0
        });
    }).catch((n)=>{
        let r = n instanceof Error ? n.message : String(n);
        y.warn("message:resync-reply:failed", {
            messageId: e.messageId,
            error: r,
            diagnostics: oe()
        }), t({
            ok: !1,
            error: r
        });
    });
}
function handleStopGenerationMessage(e, t) {
    let n = w.getActivePrompt();
    if (y.info("message:stop-generation", {
        chatId: e.chatId,
        roleId: e.roleId,
        messageId: e.messageId,
        activeMessageId: n?.messageId
    }), n && (e.messageId && n.messageId !== e.messageId || e.replyAttemptId && n.replyAttemptId && n.replyAttemptId !== e.replyAttemptId)) {
        t({
            ok: !1,
            error: "當前回覆已經切換，停止請求已過期"
        });
        return;
    }
    const running = Boolean(n && x.otState?.clicked);
    w.clearActivePrompt(e.messageId);
    H?.clearPromptReplyBaseline();
    H?.clearReplyPolling();
    Promise.resolve().then(()=>running ? x.stopGenerating() : false).catch(()=>false).then((stopped)=>t({
            ok: true,
            localOnly: !stopped && (running || !n)
        }));
}
function handleSendPromptMessage(e, t) {
    let n = e.chatId || w.getAssignedChatId(), r = e.roleId || w.getAssignedRole()?.roleId || "", i = e.isRetry ?? !1;
    if (y.warn("orchestration-diagnostic:content-send-prompt:received", {
        chatId: n,
        roleId: r,
        payloadChatId: e.chatId,
        payloadRoleId: e.roleId,
        messageId: e.messageId,
        replyAttemptId: e.replyAttemptId,
        contentLength: e.content.length,
        autoSend: e.autoSend,
        isRetry: i,
        assignedRole: w.getAssignedRole(),
        assignedChatId: w.getAssignedChatId(),
        diagnostics: oe()
    }), i && w.getActivePrompt()?.messageId === e.messageId && w.getActiveReplyAttemptId() === e.replyAttemptId) {
        y.warn("retry:prompt-already-delivered", {
            messageId: e.messageId,
            chatId: n,
            roleId: r
        }), t({
            ok: !0,
            messageId: e.messageId,
            skipped: !0
        });
        return;
    }
    const current = ()=>{
        const now = w.getActivePrompt();
        return now?.messageId === e.messageId && now?.replyAttemptId === e.replyAttemptId;
    };
    const ensure = ()=>{
        if (!current()) throw Error('取消傳送');
    };
    if (x.otState) x.otState.clicked = false;
    H?.capturePromptReplyBaseline(e.messageId), w.startPrompt(e.messageId, e.replyAttemptId), K(se("sending", n, r)).then(()=>(y.info("message:send-prompt:delay-before-input", {
            messageId: e.messageId,
            delayMs: 1500
        }), xe())).then(()=>Hr(e.content, e.autoSend !== !1, current)).then(()=>{
        ensure();
        re?.reportConversationUpdate(), n && r && K({
            type: "TEAM_SEND_ACK",
            replyAttemptId: e.replyAttemptId,
            chatId: n,
            roleId: r,
            messageId: e.messageId
        }).catch((o)=>y.warn("message:send-prompt:ack-failed", {
                messageId: e.messageId,
                error: o instanceof Error ? o.message : String(o)
            }));
    }).then(()=>{
        ensure();
        return K(se("generating", n, r));
    }).then(()=>{
        ensure();
        H?.startReplyPolling(e.messageId, e.replyAttemptId), y.info("message:send-prompt:ok", {
            messageId: e.messageId
        }), t({
            ok: !0,
            messageId: e.messageId
        });
    }).catch((o)=>{
        if (!current()) {
            t({
                ok: true,
                cancelled: true
            });
            return;
        }
        let s = o instanceof Error ? o.message : String(o);
        y.warn("message:send-prompt:failed", {
            messageId: e.messageId,
            error: s,
            diagnostics: oe()
        }), w.clearActivePrompt(e.messageId), H?.clearPromptReplyBaseline(), H?.clearReplyPolling(), Rt(e.messageId, s, n, r, e.replyAttemptId), K(se("error", n, r, s)).catch(()=>{}), t({
            ok: !1,
            messageId: e.messageId,
            error: s,
            noRetry: true
        });
    });
}
function startOpenTeam() {
    let e = Le(), t = we();
    if (y.info("boot", {
        href: location.href,
        conversationId: x.getConversationId(),
        embedded: e,
        directEmbedded: t
    }), registerMessageHandlers(), e) {
        t && (re?.start(), H?.startReplyReporting(), ve({
            siteAdapter: x,
            roleSession: w,
            log: y,
            seedStoredRoleReplies: (n)=>H?.seedStoredRoleReplies(n),
            sendRuntimeMessage: (n)=>K(n)
        }));
        return;
    }
    re?.start(), H?.startReplyReporting(), startStatusHeartbeat();
}
function bootWhenReady() {
    if (document.body) {
        startOpenTeam();
        return;
    }
    document.addEventListener("DOMContentLoaded", startOpenTeam, {
        once: !0
    });
}
window[Tt] || (window[Tt] = !0, bootWhenReady());

