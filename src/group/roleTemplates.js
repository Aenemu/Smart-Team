function createRoleTemplate(store, input, r, now) {
    var u;
    const n = assertValidRoleName(input.name), s = trimSystemPrompt(input.systemPrompt), c = input.defaultModelSource === "external" ? "external" : "site", i = c === "site" ? input.defaultChatSite ?? store.settings.defaultChatSite : void 0, a = {
        id: r,
        type: "custom",
        name: n,
        defaultModelSource: c,
        systemPrompt: s,
        createdAt: now,
        updatedAt: now
    };
    i && (a.defaultChatSite = i), c === "external" && (a.defaultExternalModelId = requireExternalModelId(store, input.defaultExternalModelId));
    const d = i === "chatgpt" ? validateGptUrl(input.chatGptGptsUrl) : void 0;
    d && (a.chatGptGptsUrl = d);
    const m = i === "grok" ? validateProjectUrl(input.grokProjectUrl) : void 0;
    m && (a.grokProjectUrl = m);
    const y = (u = input.description) == null ? void 0 : u.trim();
    return y && (a.description = y), store.roleTemplatesById[r] = a, store.roleTemplateOrder.includes(r) || store.roleTemplateOrder.push(r), a;
}
function getRoleTemplateById(store, templateId) {
    return Object.hasOwn(store.roleTemplatesById, templateId) ? store.roleTemplatesById[templateId] : undefined;
}
function updateRoleTemplate(store, templateId, patch, now) {
    var a;
    const n = store.roleTemplatesById[templateId];
    if (!n) throw new Error(`找不到人員庫人員：${templateId}`);
    n.name = assertValidRoleName(patch.name), n.defaultModelSource = patch.defaultModelSource === "external" ? "external" : "site", n.defaultModelSource === "external" ? (n.defaultExternalModelId = requireExternalModelId(store, patch.defaultExternalModelId), delete n.defaultChatSite) : (delete n.defaultExternalModelId, n.defaultChatSite = patch.defaultChatSite ?? n.defaultChatSite ?? store.settings.defaultChatSite), n.systemPrompt = trimSystemPrompt(patch.systemPrompt), n.updatedAt = now;
    const s = n.defaultModelSource !== "external" && n.defaultChatSite === "chatgpt" ? validateGptUrl(patch.chatGptGptsUrl) : void 0;
    s ? n.chatGptGptsUrl = s : delete n.chatGptGptsUrl;
    const c = n.defaultModelSource !== "external" && n.defaultChatSite === "grok" ? validateProjectUrl(patch.grokProjectUrl) : void 0;
    c ? n.grokProjectUrl = c : delete n.grokProjectUrl;
    const i = (a = patch.description) == null ? void 0 : a.trim();
    return i ? n.description = i : delete n.description, n;
}
function deleteRoleTemplate(store, templateId) {
    if (getRoleTemplateUsage(store, templateId).usedByChatIds.length > 0) throw new Error("該人員庫人員已被群聊使用，不能刪除");
    delete store.roleTemplatesById[templateId], store.roleTemplateOrder = store.roleTemplateOrder.filter((o)=>o !== templateId);
}
function getRoleTemplateUsage(e, t) {
    const r = [], o = new Set;
    for (const n of Object.values(e.rolesById))n.templateId === t && (r.push(n.id), o.add(n.chatId));
    return {
        usedByRoleIds: r,
        usedByChatIds: [
            ...o
        ]
    };
}
