function O0(e) {
    const t = (r, u = {})=>new Promise((o, a)=>{
            const i = {
                type: r,
                pageView: true,
                ...u
            }, s = e.getHostTabId();
            s !== void 0 && typeof i.hostTabId != "number" && (i.hostTabId = s), e.log.debug("runtime-send:start", {
                type: r,
                hostTabId: i.hostTabId
            }), chrome.runtime.sendMessage(i, (l)=>{
                const g = chrome.runtime.lastError;
                if (g) {
                    e.log.warn("runtime-send:failed", {
                        type: r,
                        error: g.message
                    }), a(new Error(g.message));
                    return;
                }
                e.log.debug("runtime-send:response", {
                    type: r,
                    ok: l == null ? void 0 : l.ok,
                    error: l == null ? void 0 : l.error
                }), o(l ?? {});
            });
        });
    return {
        sendRuntimeMessage: t,
        runCommand: async (r, u = {})=>{
            if (r === "GROUP_MESSAGE_SEND") e.beforeSend?.();
            const o = await t(r, u);
            if (o.ok === !1) throw new Error(o.error || `${r} failed`);
            if (r === "GROUP_ROLE_STOP_REPLY" && o.localOnly) ge("已停止本機等待，原始網頁可能仍在生成。請點 ↗ 確認。");
            if (o.store) {
                e.applyStore(o.store);
                return;
            }
            await e.refreshStore(!1);
        }
    };
}

