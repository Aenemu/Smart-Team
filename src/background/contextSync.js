// One pass in chat order. The cursor tracks all messages in this snapshot,
// including ones hidden from this recipient. Only visible items enter the prompt.
function buildUnsyncedContext(chat, role, messages, userMessage, budget = 6000, language) {
    const byId = new Map(messages.map(item => [item.id, item]));
    const followUp = chat.otWave?.round > 1 && chat.otWave.messageId === userMessage.id;
    const visible = [];
    let latestSeq = 0;
    for (const id of chat.messageIds) {
        const item = byId.get(id);
        if (!item) continue;
        latestSeq = Math.max(latestSeq, item.seq);
        if (item.stTask || item.stFile || id === userMessage.id || !isMessageVisibleToRole(item, role.id)) continue;
        const newFromOthers = item.seq > role.contextCursor && item.roleId !== role.id;
        const inCurrentRound = followUp && item.sourceMessageId === userMessage.id && item.status === "received";
        if ((newFromOthers || inCurrentRound) && item.content.trim()) visible.push(item);
    }
    const text = visible.map(item => formatContextMessage(item, language)).join("\n\n");
    const context = truncateLatest(text, budget);
    return {messages:visible, contextText:context.text, omittedEarlyContext:context.omitted, latestSeq};
}

function formatContextMessage(message, language) {
    const english = normalizeLanguage(language) === "en";
    let sender = english ? "System" : "系統";
    if (message.type === "assistant") sender = message.roleName ?? (english ? "Person" : "人員");
    if (message.type === "user") sender = message.senderName ?? (english ? "User" : "使用者");
    return sender + (english ? ": " : "：") + message.content;
}

function isMessageVisibleToRole(message, roleId) {
    return message.type !== "user" || !message.targetRoleIds?.length || message.targetRoleIds.includes(roleId);
}

function truncateLatest(text, budget) {
    if (budget <= 0) return {text:"", omitted:text.length > 0};
    if (text.length <= budget) return {text, omitted:false};
    return {text:text.slice(-budget).trimStart(), omitted:true};
}
