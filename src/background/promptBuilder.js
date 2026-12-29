function joinSections(sections) {
    return sections.filter(section => section?.trim()).join("\n\n");
}

function buildGroupPrompt(input) {
    const {role, roles, userMessage, includePersona, responseInstruction} = input;
    const language = normalizeLanguage(input.language);
    const reference = input.reference ?? userMessage.references?.[0];
    const heading = userMessage.senderRoleId ? userMessage.senderName + " 發布的任務：" :
        userMessage.senderName ? userMessage.senderName + (language==="en" ? " (user):" : "（使用者）：") :
        language === "en" ? "User latest message:" : "使用者最新訊息：";
    return joinSections([
        input.chat?.directKey ? joinSections([language==="en" ? "Private conversation with "+role.name : "這是一對一私聊。你的名字是「"+role.name+"」。",includePersona!==false && role.systemPrompt || ""]) : buildIdentityPrompt(role, roles, includePersona, language),
        buildContextBlock(input, language),
        buildReferenceBlock(reference, language),
        heading + "\n" + userMessage.content,
        responseInstruction
    ]);
}

function buildIdentityPrompt(role, roles, includePersona = true, languageInput) {
    const language = normalizeLanguage(languageInput);
    const english = language === "en";
    const members = roles.map(member => "- " + member.name +
        (member.description ? (english ? ": " : "：") + member.description : "")).join("\n");
    return joinSections([
        english ? "You are in an AI group chat." : "你正在一個 AI 群聊中。",
        (english ? "Group chat members:\n" : "群聊成員：\n") + members,
        english ? 'Your identity is "' + role.name + '".' : "你的身分是「" + role.name + "」。",
        role.description ? (english ? "Your responsibility:\n" : "你的職責：\n") + role.description : undefined,
        includePersona && role.systemPrompt ? (english ? "Persona:\n" : "人設：\n") + role.systemPrompt : undefined
    ]);
}

function isCustomGpt(role) {
    return role.chatSite === "chatgpt" && !!role.chatGptGptsUrl?.trim();
}

function buildContextBlock(input, language) {
    const english = language === "en";
    const heading = input.chat?.directKey ? (english ? "New messages:" : "新訊息：") : english ? "Since your last turn, the group chat has these new items:" : "上次回覆後，群聊裡有以下新內容：";
    const context = input.unsyncedContext;
    if (context) {
        const omitted = english ? "Some earlier context has been omitted." : "部分早期上下文已省略。";
        return joinSections([context.omittedEarlyContext ? omitted : undefined,
            context.contextText ? heading + "\n" + context.contextText : undefined]);
    }
    if (!input.unsyncedMessages?.length) return "";
    const text = input.unsyncedMessages.map(item => formatContextMessage(item, language)).join("\n\n");
    const limited = truncateLatest(text, input.maxContextChars ?? 6000);
    const notice = english ? "[Some earlier context has been omitted]" : "[部分早期上下文已省略]";
    return joinSections([limited.omitted ? notice : undefined, heading + "\n" + limited.text]);
}

function buildReferenceBlock(reference, language) {
    return reference ? language === "en" ? `The user quoted ${reference.roleName ? `"${reference.roleName}"'s point` : "a message"}:
"${reference.contentSnapshot}"
Respond directly to this quote.` : `使用者引用了${reference.roleName ? `「${reference.roleName}」的觀點` : "一則訊息"}：
「${reference.contentSnapshot}」
請明確回應這段引用。` : "";
}

