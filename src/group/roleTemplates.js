function assertValidRoleName(e, t, r) {
    const o = e.trim(), n = t.filter((c)=>c.id !== r).map((c)=>c.name), s = Vr(o, n);
    if (s) throw new Error(s);
    return o;
}
function createRoleTemplate(store, input, r, now) {
    var u;
    const n = assertValidRoleName(input.name, []), s = be(input.systemPrompt), c = input.defaultModelSource === "external" ? "external" : "site", i = c === "site" ? input.defaultChatSite ?? store.settings.defaultChatSite : void 0, a = {
        id: r,
        type: "custom",
        name: n,
        defaultModelSource: c,
        systemPrompt: s,
        createdAt: now,
        updatedAt: now
    };
    i && (a.defaultChatSite = i), c === "external" && (a.defaultExternalModelId = requireExternalModelId(store, input.defaultExternalModelId));
    const d = i === "chatgpt" ? J(input.chatGptGptsUrl) : void 0;
    d && (a.chatGptGptsUrl = d);
    const m = i === "grok" ? Y(input.grokProjectUrl) : void 0;
    m && (a.grokProjectUrl = m);
    const y = (u = input.description) == null ? void 0 : u.trim();
    return y && (a.description = y), store.roleTemplatesById[r] = a, store.roleTemplateOrder.includes(r) || store.roleTemplateOrder.push(r), a;
}
function getCustomRoleTemplates(e) {
    return e.roleTemplateOrder.map((t)=>e.roleTemplatesById[t]).filter((t)=>!!t && t.type !== "builtin");
}
function listRoleTemplates(e) {
    return [
        ...ht,
        ...getCustomRoleTemplates(e)
    ];
}
function getRoleTemplateById(e, t) {
    return Fr(t) ?? e.roleTemplatesById[t];
}
function updateRoleTemplate(store, templateId, patch, now) {
    var a;
    if (ft(templateId)) throw new Error("系統內置人員不能編輯");
    const n = store.roleTemplatesById[templateId];
    if (!n) throw new Error(`找不到人員庫人員：${templateId}`);
    n.name = assertValidRoleName(patch.name, []), n.defaultModelSource = patch.defaultModelSource === "external" ? "external" : "site", n.defaultModelSource === "external" ? (n.defaultExternalModelId = requireExternalModelId(store, patch.defaultExternalModelId), delete n.defaultChatSite) : (delete n.defaultExternalModelId, n.defaultChatSite = patch.defaultChatSite ?? n.defaultChatSite ?? store.settings.defaultChatSite), n.systemPrompt = be(patch.systemPrompt), n.updatedAt = now;
    const s = n.defaultModelSource !== "external" && n.defaultChatSite === "chatgpt" ? J(patch.chatGptGptsUrl) : void 0;
    s ? n.chatGptGptsUrl = s : delete n.chatGptGptsUrl;
    const c = n.defaultModelSource !== "external" && n.defaultChatSite === "grok" ? Y(patch.grokProjectUrl) : void 0;
    c ? n.grokProjectUrl = c : delete n.grokProjectUrl;
    const i = (a = patch.description) == null ? void 0 : a.trim();
    return i ? n.description = i : delete n.description, n;
}
function deleteRoleTemplate(store, templateId) {
    if (ft(templateId)) throw new Error("系統內置人員不能刪除");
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
function createGroupRole(store, input, r, now) {
    var S, E, M;
    const n = store.chatsById[input.chatId];
    if (!n) throw new Error(`找不到群聊：${input.chatId}`);
    const s = input.templateId ? getLocalizedRoleTemplateById(store, input.templateId) : void 0;
    if (input.templateId && !s) throw new Error(`找不到人員庫人員：${input.templateId}`);
    const c = assertValidRoleName(input.name ?? (s == null ? void 0 : s.name) ?? "", []), i = input.modelSource ?? (s == null ? void 0 : s.defaultModelSource) ?? "site", a = i === "external" ? requireExternalModelId(store, input.externalModelId ?? (s == null ? void 0 : s.defaultExternalModelId)) : void 0, d = i === "external" ? void 0 : input.chatSite ?? (s == null ? void 0 : s.defaultChatSite) ?? store.settings.defaultChatSite;
    assertUniqueRoleModelIdentity(c, i, d, a, Oe(store, n), store.settings.defaultChatSite);
    const m = {
        id: r,
        chatId: input.chatId,
        modelSource: i,
        name: c,
        status: i === "external" ? "ready" : "pending",
        contextCursor: 0,
        createdAt: now,
        updatedAt: now
    };
    d && (m.chatSite = d), a && (m.externalModelId = a), input.templateId && (m.templateId = input.templateId), input.createdBy && (m.createdBy = input.createdBy);
    const y = i !== "external" && d === "chatgpt" ? J(input.chatGptGptsUrl ?? (s == null ? void 0 : s.chatGptGptsUrl)) : void 0;
    y && (m.chatGptGptsUrl = y);
    const u = i !== "external" && d === "grok" ? Y(input.grokProjectUrl ?? (s == null ? void 0 : s.grokProjectUrl)) : void 0;
    u && (m.grokProjectUrl = u);
    const g = (S = input.description ?? (s == null ? void 0 : s.description)) == null ? void 0 : S.trim();
    g && (m.description = g);
    const P = (E = input.systemPrompt ?? (s == null ? void 0 : s.systemPrompt)) == null ? void 0 : E.trim();
    P && (m.systemPrompt = P);
    const f = (M = input.avatarColor) == null ? void 0 : M.trim();
    return f && (m.avatarColor = f), store.rolesById[r] = m, n.roleIds.push(r), n.updatedAt = now, m;
}
function updateGroupRole(store, roleId, patch, now) {
    const n = store.rolesById[roleId];
    if (!n) throw new Error(`找不到人員：${roleId}`);
    const s = store.chatsById[n.chatId];
    if (!s) throw new Error(`找不到群聊：${n.chatId}`);
    const c = patch.name !== void 0 ? assertValidRoleName(patch.name, []) : n.name, i = patch.modelSource ?? n.modelSource ?? "site", a = i === "external" ? requireExternalModelId(store, patch.externalModelId ?? n.externalModelId) : void 0, d = i === "external" ? void 0 : patch.chatSite ?? n.chatSite ?? store.settings.defaultChatSite;
    if ((patch.name !== void 0 || patch.modelSource !== void 0 || patch.externalModelId !== void 0 || patch.chatSite !== void 0) && assertUniqueRoleModelIdentity(c, i, d, a, Oe(store, s), store.settings.defaultChatSite, roleId), patch.name !== void 0 && (n.name = c), patch.description !== void 0) {
        const m = patch.description.trim();
        m ? n.description = m : delete n.description;
    }
    if (patch.systemPrompt !== void 0) {
        if (n.createdBy !== "orchestration-auto" && n.createdBy !== "orchestration-template") throw new Error("群聊內人員人設不可編輯");
        const m = be(patch.systemPrompt);
        m ? n.systemPrompt = m : delete n.systemPrompt;
    }
    if ((patch.modelSource !== void 0 || patch.externalModelId !== void 0 || patch.chatSite !== void 0) && (n.modelSource = i, d ? n.chatSite = d : delete n.chatSite, a ? n.externalModelId = a : delete n.externalModelId, n.contextCursor = 0, n.status = "pending", delete n.geminiConversationId, delete n.geminiConversationUrl, d !== "chatgpt" && delete n.chatGptGptsUrl, d !== "grok" && delete n.grokProjectUrl, delete n.lastPromptMessageId, delete n.lastReplyAt), patch.chatGptGptsUrl !== void 0) {
        const m = J(patch.chatGptGptsUrl);
        i !== "external" && d === "chatgpt" && m ? n.chatGptGptsUrl = m : delete n.chatGptGptsUrl;
    }
    if (patch.grokProjectUrl !== void 0) {
        const m = Y(patch.grokProjectUrl);
        i !== "external" && d === "grok" && m ? n.grokProjectUrl = m : delete n.grokProjectUrl;
    }
    if (patch.avatarColor !== void 0) {
        const m = patch.avatarColor.trim();
        m ? n.avatarColor = m : delete n.avatarColor;
    }
    return n.updatedAt = now, s.updatedAt = now, n;
}
function deleteGroupRole(e, t, r) {
    const o = e.rolesById[t];
    if (!o) return;
    const n = e.chatsById[o.chatId];
    n && (n.roleIds = n.roleIds.filter((s)=>s !== t), n.updatedAt = r), delete e.rolesById[t];
}
function createGroupRolesBatch(store, t, items, idFactory, now) {
    if (items.length === 0) throw new Error("添加人員列表不能為空");
    const s = store.chatsById[t];
    if (!s) throw new Error(`找不到群聊：${t}`);
    const c = items.map((a, d)=>prepareBatchItem(store, a, d)), i = new Set(Oe(store, s).map((a)=>j(a.name, a.modelSource ?? "site", a.chatSite ?? store.settings.defaultChatSite, a.externalModelId)));
    for (const a of c){
        const d = a.modelSource ?? "site", m = j(a.name, d, a.chatSite ?? store.settings.defaultChatSite, a.externalModelId);
        if (i.has(m)) throw new Error(Ct(a.name, d, a.chatSite ?? store.settings.defaultChatSite, a.externalModelId));
        i.add(m);
    }
    return c.map((a)=>createGroupRole(store, {
            chatId: t,
            ...a
        }, idFactory(), now));
}
function prepareBatchItem(store, item, index) {
    if (item.source === "library") {
        const o = getRoleTemplateById(store, item.roleTemplateId);
        if (!o) throw new Error(`找不到人員庫人員：${item.roleTemplateId}`);
        const n = localizeRoleTemplate(o, store.settings.language);
        return {
            templateId: item.roleTemplateId,
            modelSource: item.modelSource,
            chatSite: item.chatSite ?? n.defaultChatSite ?? store.settings.defaultChatSite,
            externalModelId: item.externalModelId ?? n.defaultExternalModelId,
            name: assertValidRoleName(n.name, []),
            description: n.description,
            systemPrompt: me(n.systemPrompt),
            avatarColor: item.avatarColor,
            chatGptGptsUrl: n.chatGptGptsUrl,
            grokProjectUrl: n.grokProjectUrl
        };
    }
    if (item.source === "temporary") return {
        modelSource: item.modelSource,
        createdBy: item.createdBy,
        chatSite: item.chatSite ?? store.settings.defaultChatSite,
        externalModelId: item.externalModelId,
        name: assertValidRoleName(item.name, []),
        description: item.description,
        systemPrompt: me(item.systemPrompt),
        avatarColor: item.avatarColor
    };
    throw new Error(`第 ${index + 1} 個添加項無效`);
}
function getLocalizedRoleTemplateById(e, t) {
    const r = getRoleTemplateById(e, t);
    return r ? localizeRoleTemplate(r, e.settings.language) : void 0;
}
function assertUniqueRoleModelIdentity(e, t, r, o, existingRoles, defaultChatSite, currentRoleId) {
    if (/^(?:all|所有人|編排|编排|orchestration)(?:$|[：:，。！？,.!?;；])/i.test(e)) throw Error("成員名稱不能與廣播或編排指令重複");
    if (existingRoles.some((role)=>role.id !== currentRoleId && role.name.toLowerCase() === e.toLowerCase())) throw Error("本群已有同名成員，請換個名稱。");
    const i = j(e, t, r ?? defaultChatSite, o);
    if (existingRoles.some((d)=>d.id !== currentRoleId && j(d.name, d.modelSource ?? "site", d.chatSite ?? defaultChatSite, d.externalModelId) === i)) throw new Error(Ct(e, t, r ?? defaultChatSite, o));
}
function j(e, t, r, o) {
    return t === "external" ? "external:" + o : "site:" + r;
}
function Ct(e, t, r, o) {
    return "每個群聊只能加入一位相同的智能體，已加入 " + (t === "external" ? o : r);
}
function requireExternalModelId(e, t) {
    const r = t == null ? void 0 : t.trim();
    if (!r || !e.settings.externalModelsById[r]) throw new Error("請選擇有效的外部智能體");
    return r;
}
function be(e) {
    return me(e);
}
function me(e) {
    return (e == null ? void 0 : e.trim()) ?? "";
}
function J(e) {
    const t = e == null ? void 0 : e.trim();
    if (!t) return;
    const r = normalizeChatGptGptsUrl(t);
    if (!r) throw new Error("GPTs 連結必須是 chatgpt.com/g/... 格式");
    return r;
}
function Y(e) {
    const t = e == null ? void 0 : e.trim();
    if (!t) return;
    const r = normalizeGrokProjectUrl(t);
    if (!r) throw new Error("Grok 項目連結必須是 grok.com/project/... 格式");
    return r;
}
function Yr(e) {
    const t = Intl.Segmenter;
    return t ? [
        ...new t(void 0, {
            granularity: "grapheme"
        }).segment(e)
    ].length : [
        ...e
    ].length;
}
function Oe(e, t) {
    return t.roleIds.map((r)=>e.rolesById[r]).filter((r)=>!!r);
}

