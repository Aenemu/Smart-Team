const y0 = 9e4, C0 = 1e3;
function createRoleRecoveryController(deps) {
    async function t() {
        await deps.refreshStore();
        const x = deps.getStore(), C = deps.state.selectedChatId ? x.chatsById[deps.state.selectedChatId] : void 0;
        if (!C) return;
        const p = deps.getCurrentRoles().filter(shouldRefreshRoleManually);
        p.length !== 0 && (deps.log.info("ui:refresh-recover-chat", {
            chatId: C.id,
            roleIds: p.map((b)=>b.id)
        }), await o(C, p), await deps.refreshStore(!1));
    }
    function n(x, C) {
        const p = deps.getStore();
        return C.every((b)=>{
            const d = p.rolesById[b];
            return (d == null ? void 0 : d.chatId) === x && d.status === "ready";
        });
    }
    function r() {
        for (const x of [
            ...deps.state.roleReadyWaiters
        ])n(x.chatId, [
            ...x.roleIds
        ]) && x.resolve();
    }
    function u(x, C, p = y0) {
        const b = [
            ...new Set(C)
        ];
        return n(x, b) ? Promise.resolve() : new Promise((d, y)=>{
            const S = ()=>{
                window.clearTimeout(w.timeoutId), w.pollTimeoutId !== void 0 && window.clearTimeout(w.pollTimeoutId), deps.state.roleReadyWaiters.delete(w);
            }, k = ()=>{
                S(), d();
            }, f = ()=>{
                S(), y(new Error(`等待人員恢復超時：${E(x, b).join("、")}`));
            }, h = ()=>{
                w.pollTimeoutId = window.setTimeout(()=>{
                    deps.refreshStore(!1).then(()=>{
                        if (n(x, b)) {
                            k();
                            return;
                        }
                        h();
                    }).catch(()=>h());
                }, C0);
            }, w = {
                chatId: x,
                roleIds: new Set(b),
                resolve: k,
                reject: y,
                timeoutId: window.setTimeout(f, p)
            };
            deps.state.roleReadyWaiters.add(w), h();
        });
    }
    async function o(x, C) {
        const p = [
            ...new Map(C.filter((b)=>b.modelSource !== "external").map((b)=>[
                    b.id,
                    b
                ])).values()
        ];
        if (p.length !== 0) {
            for (const b of p)deps.state.reconnectingRoleKeys.add(Eu(x.id, b.id));
            deps.renderComposerState();
            try {
                deps.log.info("roles:auto-reconnect:start", {
                    chatId: x.id,
                    roleIds: p.map((b)=>b.id)
                }), await Promise.all(p.map((b)=>deps.runCommand("GROUP_ROLE_RECOVER", {
                        chatId: x.id,
                        roleId: b.id
                    })));
                for (const b of p)deps.iframeHost.recoverRole(b);
                await u(x.id, p.map((b)=>b.id)), deps.log.info("roles:auto-reconnect:ready", {
                    chatId: x.id,
                    roleIds: p.map((b)=>b.id)
                });
            } finally{
                for (const b of p)deps.state.reconnectingRoleKeys.delete(Eu(x.id, b.id));
                deps.renderComposerState();
            }
        }
    }
    function a(x, C) {
        if (!C) return;
        deps.setWindowMinimized(!0);
        const p = deps.getStore();
        if (p.chatsById[x] && deps.state.selectedChatId !== x && deps.switchChat(x), deps.iframeHost.focusRoleFrame(x, C)) return;
        const d = p.rolesById[C];
        d && d.modelSource !== "external" && deps.iframeHost.recoverRole(d);
    }
    async function i(x) {
        const C = deps.getStore().chatsById[x.chatId];
        C && (await deps.runCommand("GROUP_ROLE_STOP_REPLY", {
            chatId: C.id,
            roleId: x.id
        }), await deps.refreshStore(!1));
    }
    async function s(x, C = x.lastPromptMessageId) {
        const p = deps.getStore().chatsById[x.chatId];
        p && (await runCommandWithReconnect({
            reconnectRolesForSend: o,
            runCommand: deps.runCommand
        }, {
            chat: p,
            roles: [
                x
            ],
            type: "GROUP_ROLE_RETRY_REPLY",
            payload: {
                chatId: p.id,
                roleId: x.id,
                messageId: C
            }
        }), await deps.refreshStore(!1));
    }
    async function l(x) {
        if (deps.log.warn("message-resync:start", {
            chatId: x.chatId,
            roleId: x.roleId,
            messageId: x.id
        }), !x.roleId) {
            deps.log.warn("message-resync:skip-missing-role", {
                chatId: x.chatId,
                messageId: x.id
            });
            return;
        }
        const C = deps.getStore(), p = C.chatsById[x.chatId], b = C.rolesById[x.roleId];
        if (!p || !b || b.chatId !== p.id) {
            deps.log.warn("message-resync:skip-missing-chat-role", {
                chatId: x.chatId,
                roleId: x.roleId,
                messageId: x.id,
                hasChat: !!p,
                hasRole: !!b,
                roleChatId: b == null ? void 0 : b.chatId
            });
            return;
        }
        try {
            deps.log.warn("message-resync:command:start", {
                chatId: p.id,
                roleId: b.id,
                messageId: x.id
            }), await g(p, b, x);
        } catch (d) {
            if (deps.log.warn("message-resync:command:failed", {
                chatId: p.id,
                roleId: b.id,
                messageId: x.id,
                error: d instanceof Error ? d.message : String(d)
            }), !_0(d)) throw d;
            deps.log.warn("message-resync:recover:start", {
                chatId: p.id,
                roleId: b.id,
                messageId: x.id
            }), await o(p, [
                b
            ]), deps.log.warn("message-resync:retry:start", {
                chatId: p.id,
                roleId: b.id,
                messageId: x.id
            }), await g(p, b, x);
        }
        deps.log.warn("message-resync:done", {
            chatId: p.id,
            roleId: b.id,
            messageId: x.id
        });
    }
    async function g(x, C, p) {
        await deps.runCommand("GROUP_MESSAGE_RESYNC_REPLY", {
            chatId: x.id,
            roleId: C.id,
            messageId: p.id
        });
    }
    return {
        focusRoleFrame: a,
        notifyRoleReadyWaiters: r,
        reconnectRolesForSend: o,
        refreshCurrentChat: t,
        resyncMessageReply: l,
        retryRoleReply: s,
        stopRoleReply: i
    };
    function E(x, C) {
        const p = deps.getStore();
        return C.map((b)=>{
            const d = p.rolesById[b];
            return (d == null ? void 0 : d.chatId) === x && d.name.trim() ? d.name : b;
        });
    }
}
function shouldRefreshRoleManually(e) {
    return e.modelSource === "external" ? !1 : e.status === "thinking" ? shouldAutoReconnectRole(e) : !0;
}
function Eu(e, t) {
    return `${e}:${t}`;
}
function _0(e) {
    return (e instanceof Error ? e.message : String(e)).includes("人員 iframe 尚未就緒");
}

