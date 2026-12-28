function otQuietToken(attempt) {
    if (typeof attempt !== 'string' || !attempt) return '';
    const suffix = attempt.replace(/[^a-z0-9]/gi, '').slice(-14);
    return suffix ? 'OTQUIET' + suffix.toUpperCase() : '';
}
function otAllowSilence(prompt, attempt, language) {
    const marker = otQuietToken(attempt);
    if (!marker) return prompt;
    return prompt + '\n\n' + (language === 'en' ? 'If no reply is needed on this turn, even for a direct mention or an assigned task, output only ' + marker + ' with no other text or formatting. Otherwise answer normally without the marker.' : '這一輪若你認為不必回覆，即使被點名或指派任務，也可以閉言。閉言時只輸出 ' + marker + '，不要加標點、格式或說明。正常回覆時請勿包含此標記。');
}
function otQuietMatch(content, attempt) {
    const marker = otQuietToken(attempt);
    return !!marker && typeof content === 'string' && content.trim() === marker;
}
function otFinishQuiet(e, store, chat, role, promptId, now) {
    const prompt = store.messagesById[promptId];
    if (prompt?.deliveryStatus?.[role.id]) {
        prompt.deliveryStatus[role.id] = 'received';
        refreshDeliveryStatus(prompt);
    }
    role.status = 'ready';
    role.updatedAt = now;
    delete role.lastPromptMessageId;
    delete role.replyAttemptId;
    chat.status = e.getChatStatusFromRoles(store, chat);
    chat.updatedAt = now;
    return {
        ignored: false,
        quiet: true
    };
}
function otQuietReview(store, chat, run, stage, roleRun, at) {
    roleRun.status = 'skipped';
    stage.status = 'skipped';
    stage.completedAt = at;
    run.status = 'stopped';
    run.completedAt = at;
    for (const other of run.stageRuns){
        if (other.status !== 'pending' && other.status !== 'running') continue;
        other.status = 'skipped';
        other.completedAt = at;
        for (const entry of Object.values(other.roleRuns)){
            if (entry.status === 'pending' || entry.status === 'running') {
                entry.status = 'skipped';
                entry.completedAt = at;
            }
        }
    }
    delete store.activeOrchestrationRunIdByChatId[chat.id];
    chat.updatedAt = at;
    return {
        next: false
    };
}
function buildRoleDeliveryPlan(input) {
    const t = countLocalRoleHistory(input.messages, input.role, input.userMessage.id), r = shouldIncludePersona(input.role, t), n = input.newId("attempt"), o = getResponseInstruction(input.userMessage,input.store.settings.language), a = contextCharBudgetForRole(input.store, input.role);
    if (rr(input.role)) {
        const l = requireExternalModelForRole(input.store, input.role), u = buildExternalPrompt(input.store, input.chat, input.role, input.userMessage, input.roles, {
            responseInstruction: o,
            maxContextChars: a
        });
        return u.memoryPatch && applyExternalMemoryPatch(input.store, u.memoryPatch, input.timestamp), {
            includesPersona: r,
            roleHistoryCount: t,
            replyAttemptId: n,
            externalDelivery: {
                roleId: input.role.id,
                chatId: input.chat.id,
                messageId: input.userMessage.id,
                replyAttemptId: n,
                model: l,
                prompt: stPrompt(input, n, u.content, null, null, true)
            }
        };
    }
    const s = input.runtimeFrames.getByRole(input.chat.id, input.role.id);
    if (!(s != null && s.ready)) throw new Error("人員 iframe 尚未就緒，請先恢復人員");
    const i = buildUnsyncedContext(input.chat, input.role, input.messages, input.userMessage, a, input.store.settings.language), c = buildGroupPrompt({
        chat: input.chat,
        role: input.role,
        userMessage: input.userMessage,
        roles: input.roles,
        unsyncedContext: i,
        reference: input.reference,
        includePersona: r,
        responseInstruction: o,
        language: input.store.settings.language
    });
    return {
        includesPersona: r,
        roleHistoryCount: t,
        replyAttemptId: n,
        delivery: {
            roleId: input.role.id,
            chatSite: input.role.chatSite ?? input.store.settings.defaultChatSite,
            tabId: s.tabId,
            frameId: s.frameId,
            message: {
                type: "TEAM_SEND_PROMPT",
                chatId: input.chat.id,
                roleId: input.role.id,
                messageId: input.userMessage.id,
                replyAttemptId: n,
                content: stPrompt(input, n, c, i, s),
                includesPersona: r
            }
        }
    };
}
function rr(e) {
    return e.modelSource === "external";
}
function bf(e, t) {
    if (!(!rr(t) || !t.externalModelId)) return e.settings.externalModelsById[t.externalModelId];
}
function requireExternalModelForRole(e, t) {
    const r = bf(e, t);
    if (!r) throw new Error(`找不到外部智能體：${t.externalModelId ?? t.name}`);
    return r;
}
function applyExternalMemoryPatch(store, patch, timestamp) {
    if (patch.scope === "chat") {
        store.externalChatMemoriesById ?? (store.externalChatMemoriesById = {}), store.externalChatMemoriesById[patch.id] = {
            chatId: patch.id,
            summary: patch.summary,
            summarizedThroughSeq: patch.summarizedThroughSeq,
            updatedAt: timestamp
        };
        return;
    }
    store.externalRoleMemoriesById ?? (store.externalRoleMemoriesById = {}), store.externalRoleMemoriesById[patch.id] = {
        roleId: patch.id,
        summary: patch.summary,
        summarizedThroughSeq: patch.summarizedThroughSeq,
        updatedAt: timestamp
    };
}
function shouldIncludePersona(role, historyCount) {
    return !isCustomGpt(role) && historyCount === 0;
}
function countLocalRoleHistory(e, t, r) {
    return e.filter((n)=>n.id !== r && isRoleHistoryMessage(n, t.id)).length;
}
function isRoleHistoryMessage(message, roleId) {
    var n;
    if (message.type !== "user" || !Array.isArray(message.targetRoleIds) || !message.targetRoleIds.includes(roleId)) return !1;
    const r = (n = message.deliveryStatus) == null ? void 0 : n[roleId];
    return r === "sent" || r === "received";
}
function getResponseInstruction(message, language) {
    return message.orchestrationKind === "review" ? If(language) : undefined;
}

