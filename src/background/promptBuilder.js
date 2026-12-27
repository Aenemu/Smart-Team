function ck(input) {
    var n;
    const t = input.reference ?? ((n = input.userMessage.references) == null ? void 0 : n[0]), r = normalizeLanguage(input.language);
    return Vr([
        r === "en" ? "You are in an AI group chat." : "你正在一個 AI 群聊中。",
        buildMemberList(input.roles, r),
        r === "en" ? `Your identity is "${input.role.name}".` : `你的身分是「${input.role.name}」。`,
        buildRoleBlock(input.role, input.includePersona ?? !0, r),
        buildContextBlock(input, r),
        wf(t, r),
        input.userMessage.senderRoleId ? input.userMessage.senderName + " 發布的任務：\n" + input.userMessage.content : r === "en" ? `User latest message:
${input.userMessage.content}` : `使用者最新訊息：
${input.userMessage.content}`,
        input.responseInstruction
    ]);
}
function uk(e, t, r, n = !0, o) {
    const a = normalizeLanguage(o);
    return Vr([
        a === "en" ? "You are in an AI group chat." : "你正在一個 AI 群聊中。",
        buildMemberList(r, a),
        a === "en" ? `Your identity is "${t.name}".` : `你的身分是「${t.name}」。`,
        buildRoleBlock(t, n, a)
    ]);
}
function dk(e, t, r, n = !0, o) {
    return uk(e, t, r, n, o);
}
function pk(e, t, r, n = !0, o) {
    return dk(e, t, r, n, o);
}
function _f(e) {
    var t;
    return e.chatSite === "chatgpt" && !!((t = e.chatGptGptsUrl) != null && t.trim());
}
function buildMemberList(roles, languageInput) {
    const r = normalizeLanguage(languageInput), n = roles.map((o)=>`- ${o.name}${o.description ? `${r === "en" ? ": " : "："}${o.description}` : ""}`).join(`
`);
    return r === "en" ? `Group chat members:
${n}` : `群聊成員：
${n}`;
}
function buildRoleBlock(role, includePersona, language) {
    return Vr([
        role.description ? `${language === "en" ? "Your responsibility:" : "你的職責："}
${role.description}` : void 0,
        includePersona && role.systemPrompt ? `${language === "en" ? "Persona:" : "人設："}
${role.systemPrompt}` : void 0
    ]);
}
function buildContextBlock(input, language) {
    if (input.unsyncedContext) return Vr([
        input.unsyncedContext.omittedEarlyContext ? language === "en" ? "Some earlier context has been omitted." : "部分早期上下文已省略。" : void 0,
        input.unsyncedContext.contextText ? `${language === "en" ? "Since your last turn, the group chat has these new items:" : "上次回覆後，群聊裡有以下新內容："}
${input.unsyncedContext.contextText}` : language === "en" ? "Since your last turn, there is no new group-chat content to sync." : "上次回覆後，群聊裡沒有需要同步的新內容。"
    ]);
    const r = input.unsyncedMessages ?? [];
    if (r.length === 0) return "";
    const n = input.maxContextChars ?? 6e3, o = r.map((a)=>hs(a, language)).join(`

`);
    return o.length <= n ? `${language === "en" ? "Since your last turn, the group chat has these new items:" : "上次回覆後，群聊裡有以下新內容："}
${o}` : `${language === "en" ? "[Some earlier context has been omitted]" : "[部分早期上下文已省略]"}

${language === "en" ? "Since your last turn, the group chat has these new items:" : "上次回覆後，群聊裡有以下新內容："}
${o.slice(-n).trimStart()}`;
}
function wf(reference, language) {
    return reference ? language === "en" ? `The user quoted ${reference.roleName ? `"${reference.roleName}"'s point` : "a message"}:
"${reference.contentSnapshot}"
Respond directly to this quote.` : `使用者引用了${reference.roleName ? `「${reference.roleName}」的觀點` : "一則訊息"}：
「${reference.contentSnapshot}」
請明確回應這段引用。` : "";
}

