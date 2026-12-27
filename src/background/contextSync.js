function getUnsyncedMessagesForRole(chat, role, messages, userMessage) {
    const o = new Map(messages.map((a)=>[
            a.id,
            a
        ]));
    return chat.messageIds.map((a)=>o.get(a)).filter((a)=>!!a).filter((a)=>a.id !== userMessage.id && (a.seq > role.contextCursor && a.roleId !== role.id || chat.otWave?.second && chat.otWave.messageId === userMessage.id && a.sourceMessageId === userMessage.id && a.status === "received")).filter((a)=>isMessageVisibleToRole(a, role.id)).filter((a)=>!!a.content.trim());
}
function buildUnsyncedContext(e, t, r, n, o = 6e3, a) {
    const s = getUnsyncedMessagesForRole(e, t, r, n), i = s.map((l)=>hs(l, a)).join(`

`), c = truncateLatest(i, o);
    return {
        messages: s,
        contextText: c.text,
        omittedEarlyContext: c.omitted,
        latestSeq: getLatestMessageSeq(e, r)
    };
}
function getLatestMessageSeq(e, t) {
    const r = new Map(t.map((n)=>[
            n.id,
            n
        ]));
    return e.messageIds.reduce((n, o)=>{
        const a = r.get(o);
        return a ? Math.max(n, a.seq) : n;
    }, 0);
}
function hs(message, languageInput) {
    const r = normalizeLanguage(languageInput);
    return `${message.type === "assistant" ? message.roleName ?? (r === "en" ? "Person" : "人員") : message.type === "user" ? message.senderName ?? (r === "en" ? "User" : "使用者") : r === "en" ? "System" : "系統"}${r === "en" ? ": " : "："}${message.content}`;
}
function isMessageVisibleToRole(e, t) {
    var r;
    return e.type !== "user" || !((r = e.targetRoleIds) != null && r.length) ? !0 : e.targetRoleIds.includes(t);
}
function truncateLatest(e, t) {
    return t <= 0 ? {
        text: "",
        omitted: e.length > 0
    } : e.length <= t ? {
        text: e,
        omitted: !1
    } : {
        text: e.slice(e.length - t).trimStart(),
        omitted: !0
    };
}

