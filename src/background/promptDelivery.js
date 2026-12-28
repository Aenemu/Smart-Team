function createPromptSender({ log: e }) {
    return async (t, r = !1)=>{
        if (r) {
            e.info("prompt:send:test-mode", {
                chatId: t.message.chatId,
                roleId: t.roleId,
                messageId: t.message.messageId
            });
            return;
        }
        e.info("prompt:send:start", {
            chatId: t.message.chatId,
            roleId: t.roleId,
            messageId: t.message.messageId,
            tabId: t.tabId,
            frameId: t.frameId,
            contentLength: t.message.content.length,
            includesPersona: t.message.includesPersona ?? !1
        });
        try {
            const n = await extensionApi.tabs.sendMessage(t.tabId, t.message, {
                frameId: t.frameId
            });
            if (HR(n) && n.ok === !1) throw Object.assign(new Error(Rc(n.error) ?? Rc(n.message) ?? "訊息傳送失敗"), {
                noRetry: n.noRetry === true
            });
            e.info("prompt:send:response", {
                chatId: t.message.chatId,
                roleId: t.roleId,
                messageId: t.message.messageId,
                tabId: t.tabId,
                frameId: t.frameId,
                response: n
            });
        } catch (n) {
            const o = n instanceof Error && n.message.includes("Could not establish connection") ? "SEND_FAILED" : "UNKNOWN";
            if(n instanceof Error && /message (?:port|channel) closed|disconnected port|timeout|timed out|接收端已關閉/i.test(n.message)) n.noRetry=true;
            throw e.warn("prompt:send:failed", {
                chatId: t.message.chatId,
                roleId: t.roleId,
                messageId: t.message.messageId,
                tabId: t.tabId,
                frameId: t.frameId,
                error: n instanceof Error ? n.message : String(n),
                reason: o
            }), n;
        }
    };
}
function Rc(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function HR(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

