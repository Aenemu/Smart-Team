function createRoleHandlers(deps) {
    return [
        {
            type: "ROLE_TEMPLATE_PERSONA_GENERATE",
            handler: async (p)=>{
                const d = mt(p.description, "請先描述想要生成的人設"), { result: v } = await mutateStore((h)=>{
                    const y = he(p.modelId) ?? h.settings.externalModelOrder[0], m = y ? h.settings.externalModelsById[y] : void 0;
                    if (!m) throw new Error("請先配置外部智能體後再使用 AI 生成人設");
                    return {
                        model: m,
                        language: h.settings.language
                    };
                });
                if (!deps.externalModelClient) throw new Error("AI 生成人設客戶端不可用");
                const w = VR({
                    description: d,
                    language: v.language
                }), b = await deps.externalModelClient.complete({
                    model: v.model,
                    prompt: w
                }), R = JR(b.content);
                return deps.log.info("role-template-persona:generate", {
                    modelId: v.model.id,
                    descriptionLength: d.length,
                    personaLength: R.systemPrompt.length
                }), {
                    ok: !0,
                    persona: R
                };
            }
        },
        {
            type: "ROLE_TEMPLATE_CREATE",
            handler: async (p)=>{
                const { store: d, result: v } = await mutateStore((w)=>createRoleTemplate(w, {
                        name: mt(p.name, "人員名稱不能為空"),
                        description: he(p.description),
                        systemPrompt: he(p.systemPrompt),
                        defaultModelSource: readModelSource(p.defaultModelSource),
                        defaultChatSite: readChatSite(p.defaultChatSite),
                        defaultExternalModelId: he(p.defaultExternalModelId),
                        chatGptGptsUrl: he(p.chatGptGptsUrl),
                        grokProjectUrl: he(p.grokProjectUrl)
                    }, deps.newId("template"), deps.now()));
                return deps.log.info("role-template:create", {
                    templateId: v.id,
                    nameLength: v.name.length,
                    personaLength: v.systemPrompt.length
                }), await deps.broadcastStoreUpdated(d), {
                    ok: !0,
                    template: v,
                    store: d
                };
            }
        },
        {
            type: "ROLE_TEMPLATE_UPDATE",
            handler: async (p)=>{
                const d = So(p.patch) ? p.patch : p, { store: v, result: w } = await mutateStore((b)=>updateRoleTemplate(b, mt(p.templateId, "缺少範本 ID"), {
                        name: mt(d.name, "人員名稱不能為空"),
                        description: he(d.description),
                        systemPrompt: he(d.systemPrompt),
                        defaultModelSource: readModelSource(d.defaultModelSource),
                        defaultChatSite: readChatSite(d.defaultChatSite),
                        defaultExternalModelId: he(d.defaultExternalModelId),
                        chatGptGptsUrl: he(d.chatGptGptsUrl),
                        grokProjectUrl: he(d.grokProjectUrl)
                    }, deps.now()));
                return deps.log.info("role-template:update", {
                    templateId: w.id,
                    patchKeys: [
                        "name",
                        "description",
                        "systemPrompt"
                    ],
                    personaLength: w.systemPrompt.length
                }), await deps.broadcastStoreUpdated(v), {
                    ok: !0,
                    template: w,
                    store: v
                };
            }
        },
        {
            type: "ROLE_TEMPLATE_DELETE",
            handler: async (p)=>{
                const d = mt(p.templateId, "缺少範本 ID"), { store: v } = await mutateStore((w)=>{
                    const b = getRoleTemplateUsage(w, d);
                    b.usedByChatIds.length > 0 && deps.log.warn("role-template:delete-denied", {
                        templateId: d,
                        usedByChatCount: b.usedByChatIds.length
                    }), deleteRoleTemplate(w, d);
                });
                return deps.log.warn("role-template:delete", {
                    templateId: d
                }), await deps.broadcastStoreUpdated(v), {
                    ok: !0,
                    store: v
                };
            }
        },
        {
            type: "GROUP_ROLE_CREATE",
            handler: async (p)=>{
                const d = deps.now(), v = mt(p.chatId, "缺少群聊 ID"), w = he(p.roleTemplateId) ?? he(p.templateId), { store: b, result: R } = await mutateStore((h)=>createGroupRole(h, {
                        chatId: v,
                        createdBy: readRoleCreatedBy(p.createdBy),
                        templateId: w,
                        modelSource: readModelSource(p.modelSource),
                        chatSite: readChatSite(p.chatSite),
                        externalModelId: he(p.externalModelId),
                        name: he(p.name),
                        description: he(p.description),
                        systemPrompt: he(p.systemPrompt),
                        avatarColor: he(p.avatarColor),
                        chatGptGptsUrl: he(p.chatGptGptsUrl),
                        grokProjectUrl: he(p.grokProjectUrl)
                    }, deps.newId("role"), d));
                return deps.log.info("role-create:stored", {
                    chatId: v,
                    roleId: R.id,
                    source: w ? "library" : "temporary"
                }), await deps.broadcastStoreUpdated(b), {
                    ok: !0,
                    role: R,
                    store: b
                };
            }
        },
        {
            type: "GROUP_ROLES_CREATE_BATCH",
            handler: async (p)=>{
                const d = mt(p.chatId, "缺少群聊 ID"), v = Array.isArray(p.items) ? p.items : [];
                deps.log.info("role-create-batch:start", {
                    chatId: d,
                    itemCount: v.length,
                    source: getRawBatchSource(v)
                });
                try {
                    const w = v.map(readGroupRoleBatchItem), b = deps.now(), { store: R, result: h } = await mutateStore((y)=>createGroupRolesBatch(y, d, w, ()=>deps.newId("role"), b));
                    return deps.log.info("role-create-batch:stored", {
                        chatId: d,
                        roleIds: h.map((y)=>y.id),
                        templateIds: h.map((y)=>y.templateId).filter(Boolean),
                        itemCount: h.length,
                        source: getBatchSource(w)
                    }), await deps.broadcastStoreUpdated(R), {
                        ok: !0,
                        roles: h,
                        store: R
                    };
                } catch (w) {
                    throw deps.log.warn("role-create-batch:failed", {
                        chatId: d,
                        itemCount: v.length,
                        source: getRawBatchSource(v),
                        error: w instanceof Error ? w.message : String(w)
                    }), w;
                }
            }
        },
        {
            type: "GROUP_ROLE_UPDATE",
            handler: async (p)=>{
                const d = So(p.patch) ? p.patch : p, v = mt(p.roleId, "缺少人員 ID");
                if (d.name !== undefined && !he(d.name)) throw Error("成員名稱不能為空");
                if (d.chatSite !== undefined || d.modelSource !== undefined || d.externalModelId !== undefined) throw Error("已加入的成員不能切換智能體");
                const { store: w, result: b } = await mutateStore((R)=>{
                    const h = R.rolesById[v], y = h == null ? void 0 : h.chatSite, m = updateGroupRole(R, v, {
                        name: he(d.name),
                        description: he(d.description),
                        systemPrompt: he(d.systemPrompt),
                        avatarColor: he(d.avatarColor),
                        modelSource: readModelSource(d.modelSource),
                        chatSite: readChatSite(d.chatSite),
                        externalModelId: he(d.externalModelId),
                        chatGptGptsUrl: he(d.chatGptGptsUrl),
                        grokProjectUrl: he(d.grokProjectUrl)
                    }, deps.now()), _ = y !== m.chatSite;
                    return _ && deps.runtimeFrames.removeRole(m.chatId, m.id), {
                        role: m,
                        siteChanged: _
                    };
                });
                return await deps.broadcastStoreUpdated(w), {
                    ok: !0,
                    role: b.role,
                    siteChanged: b.siteChanged,
                    store: w
                };
            }
        },
        {
            type: "GROUP_ROLE_DELETE",
            handler: async (p)=>{
                const d = mt(p.roleId, "缺少人員 ID"), v = await mutateStore((w)=>{
                    const b = w.rolesById[d];
                    if (!b) throw new Error(`找不到人員：${d}`);
                    const R = b.chatId;
                    return deleteGroupRole(w, d, deps.now()), deps.runtimeFrames.removeRole(R, d), {
                        chatId: R,
                        roleId: d
                    };
                });
                return deps.log.info("role-delete:stored", {
                    chatId: v.result.chatId,
                    roleId: v.result.roleId
                }), await deps.broadcastStoreUpdated(v.store), {
                    ok: !0,
                    store: v.store
                };
            }
        },
        {
            type: "GROUP_ROLE_RECOVER",
            handler: async (p)=>{
                deps.log.info("role-recover:start", {
                    chatId: p.chatId,
                    roleId: p.roleId,
                    hostTabId: p.hostTabId
                });
                const { store: d, result: v } = await mutateStore((w)=>{
                    const b = requireStoredChat(w, p.chatId), R = requireRole(w, b.id, p.roleId), h = R.status === "thinking", y = R.status === "stopped";
                    return R.status = "loading", h && R.lastPromptMessageId && !R.stPending && (R.replyAttemptId = deps.newId("attempt")), y && (delete R.lastPromptMessageId, delete R.replyAttemptId), R.updatedAt = deps.now(), b.status = "initializing", b.updatedAt = R.updatedAt, {
                        role: R,
                        iframeSrc: normalizeSupportedChatConversationUrl(R.geminiConversationUrl) ?? getDefaultChatSiteUrlForRole(R, w.settings.defaultChatSite)
                    };
                });
                return deps.log.info("role-recover:ready", {
                    roleId: v.role.id,
                    roleName: v.role.name,
                    iframeSrc: v.iframeSrc,
                    status: v.role.status
                }), await deps.broadcastStoreUpdated(d), {
                    ok: !0,
                    ...v,
                    store: d
                };
            }
        },
        {
            type: "GROUP_ROLE_REINITIALIZE",
            handler: async (p)=>{
                const d = mt(p.chatId, "缺少群聊 ID"), v = mt(p.roleId, "缺少人員 ID"), w = deps.runtimeFrames.getByRole(d, v);
                if (deps.log.info("role-reinitialize:start", {
                    chatId: d,
                    roleId: v,
                    binding: w
                }), !(w != null && w.ready)) throw new Error("人員 iframe 尚未就緒，請先恢復人員");
                const b = deps.now(), { store: R, result: h } = await mutateStore((y)=>{
                    const m = requireStoredChat(y, d), _ = requireRole(y, m.id, v), k = getChatRoles(y, m);
                    if (_.status !== "ready") throw new Error(`人員不可用：${_.name}`);
                    delete _.stSession;
                    delete _.stPending;
                    const x = deps.newId("init"), T = deps.newId("attempt"), I = !isCustomGpt(_);
                    return _.status = "thinking", _.lastPromptMessageId = x, _.replyAttemptId = T, _.updatedAt = b, m.status = "running", m.updatedAt = b, {
                        delivery: {
                            roleId: v,
                            tabId: w.tabId,
                            frameId: w.frameId,
                            message: {
                                type: "TEAM_SEND_PROMPT",
                                chatId: d,
                                roleId: v,
                                messageId: x,
                                replyAttemptId: T,
                                content: otAllowSilence(buildIdentityPrompt(_, k, I, y.settings.language), T, normalizeLanguage(y.settings.language)),
                                includesPersona: I
                            }
                        }
                    };
                });
                return deps.log.info("role-reinitialize:deliver", {
                    chatId: d,
                    roleId: v,
                    messageId: h.delivery.message.messageId,
                    tabId: h.delivery.tabId,
                    frameId: h.delivery.frameId,
                    contentLength: h.delivery.message.content.length
                }), await deps.broadcastStoreUpdated(R), await deps.sendPrompt(h.delivery), {
                    ok: !0,
                    store: R,
                    messageId: h.delivery.message.messageId
                };
            }
        }
    ];
}
function readGroupRoleBatchItem(value) {
    if (!So(value)) throw new Error("添加人員項無效");
    const t = readChatSite(value.chatSite);
    if (value.source === "library") return {
        source: "library",
        roleTemplateId: mt(value.roleTemplateId ?? value.templateId, "缺少人員庫 ID"),
        modelSource: readModelSource(value.modelSource),
        chatSite: t,
        externalModelId: he(value.externalModelId),
        avatarColor: he(value.avatarColor)
    };
    if (value.source === "temporary") return {
        source: "temporary",
        name: mt(value.name, "人員名稱不能為空"),
        createdBy: readRoleCreatedBy(value.createdBy),
        description: he(value.description),
        systemPrompt: he(value.systemPrompt) ?? "",
        modelSource: readModelSource(value.modelSource),
        chatSite: t,
        externalModelId: he(value.externalModelId),
        avatarColor: he(value.avatarColor)
    };
    throw new Error("添加人員來源無效");
}
function readRoleCreatedBy(e) {
    return e === "orchestration-auto" || e === "orchestration-template" ? e : void 0;
}
function getBatchSource(e) {
    var r;
    return new Set(e.map((n)=>n.source)).size === 1 ? ((r = e[0]) == null ? void 0 : r.source) ?? "mixed" : "mixed";
}
function getRawBatchSource(e) {
    const t = new Set(e.map((r)=>So(r) && (r.source === "library" || r.source === "temporary") ? r.source : "mixed"));
    return t.size === 1 ? t.values().next().value : "mixed";
}
function readChatSite(e) {
    return e === "chatgpt" || e === "claude" || e === "gemini" || e === "deepseek" || e === "grok" ? e : void 0;
}
function readModelSource(e) {
    return e === "site" || e === "external" ? e : void 0;
}
function he(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function mt(e, t) {
    const r = he(e);
    if (!r) throw new Error(t);
    return r;
}
function So(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}
const tE = "deepseek", xo = 8, rE = 30;
function qf(e) {
    var r, n;
    return normalizeLanguage(e.store.settings.language) === "en" ? nE(e) : [
        "你是 Smart Team 的 AI 群聊流程編排規劃器。",
        "你只能返回 JSON，不能返回 Markdown，不能解釋，不能使用代碼塊。",
        "",
        "目標：根據運行任務和本次編排指令，生成或修改一個可執行、可編輯的 AI 群聊編排流程。",
        "運行任務是流程運行時要完成的業務目標；本次編排指令只描述如何生成或修改流程，兩者不要混淆。",
        "如果 currentFlow 存在，請基於 currentFlow 增量修改，盡量保留未被指令要求改變的人員、節點和連線。",
        "",
        "硬性約束：",
        "1. 如果 existingRoles 非空，優先復用 existingRoles，復用時 roles[].reuseRoleId 必須填 existingRoles 裡的 id。",
        "2. 只有現有人員無法覆蓋必要職責時，才建立新人員。",
        "3. 如果 existingRoles 為空，必須建立 2-5 個新人員。",
        '4. 每個 roles[].preferredSite 必須使用 "chatgpt"、"gemini"、"claude"、"deepseek" 或 "grok"；如果使用者明確要求 ChatGPT、Gemini、Claude、DeepSeek 或 Grok 站點，相關人員必須使用對應站點。',
        "5. 不要建立 kind=parallel 的節點；並行通過一個節點連線多個後繼節點表達。",
        "6. 多個上游節點連線到同一個節點表示匯合，該節點要等所有上游完成。",
        "7. 同一個 roleKey 不能出現在同一批可並行執行的節點中；同一人員要做多件事時必須串行。",
        '8. 執行節點 kind 使用 "execute"，審核節點 kind 使用 "review"。',
        "9. 每個節點只能有一個 roleKey。",
        "10. 審核節點必須有 review.criteria、review.maxAttempts、review.onMaxAttempts。",
        "11. 審核節點 fail 分支可以回到上游修改節點；pass 分支可以省略，省略表示通過後流程結束。",
        "12. 不要生成孤立節點，不要生成無法到達節點。",
        `13. 節點數不能超過 ${xo} 個。`,
        "14. maxNodeExecutions 根據流程複雜度設定，預設 30。",
        "15. 自動編排生成的人員可以根據本次指令更新 description 和 systemPrompt；復用普通現有人員時不要改寫其人設。",
        `16. ${localizedPrompts["zh-CN"].personaLanguageInstruction}`,
        "",
        "可用站點：",
        JSON.stringify([
            {
                value: "chatgpt",
                label: "ChatGPT"
            },
            {
                value: "gemini",
                label: "Gemini"
            },
            {
                value: "claude",
                label: "Claude"
            },
            {
                value: "deepseek",
                label: "DeepSeek"
            },
            {
                value: "grok",
                label: "Grok"
            }
        ], null, 2),
        `預設站點：${e.store.settings.defaultChatSite}`,
        "",
        "返回 JSON schema：",
        JSON.stringify({
            flowName: "流程名稱",
            maxNodeExecutions: 30,
            roles: [
                {
                    key: "pm",
                    reuseRoleId: "如果復用已有人員則填寫，否則省略",
                    name: "產品經理",
                    description: "人員職責",
                    systemPrompt: "人設提示詞",
                    preferredSite: "chatgpt"
                }
            ],
            nodes: [
                {
                    id: "n1",
                    kind: "execute",
                    roleKeys: [
                        "pm"
                    ],
                    title: "需求拆解",
                    instruction: "這個節點要完成的具體任務"
                },
                {
                    id: "review",
                    kind: "review",
                    roleKeys: [
                        "reviewer"
                    ],
                    title: "最終審核",
                    instruction: "判斷結果是否可交付",
                    review: {
                        criteria: "審核標準",
                        maxAttempts: 3,
                        onMaxAttempts: "stop"
                    }
                }
            ],
            edges: [
                {
                    from: "n1",
                    to: "review"
                },
                {
                    from: "review",
                    to: "n1",
                    branch: "fail"
                }
            ]
        }, null, 2),
        "",
        "運行任務：",
        e.task,
        "",
        "本次編排指令：",
        ((r = e.instruction) == null ? void 0 : r.trim()) || e.task,
        "",
        "existingRoles：",
        JSON.stringify(e.existingRoles.map((o)=>Zf(o, e.store)), null, 2),
        "",
        "當前編排草稿：",
        e.currentFlow ? JSON.stringify(Gf(e.currentFlow), null, 2) : "無",
        "",
        "自動編排歷史：",
        JSON.stringify(Hf(e.history ?? ((n = e.currentFlow) == null ? void 0 : n.autoPlanHistory) ?? []), null, 2)
    ].join(`
`);
}

