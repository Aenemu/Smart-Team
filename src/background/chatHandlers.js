function openDirect(store, key, deps) {
    const old = Object.values(store.chatsById).find(c=>c.directKey===key);
    if (old) {
        store.currentChatId = old.id;
        markChatRead(store, old);
        return old;
    }
    const sites = {chatgpt:'ChatGPT',claude:'Claude',gemini:'Gemini',grok:'Grok',deepseek:'DeepSeek'};
    const id = key.slice(key.indexOf(':')+1);
    const external = key.startsWith('external:') && store.settings.externalModelsById?.[id];
    if (!external && (key !== 'site:'+id || !Object.hasOwn(sites,id))) throw Error('找不到聯絡人');
    const agent = external ? {modelSource:'external',externalModelId:id} : {modelSource:'site',chatSite:id};
    const existing = Object.values(store.rolesById).find(r=> external ? r.externalModelId===id :
        r.chatSite===id && !r.chatGptGptsUrl && !r.grokProjectUrl);
    const name = existing?.name || (external ? external.name : sites[id]);
    const chat = createChat(store,{name,mode:'collaborative'},deps);
    Object.assign(chat,{directKey:key,autoChat:false,pollOrder:false,randomReplies:false,supplementReplies:false});
    const role = createGroupRole(store,{chatId:chat.id,...agent,name},deps.newId('role'),deps.now());
    chat.status = role.status==='ready'?'ready':'initializing';
    return chat;
}
function createChatHandlers(deps) {
    return [
        {
            type: "GROUP_CHAT_CREATE",
            handler: async (l)=>{
                const { store: u, result: p } = await mutateStore((d)=>l.direct ? openDirect(d,l.direct,deps) : createChat(d, l, deps));
                return await deps.broadcastStoreUpdated(u), {
                    ok: !0,
                    chat: p,
                    store: u
                };
            }
        },
        {
            type: "GROUP_CHAT_DUPLICATE",
            handler: async (l)=>{
                const { store: u, result: p } = await mutateStore((d)=>duplicateChat(d, l.chatId, deps));
                return deps.log.info("chat-duplicate:stored", {
                    sourceChatId: l.chatId,
                    chatId: p.chat.id,
                    roleCount: p.roles.length
                }), await deps.broadcastStoreUpdated(u), {
                    ok: !0,
                    chat: p.chat,
                    roles: p.roles,
                    store: u
                };
            }
        },
        {
            type: "GROUP_CHAT_SWITCH",
            handler: async (l, u)=>{
                const view = l.pageView && await switchStoredChat(l.chatId,markChatRead,deps.now);
                if (view) {
                    await deps.broadcastStoreUpdated(view,Yt(l,u));
                    return {ok:true,store:view};
                }
                const { store: p } = await mutateStore((d)=>{
                    const v = requireStoredChat(d, l.chatId);
                    d.currentChatId = v.id, markChatRead(d, v), v.updatedAt = deps.now();
                });
                return await deps.broadcastStoreUpdated(p, Yt(l, u)), {
                    ok: !0,
                    store: p
                };
            }
        },
        {
            type: "GROUP_CHAT_UPDATE",
            handler: async (l)=>{
                const u = isRecord(l.patch) ? l.patch : l, p = deps.now(), { store: d, result: v } = await mutateStore((w)=>{
                    const b = requireStoredChat(w, l.chatId), R = [];
                    if (typeof u.myName === "string") {
                        if (b.directKey) throw Error("請在群聊設定群暱稱");
                        const name = u.myName.trim();
                        if (name) {
                            assertValidRoleName(name);
                            if (/[<>＠]/.test(name) || /^(所有人|編排|编排|orchestration)$/i.test(name)) throw Error("請換一個群暱稱");
                            if (getChatRoles(w,b).some(r=>r.name.toLowerCase()===name.toLowerCase())) throw Error("本群已有同名成員");
                            b.myName = name;
                        } else delete b.myName;
                        R.push("myName");
                    }
                    if (u.name !== void 0) {
                        const h = Zn(u.name, "群聊名稱不能為空");
                        b.name = h, R.push("name");
                    }
                    if (u.description !== void 0) {
                        const h = readOptionalString(u.description);
                        h ? b.description = h : delete b.description, R.push("description");
                    }
                    return b.requireManualMention = false, b.updatedAt = p, {
                        chat: b,
                        patchKeys: R
                    };
                });
                return deps.log.info("chat-update:stored", {
                    chatId: v.chat.id,
                    patchKeys: v.patchKeys
                }), await deps.broadcastStoreUpdated(d), {
                    ok: !0,
                    chat: v.chat,
                    store: d
                };
            }
        },
        {
            type: "GROUP_CHAT_DELETE",
            handler: async (l)=>{
                var v;
                const u = Zn(l.chatId, "缺少群聊 ID"), { store: p, result: d } = await mutateStore((w)=>{
                    var y, m;
                    const b = requireStoredChat(w, u), R = [
                        ...b.roleIds
                    ], h = [
                        ...b.messageIds
                    ];
                    for (const _ of R)delete w.rolesById[_], deps.runtimeFrames.removeRole(b.id, _);
                    for (const _ of h)delete w.messagesById[_];
                    return w.chatOrder = w.chatOrder.filter((_)=>_ !== b.id), delete w.chatsById[b.id], w.currentChatId === b.id && (w.currentChatId = w.chatOrder[0]), (y = w.viewState) != null && y.chatReadSeqById && delete w.viewState.chatReadSeqById[b.id], (m = w.viewState) != null && m.chatHasNewMessageById && delete w.viewState.chatHasNewMessageById[b.id], {
                        chatId: b.id,
                        roleIds: R,
                        messageIds: h
                    };
                });
                try {
                    await ((v = deps.imageAttachments) == null ? void 0 : v.deleteByChatId(d.chatId));
                } catch (w) {
                    deps.log.warn("chat-delete:image-cleanup-failed", {
                        chatId: d.chatId,
                        error: w instanceof Error ? w.message : String(w)
                    });
                }
                return deps.log.info("chat-delete:stored", {
                    chatId: d.chatId,
                    roleCount: d.roleIds.length,
                    messageCount: d.messageIds.length
                }), await deps.broadcastStoreUpdated(p), {
                    ok: !0,
                    chatId: d.chatId,
                    store: p
                };
            }
        },
        {
            type: "GROUP_CHAT_CLEAR_MESSAGES",
            handler: async (l)=>{
                var w;
                const u = Zn(l.chatId, "缺少群聊 ID"), p = deps.now(), { store: d, result: v } = await mutateStore((b)=>{
                    const R = requireStoredChat(b, u), h = [
                        ...R.roleIds
                    ], y = [
                        ...R.messageIds
                    ];
                    for (const m of y)delete b.messagesById[m];
                    R.messageIds = [], R.nextMessageSeq = 1, R.updatedAt = p;
                    delete R.stLocalNotices; delete R.stQuiet; delete R.stQuietSeq; delete R.otWave;
                    for (const m of h){
                        const _ = b.rolesById[m];
                        _ && (deps.runtimeFrames.removeRole(R.id, _.id), _.status = "loading", _.contextCursor = 0, delete _.stSession, delete _.stPending, delete _.stQuietSeen, _.updatedAt = p, delete _.geminiConversationId, delete _.geminiConversationUrl, delete _.lastPromptMessageId, delete _.replyAttemptId);
                    }
                    return R.status = h.length > 0 ? "initializing" : "draft", markChatRead(b, R), {
                        chatId: R.id,
                        roleIds: h,
                        messageIds: y
                    };
                });
                try {
                    await ((w = deps.imageAttachments) == null ? void 0 : w.deleteByMessageIds(v.messageIds));
                } catch (b) {
                    deps.log.warn("chat-clear-messages:image-cleanup-failed", {
                        chatId: v.chatId,
                        error: b instanceof Error ? b.message : String(b)
                    });
                }
                return deps.log.info("chat-clear-messages:stored", {
                    chatId: v.chatId,
                    roleCount: v.roleIds.length,
                    messageCount: v.messageIds.length
                }), await deps.broadcastStoreUpdated(d), {
                    ok: !0,
                    chatId: v.chatId,
                    store: d
                };
            }
        },
        {
            type: "GROUP_CHAT_CLOSE",
            handler: async (l)=>{
                const u = Zn(l.chatId, "缺少群聊 ID"), p = deps.now(), { store: d, result: v } = await mutateStore((w)=>{
                    const b = requireStoredChat(w, u), R = [
                        ...b.roleIds
                    ];
                    for (const h of R){
                        const y = w.rolesById[h];
                        y && (deps.runtimeFrames.removeRole(b.id, y.id), y.status !== "thinking" && (y.status = "loading"), y.updatedAt = p);
                    }
                    return b.status = deps.getChatStatusFromRoles(w, b), b.updatedAt = p, {
                        chatId: b.id,
                        roleIds: R
                    };
                });
                return deps.log.info("chat-close:stored", {
                    chatId: v.chatId,
                    roleCount: v.roleIds.length
                }), await deps.broadcastStoreUpdated(d), {
                    ok: !0,
                    chatId: v.chatId,
                    store: d
                };
            }
        },
        {
            type: "GROUP_CHAT_MARK_READ",
            handler: async (l)=>{
                const { store: u } = await mutateStore((p)=>{
                    const d = requireStoredChat(p, l.chatId);
                    markChatRead(p, d);
                });
                return await deps.broadcastStoreUpdated(u), {
                    ok: !0,
                    store: u
                };
            }
        }
    ];
}
function createChat(store, message, deps) {
    const n = deps.now(), o = typeof message.name == "string" && message.name.trim() ? message.name.trim() : "新群聊", a = readOptionalString(message.description), s = {
        id: deps.newId("chat"),
        name: o,
        ...a ? {
            description: a
        } : {},
        mode: qm(message.mode, store.settings.defaultMode),
        roleIds: [],
        messageIds: [],
        nextMessageSeq: 1,
        status: "initializing",
        requireManualMention: false,
        randomReplies: true,
        supplementReplies: true,
        autoChat: true,
        createdAt: n,
        updatedAt: n
    };
    store.chatsById[s.id] = s, store.chatOrder.unshift(s.id), store.currentChatId = s.id;
    const i = [], c = Array.isArray(message.roles) ? message.roles : [];
    for (const l of c){
        if (!isRecord(l)) continue;
        const u = createGroupRole(store, {
            chatId: s.id,
            templateId: readOptionalString(l.roleTemplateId) ?? readOptionalString(l.templateId),
            name: readOptionalString(l.name),
            description: readOptionalString(l.description),
            systemPrompt: readOptionalString(l.systemPrompt)
        }, deps.newId("role"), n);
        i.push(u);
    }
    return appendWelcomeMessage(store, s, i[0], readOptionalString(message.welcomeMessage), deps, n), s.status = s.roleIds.length > 0 ? "initializing" : "draft", s;
}
function appendWelcomeMessage(store, chat, role, n, deps, timestamp) {
    if (!n) return;
    const s = {
        id: deps.newId("msg"),
        chatId: chat.id,
        seq: chat.nextMessageSeq,
        type: role ? "assistant" : "system",
        content: n,
        contentFormat: "markdown",
        ...role ? {
            roleId: role.id,
            roleName: role.name
        } : {},
        createdAt: timestamp,
        status: "received"
    };
    store.messagesById[s.id] = s, chat.messageIds.push(s.id), chat.nextMessageSeq += 1, markChatRead(store, chat);
}
function duplicateChat(store, sourceChatId, deps) {
    const n = deps.now(), o = requireStoredChat(store, sourceChatId), a = {
        id: deps.newId("chat"),
        name: duplicatedChatName(store, o.name),
        ...o.description ? {
            description: o.description
        } : {},
        mode: "collaborative",
        roleIds: [],
        messageIds: [],
        nextMessageSeq: 1,
        status: o.roleIds.length > 0 ? "initializing" : "draft",
        requireManualMention: false,
        randomReplies: true,
        supplementReplies: true,
        autoChat: true,
        createdAt: n,
        updatedAt: n
    }, s = [], i = new Map;
    store.chatsById[a.id] = a, store.chatOrder.unshift(a.id), store.currentChatId = a.id;
    for (const l of o.roleIds){
        const u = store.rolesById[l];
        if (!u) continue;
        const p = u.templateId ? store.roleTemplatesById[u.templateId] : void 0, d = u.modelSource ?? (p == null ? void 0 : p.defaultModelSource) ?? "site", v = d === "external" ? void 0 : u.chatSite ?? (p == null ? void 0 : p.defaultChatSite) ?? store.settings.defaultChatSite, w = d === "external" ? u.externalModelId ?? (p == null ? void 0 : p.defaultExternalModelId) : void 0, b = {
            id: deps.newId("role"),
            chatId: a.id,
            ...u.templateId ? {
                templateId: u.templateId
            } : {},
            name: u.name,
            ...u.description ? {
                description: u.description
            } : {},
            ...u.systemPrompt ? {
                systemPrompt: u.systemPrompt
            } : {},
            ...u.avatarColor ? {
                avatarColor: u.avatarColor
            } : {},
            modelSource: d,
            ...v ? {
                chatSite: v
            } : {},
            ...w ? {
                externalModelId: w
            } : {},
            status: "pending",
            contextCursor: 0,
            createdAt: n,
            updatedAt: n
        };
        if (s.some((member)=>member.modelSource === d && (d === "external" ? member.externalModelId === w : member.chatSite === v))) throw new Error("此舊群聊含有重複智能體，請先處理重複成員後再複製。");
        store.rolesById[b.id] = b, a.roleIds.push(b.id), s.push(b), i.set(u.id, b.id);
    }
    const c = store.orchestrationFlowOrderByChatId[o.id] ?? [];
    if (c.length > 0) {
        const l = [];
        for (const u of c){
            const p = store.orchestrationFlowsById[u];
            if (!p) continue;
            const d = deps.newId("flow"), v = duplicateOrchestrationFlow(p, d, a.id, i, n);
            store.orchestrationFlowsById[d] = v, l.push(d);
        }
        store.orchestrationFlowOrderByChatId[a.id] = l;
    }
    return {
        chat: a,
        roles: s
    };
}
function duplicateOrchestrationFlow(sourceFlow, flowId, r, roleIdMap, timestamp) {
    return {
        ...sourceFlow,
        id: flowId,
        chatId: r,
        stages: sourceFlow.stages.map((a)=>duplicateOrchestrationStage(a, roleIdMap)),
        ...sourceFlow.graph ? {
            graph: {
                stageNodes: sourceFlow.graph.stageNodes.map((a)=>duplicateOrchestrationStage(a, roleIdMap)),
                edges: sourceFlow.graph.edges.map((a)=>({
                        ...a,
                        ...a.vertices ? {
                            vertices: a.vertices.map((s)=>({
                                    ...s
                                }))
                        } : {}
                    }))
            }
        } : {},
        ...sourceFlow.autoPlanHistory ? {
            autoPlanHistory: sourceFlow.autoPlanHistory.map((a)=>({
                    ...a
                }))
        } : {},
        createdAt: timestamp,
        updatedAt: timestamp
    };
}
function duplicateOrchestrationStage(stage, roleIdMap) {
    return {
        ...stage,
        ...stage.position ? {
            position: {
                ...stage.position
            }
        } : {},
        roleIds: stage.roleIds.map((r)=>roleIdMap.get(r) ?? r),
        ...stage.review ? {
            review: {
                ...stage.review,
                reviewerRoleIds: stage.review.reviewerRoleIds.map((r)=>roleIdMap.get(r) ?? r)
            }
        } : {}
    };
}
function duplicatedChatName(store, sourceName) {
    const r = `${sourceName} 副本`, n = new Set(store.chatOrder.map((a)=>{
        var s;
        return (s = store.chatsById[a]) == null ? void 0 : s.name;
    }).filter(Boolean));
    if (!n.has(r)) return r;
    let o = 2;
    for(; n.has(`${r} ${o}`);)o += 1;
    return `${r} ${o}`;
}
function markChatRead(store, chat) {
    var r, n;
    store.viewState ?? (store.viewState = {
        chatReadSeqById: {},
        chatHasNewMessageById: {}
    }), (r = store.viewState).chatReadSeqById ?? (r.chatReadSeqById = {}), (n = store.viewState).chatHasNewMessageById ?? (n.chatHasNewMessageById = {}), store.viewState.chatReadSeqById[chat.id] = chat.nextMessageSeq - 1, delete store.viewState.chatHasNewMessageById[chat.id];
}
function qm() {
    return "collaborative";
}
function readOptionalString(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function Zn(e, t) {
    const r = readOptionalString(e);
    if (!r) throw new Error(t);
    return r;
}
function isRecord(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}
function Zm(e) {
    switch(e){
        case "opening":
        case "offline":
            return "loading";
        case "sending":
        case "generating":
            return "thinking";
        case "stopped":
            return "stopped";
        case "online":
        case "idle":
            return "ready";
        case "error":
            return "error";
        default:
            return;
    }
}

