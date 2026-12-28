const maxRoleNameLength = 50;
function roleNameError(input) {
    const candidate = input.trim();
    if (!candidate) return "人員名稱不能為空";
    if (countGraphemes(candidate) > maxRoleNameLength) return `人員名稱不能超過 ${maxRoleNameLength} 個字`;
    if (/\s/.test(candidate)) return "人員名稱不能包含空白字符";
    if (candidate.includes("@")) return "人員名稱不能包含 @";
    if (candidate.toLowerCase() === "all") return "人員名稱不能是 all";
}

function assertValidRoleName(input) {
    const error = roleNameError(input);
    if (error) throw new Error(error);
    return input.trim();
}
function assertUniqueRoleModelIdentity(name, source, site, externalId, existingRoles, defaultChatSite, currentRoleId) {
    if (/^(?:all|所有人|編排|编排|orchestration)(?:$|[：:，。！？,.!?;；])/i.test(name)) throw Error("成員名稱不能與廣播或編排指令重複");
    if (existingRoles.some((role)=>role.id !== currentRoleId && role.name.toLowerCase() === name.toLowerCase())) throw Error("本群已有同名成員，請換個名稱。");
    const modelKey = roleModelKey(source, site ?? defaultChatSite, externalId);
    if (existingRoles.some((member)=>member.id !== currentRoleId && roleModelKey(member.modelSource ?? "site", member.chatSite ?? defaultChatSite, member.externalModelId) === modelKey)) throw new Error(duplicateAgentMessage(source, site ?? defaultChatSite, externalId));
}
function roleModelKey(source, site, externalId) {
    return source === "external" ? "external:" + externalId : "site:" + site;
}
function duplicateAgentMessage(source, site, externalId) {
    return "每個群聊只能加入一位相同的智能體，已加入 " + (source === "external" ? externalId : site);
}
function requireExternalModelId(store, value) {
    const id = value?.trim();
    const models = store.settings.externalModelsById;
    if (!id || !Object.hasOwn(models, id) || !models[id]) throw new Error("請選擇有效的外部智能體");
    return id;
}
function trimSystemPrompt(value) {
    return value?.trim() ?? "";
}
function validateGptUrl(value) {
    const input = value?.trim();
    if (!input) return;
    const url = normalizeChatGptGptsUrl(input);
    if (!url) throw new Error("GPTs 連結必須是 chatgpt.com/g/... 格式");
    return url;
}
function validateProjectUrl(value) {
    const input = value?.trim();
    if (!input) return;
    const url = normalizeGrokProjectUrl(input);
    if (!url) throw new Error("Grok 項目連結必須是 grok.com/project/... 格式");
    return url;
}
function countGraphemes(text) {
    if (!Intl.Segmenter) return [...text].length;
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return [...segmenter.segment(text)].length;
}
function getChatRoles(store, chat) {
    return chat.roleIds.map(id => store.rolesById[id]).filter(Boolean);
}

