function Vr(e) {
    return e.filter((t)=>!!(t != null && t.trim())).join(`

`);
}
function gk(store, t, r, userMessage, roles, options = {}) {
    var m, _, k;
    const s = externalContextMessages(store, t, r, userMessage), i = t.mode === "collaborative" ? "chat" : "role", c = i === "chat" ? (m = store.externalChatMemoriesById) == null ? void 0 : m[t.id] : (_ = store.externalRoleMemoriesById) == null ? void 0 : _[r.id], l = s.filter((x)=>x.seq > ((c == null ? void 0 : c.summarizedThroughSeq) ?? 0) && x.id !== userMessage.id), u = Math.max(240, options.maxContextChars ?? store.settings.maxContextChars), p = normalizeLanguage(store.settings.language), d = buildPromptWithExternalContext(t, r, userMessage, roles, l, u, options, p), v = joinSections([
        c != null && c.summary ? `${p === "en" ? "Conversation summary:" : "歷史摘要："}
${c.summary}` : void 0,
        d
    ]);
    if (v.length <= u) return {
        content: v
    };
    if (l.slice(0, Math.max(0, l.length - 1)).length === 0) return {
        content: trimPromptFromStart(v, u, p)
    };
    const b = l, R = ((k = b[b.length - 1]) == null ? void 0 : k.seq) ?? (c == null ? void 0 : c.summarizedThroughSeq) ?? 0, h = compressMessages(c == null ? void 0 : c.summary, b, p), y = joinSections([
        h ? `${p === "en" ? "Conversation summary:" : "歷史摘要："}
${h}` : void 0,
        buildPromptWithExternalContext(t, r, userMessage, roles, [], u, options, p)
    ]);
    return {
        content: trimPromptFromStart(y, u, p),
        memoryPatch: i === "chat" ? {
            scope: i,
            id: t.id,
            summary: h,
            summarizedThroughSeq: R
        } : {
            scope: i,
            id: r.id,
            summary: h,
            summarizedThroughSeq: R
        }
    };
}
function buildPromptWithExternalContext(e, t, r, n, contextMessages, a, options, i) {
    var u;
    const c = yf({
        chat: e,
        role: t,
        userMessage: r,
        roles: n,
        unsyncedMessages: contextMessages,
        maxContextChars: a,
        reference: (u = r.references) == null ? void 0 : u[0],
        includePersona: !0,
        responseInstruction: options.responseInstruction,
        language: i
    });
    if (e.mode === "collaborative" || contextMessages.length === 0) return c;
    const l = contextMessages.map((p)=>hs(p, i)).join(`

`);
    return joinSections([
        l ? `${i === "en" ? "Previous context between you and the user:" : "你和使用者此前的上下文："}
${l}` : void 0,
        c
    ]);
}
function externalContextMessages(store, chat, role, userMessage) {
    const o = chat.messageIds.map((a)=>store.messagesById[a]).filter((a)=>!!a).filter((a)=>a.seq <= userMessage.seq || chat.otWave?.messageId === userMessage.id && a.sourceMessageId === userMessage.id && a.status === "received" && a.type === "assistant").sort((a, s)=>a.seq - s.seq || a.createdAt - s.createdAt);
    return chat.mode === "collaborative" ? o : o.filter((a)=>{
        var s;
        return a.id === userMessage.id || a.roleId === role.id || !!((s = a.targetRoleIds) != null && s.includes(role.id));
    });
}
function compressMessages(e, t, r) {
    const n = t.filter((o)=>o.content.trim()).map((o)=>`- ${speakerLabel(o, r)}${r === "en" ? ": " : "："}${compactContent(o.content)}`);
    return joinSections([
        e,
        n.length > 0 ? n.join(`
`) : void 0
    ]);
}
function compactContent(e) {
    const t = e.replace(/\s+/g, " ").trim();
    return t.length > 180 ? `${t.slice(0, 177)}...` : t;
}
function speakerLabel(e, t) {
    return e.senderName ?? (e.type === "assistant" ? e.roleName || (t === "en" ? "Person" : "人員") : e.type === "system" ? t === "en" ? "System" : "系統" : t === "en" ? "User" : "使用者");
}
function trimPromptFromStart(prompt, budget, language) {
    if (prompt.length <= budget) return prompt;
    const n = prompt.slice(0, Math.floor(budget * .45)).trimEnd(), o = prompt.slice(-Math.floor(budget * .55)).trimStart();
    return `${n}

${language === "en" ? "[Middle context omitted]" : "[中間上下文已省略]"}

${o}`;
}
function joinSections(e) {
    return e.filter((t)=>!!(t != null && t.trim())).join(`

`);
}

