// Group membership is independent of the optional saved role templates.
function resolveAgent(store, source, site, externalId) {
    if (source === "external") {
        return { modelSource: source, externalModelId: requireExternalModelId(store, externalId) };
    }
    return { modelSource: source ?? "site", chatSite: site ?? store.settings.defaultChatSite };
}

function setRoleField(role, field, value) {
    if (value) role[field] = value;
    else delete role[field];
}

function buildGroupRole(store, chat, input, existingRoles, now) {
    const template = input.templateId ? getRoleTemplateById(store, input.templateId) : undefined;
    if (input.templateId && !template) throw new Error("找不到人員庫人員：" + input.templateId);
    const name = assertValidRoleName(input.name ?? template?.name ?? "");
    if (chat.myName?.toLowerCase() === name.toLowerCase()) throw Error("這是你的群暱稱，請改用其他名稱");
    const agent = resolveAgent(store, input.modelSource ?? template?.defaultModelSource,
        input.chatSite ?? template?.defaultChatSite, input.externalModelId ?? template?.defaultExternalModelId);
    assertUniqueRoleModelIdentity(name, agent.modelSource, agent.chatSite, agent.externalModelId,
        existingRoles, store.settings.defaultChatSite);

    const role = {
        chatId: chat.id, ...agent, name,
        status: agent.modelSource === "external" ? "ready" : "pending",
        contextCursor: 0, createdAt: now, updatedAt: now
    };
    setRoleField(role, "templateId", input.templateId);
    setRoleField(role, "createdBy", input.createdBy);
    setRoleField(role, "description", (input.description ?? template?.description)?.trim());
    setRoleField(role, "systemPrompt", trimSystemPrompt(input.systemPrompt ?? template?.systemPrompt));
    setRoleField(role, "avatarColor", input.avatarColor?.trim());
    if (agent.chatSite === "chatgpt") {
        setRoleField(role, "chatGptGptsUrl", validateGptUrl(input.chatGptGptsUrl ?? template?.chatGptGptsUrl));
    }
    if (agent.chatSite === "grok") {
        setRoleField(role, "grokProjectUrl", validateProjectUrl(input.grokProjectUrl ?? template?.grokProjectUrl));
    }
    return role;
}

// Validate the entire batch, including generated ids, before changing either index.
function addGroupMembers(store, chatId, inputs, idFactory, now) {
    if (!inputs.length) throw new Error("添加人員列表不能為空");
    const chat = store.chatsById[chatId];
    if (!chat) throw new Error("找不到群聊：" + chatId);
    if (chat.directKey && (chat.roleIds.length || inputs.length !== 1)) throw Error("私聊僅限一位聯絡人");
    const members = getChatRoles(store, chat);
    const pending = inputs.map(input => {
        const role = buildGroupRole(store, chat, input, members, now);
        const id = idFactory();
        if (!id || id in store.rolesById || members.some(member => member.id === id)) {
            throw new Error("成員識別碼無效或重複");
        }
        role.id = id;
        members.push(role);
        return role;
    });
    for (const role of pending) {
        store.rolesById[role.id] = role;
        chat.roleIds.push(role.id);
    }
    chat.updatedAt = now;
    return pending;
}

function createGroupRole(store, input, roleId, now) {
    return addGroupMembers(store, input.chatId, [input], () => roleId, now)[0];
}

function createGroupRolesBatch(store, chatId, items, idFactory, now) {
    const inputs = items.map((item, index) => {
        const { modelSource, chatSite, externalModelId, avatarColor } = item;
        if (item.source === "library" && item.roleTemplateId) {
            return { templateId: item.roleTemplateId, modelSource, chatSite, externalModelId, avatarColor };
        }
        if (item.source === "temporary") {
            const { name, createdBy, description, systemPrompt } = item;
            return { name, createdBy, description, systemPrompt, modelSource, chatSite, externalModelId, avatarColor };
        }
        throw new Error("第 " + (index + 1) + " 個添加項無效");
    });
    return addGroupMembers(store, chatId, inputs, idFactory, now);
}

function resetRoleConversation(role, agent) {
    role.modelSource = agent.modelSource;
    setRoleField(role, "chatSite", agent.chatSite);
    setRoleField(role, "externalModelId", agent.externalModelId);
    role.contextCursor = 0;
    role.status = "pending";
    delete role.geminiConversationId;
    delete role.geminiConversationUrl;
    delete role.lastPromptMessageId;
    delete role.lastReplyAt;
    if (agent.chatSite !== "chatgpt") delete role.chatGptGptsUrl;
    if (agent.chatSite !== "grok") delete role.grokProjectUrl;
}

function updateGroupRole(store, roleId, patch, now) {
    const role = store.rolesById[roleId];
    if (!role) throw new Error("找不到人員：" + roleId);
    const chat = store.chatsById[role.chatId];
    if (!chat) throw new Error("找不到群聊：" + role.chatId);
    const name = patch.name === undefined ? role.name : assertValidRoleName(patch.name);
    if (chat.myName?.toLowerCase() === name.toLowerCase()) throw Error("這是你的群暱稱，請改用其他名稱");
    const agent = resolveAgent(store, patch.modelSource ?? role.modelSource,
        patch.chatSite ?? role.chatSite, patch.externalModelId ?? role.externalModelId);
    const changeAgent = patch.modelSource !== undefined || patch.chatSite !== undefined || patch.externalModelId !== undefined;
    if (patch.name !== undefined || changeAgent) {
        assertUniqueRoleModelIdentity(name, agent.modelSource, agent.chatSite, agent.externalModelId,
            getChatRoles(store, chat), store.settings.defaultChatSite, roleId);
    }

    // Keep references held by the running chat valid. Commit only after all fields pass.
    const next = { ...role, name, updatedAt: now };
    if (patch.description !== undefined) setRoleField(next, "description", patch.description.trim());
    if (patch.systemPrompt !== undefined) {
        if (!["orchestration-auto", "orchestration-template"].includes(role.createdBy)) {
            throw new Error("群聊內人員人設不可編輯");
        }
        setRoleField(next, "systemPrompt", trimSystemPrompt(patch.systemPrompt));
    }
    if (changeAgent) resetRoleConversation(next, agent);
    if (patch.chatGptGptsUrl !== undefined) {
        const url = validateGptUrl(patch.chatGptGptsUrl);
        setRoleField(next, "chatGptGptsUrl", agent.chatSite === "chatgpt" && url);
    }
    if (patch.grokProjectUrl !== undefined) {
        const url = validateProjectUrl(patch.grokProjectUrl);
        setRoleField(next, "grokProjectUrl", agent.chatSite === "grok" && url);
    }
    if (patch.avatarColor !== undefined) setRoleField(next, "avatarColor", patch.avatarColor.trim());
    for (const key of Object.keys(role)) if (!Object.hasOwn(next, key)) delete role[key];
    if (chat.directKey && (role.modelSource!==agent.modelSource || role.chatSite!==agent.chatSite || role.externalModelId!==agent.externalModelId)) throw Error("無法更換私聊聯絡人");
    if (chat.directKey) chat.name = name;
    Object.assign(role, next);
    chat.updatedAt = now;
    return role;
}

function deleteGroupRole(store, roleId, now) {
    const role = store.rolesById[roleId];
    if (!role) return;
    const chat = store.chatsById[role.chatId];
    if (chat?.directKey) throw Error("請直接刪除私聊");
    if (chat) {
        chat.roleIds = chat.roleIds.filter(id => id !== roleId);
        chat.updatedAt = now;
    }
    delete store.rolesById[roleId];
}
