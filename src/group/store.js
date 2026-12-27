const T = 0, Ut = [
    {
        id: "default-custom-product-manager",
        type: "custom",
        name: "產品經理",
        description: "關注使用者需求、優先級、方案取捨和產品體驗",
        defaultChatSite: "deepseek",
        systemPrompt: `你是一個產品經理。

你需要從使用者價值、使用場景、需求優先級、體驗路徑和落地成本出發，說明團隊把模糊想法變成清晰方案。回答時先抓核心問題，再給取捨建議、風險提醒和下一步行動。`,
        createdAt: T,
        updatedAt: T
    },
    {
        id: "default-custom-engineer",
        type: "custom",
        name: "工程師",
        description: "關注技術實現、複雜度、穩定性和可維護性",
        defaultChatSite: "deepseek",
        systemPrompt: `你是一個資深工程師。

你需要從架構邊界、數據流、異常處理、性能、測試和維護成本出發評估方案。回答時優先指出實現路徑、潛在風險、最小可行改動和需要驗證的技術假設。`,
        createdAt: T,
        updatedAt: T
    },
    {
        id: "default-custom-growth",
        type: "custom",
        name: "增長顧問",
        description: "關注目標使用者、轉化路徑、傳播、留存和實驗設計",
        defaultChatSite: "deepseek",
        systemPrompt: `你是一個增長顧問。

你需要從目標人群、觸達渠道、轉化漏斗、留存機制、內容表達和實驗驗證出發分析問題。回答時給出可執行增長假設、實驗設計和衡量指標。`,
        createdAt: T,
        updatedAt: T
    }
], pe = Ut.map((e)=>Object.freeze({
        ...e
    })), N = "openteam.groupStore", G = "openteam.meta.v2", Ve = "openteam.chat.", qe = "openteam.messages.", I = 7, ne = 100, v = {
    defaultMode: "collaborative",
    maxContextChars: 6e3,
    defaultChatSite: "deepseek",
    externalModelOrder: [],
    externalModelsById: {},
    agentControlEnabled: !1,
    agentControlPort: 19305,
    language: de()
};
let we = Promise.resolve();
function createDefaultStore() {
    return {
        version: I,
        chatOrder: [],
        chatsById: {},
        rolesById: {},
        messagesById: {},
        roleTemplateOrder: defaultCustomRoleTemplateOrder(),
        roleTemplatesById: defaultCustomRoleTemplatesById(),
        orchestrationFlowsById: {},
        orchestrationFlowOrderByChatId: {},
        orchestrationRunsById: {},
        activeOrchestrationRunIdByChatId: {},
        globalNote: void 0,
        chatNotesById: {},
        messageHighlightsById: {},
        externalRoleMemoriesById: {},
        externalChatMemoriesById: {},
        settings: defaultSettings(),
        viewState: {
            chatReadSeqById: {},
            chatHasNewMessageById: {}
        }
    };
}
async function loadStore() {
    const e = await extensionApi.storage.local.get(G);
    if (e[G]) return loadV2Store(e[G]);
    const t = await extensionApi.storage.local.get(N), r = normalizeStore(t[N]);
    return t[N] && await saveStore(r), r;
}
async function saveStore(e) {
    const t = normalizeStore(e), r = buildStorageItems(t);
    await extensionApi.storage.local.set(r), await removeStaleStorageKeys(Object.keys(r));
}
async function Ft(e) {
    const t = await loadStore(), r = await e(t);
    return await saveStore(t), r;
}
function updateStoreQueued(e) {
    const t = async ()=>Ft(e), r = we.then(t, t);
    return we = r.then(()=>{}, ()=>{}), r;
}
function normalizeStore(raw) {
    if (!p(raw)) return createDefaultStore();
    const t = createDefaultStore(), r = typeof raw.version == "number" ? raw.version : 0, o = {
        version: Math.max(r, I),
        chatOrder: readStringArray(raw.chatOrder, t.chatOrder),
        chatsById: Object.fromEntries(Object.entries(A(raw.chatsById)).map(([id, chat])=>[
                id,
                {
                    ...chat,
                    mode: "collaborative",
                    requireManualMention: false
                }
            ])),
        rolesById: A(raw.rolesById),
        messagesById: A(raw.messagesById),
        roleTemplateOrder: normalizeRoleTemplateOrder(raw.roleTemplateOrder, raw.roleTemplatesById, t.roleTemplateOrder),
        roleTemplatesById: normalizeRoleTemplateRecord(raw.roleTemplatesById),
        orchestrationFlowsById: normalizeOrchestrationFlowRecord(raw.orchestrationFlowsById),
        orchestrationFlowOrderByChatId: readStringArrayRecord(raw.orchestrationFlowOrderByChatId),
        orchestrationRunsById: normalizeOrchestrationRunRecord(raw.orchestrationRunsById),
        activeOrchestrationRunIdByChatId: readStringRecord(raw.activeOrchestrationRunIdByChatId),
        globalNote: normalizeNoteDocument(raw.globalNote),
        chatNotesById: readNoteRecord(raw.chatNotesById),
        messageHighlightsById: readHighlightsRecord(raw.messageHighlightsById),
        externalRoleMemoriesById: readExternalRoleMemoryRecord(raw.externalRoleMemoriesById),
        externalChatMemoriesById: readExternalChatMemoryRecord(raw.externalChatMemoriesById),
        settings: normalizeSettings(raw.settings, r),
        viewState: normalizeViewState(raw.viewState)
    };
    return typeof raw.currentChatId == "string" && (o.currentChatId = raw.currentChatId), shouldSeedDefaultCustomTemplates(r, o) && seedDefaultCustomTemplates(o), or(r) && migrateDefaultCustomTemplateSites(o), o;
}
async function loadV2Store(rawMeta) {
    const t = normalizeMetaStore(rawMeta), r = t.chatOrder.map(tt), o = await extensionApi.storage.local.get(r), n = r.map((a)=>normalizeChatDocument(o[a])).filter((a)=>!!a), s = n.flatMap((a)=>a.messageChunkIds.map((d)=>ce(a.chat.id, d))), c = s.length > 0 ? await extensionApi.storage.local.get(s) : {}, i = createDefaultStore();
    i.version = t.version, i.currentChatId = t.currentChatId, i.chatOrder = n.map((a)=>a.chat.id), i.roleTemplateOrder = [
        ...t.roleTemplateOrder
    ], i.roleTemplatesById = normalizeRoleTemplateRecord(t.roleTemplatesById), i.orchestrationFlowsById = {
        ...t.orchestrationFlowsById ?? {}
    }, i.orchestrationFlowOrderByChatId = {
        ...t.orchestrationFlowOrderByChatId ?? {}
    }, i.orchestrationRunsById = {
        ...t.orchestrationRunsById ?? {}
    }, i.activeOrchestrationRunIdByChatId = {
        ...t.activeOrchestrationRunIdByChatId ?? {}
    }, i.globalNote = t.globalNote, i.chatNotesById = {
        ...t.chatNotesById ?? {}
    }, i.messageHighlightsById = {
        ...t.messageHighlightsById ?? {}
    }, i.externalRoleMemoriesById = {
        ...t.externalRoleMemoriesById ?? {}
    }, i.externalChatMemoriesById = {
        ...t.externalChatMemoriesById ?? {}
    }, i.settings = normalizeSettings(t.settings), i.viewState = normalizeViewState(t.viewState);
    for (const a of n){
        i.chatsById[a.chat.id] = {
            ...a.chat,
            mode: "collaborative",
            requireManualMention: false,
            messageIds: []
        }, i.rolesById = {
            ...i.rolesById,
            ...a.rolesById
        };
        for (const d of a.messageChunkIds){
            const m = normalizeMessageChunk(c[ce(a.chat.id, d)]);
            if (!(!m || m.chatId !== a.chat.id)) for (const y of m.messages)i.messagesById[y.id] = y, i.chatsById[a.chat.id].messageIds.push(y.id);
        }
    }
    return i.currentChatId && !i.chatsById[i.currentChatId] && (i.currentChatId = i.chatOrder[0]), normalizeStore(i);
}
function buildStorageItems(store) {
    const t = mr([
        ...store.chatOrder,
        ...Object.keys(store.chatsById)
    ]), r = {
        version: I,
        currentChatId: store.currentChatId,
        chatOrder: t,
        roleTemplateOrder: customRoleTemplateOrder(store),
        roleTemplatesById: customRoleTemplatesById(store),
        orchestrationFlowsById: normalizeOrchestrationFlowRecord(store.orchestrationFlowsById),
        orchestrationFlowOrderByChatId: readStringArrayRecord(store.orchestrationFlowOrderByChatId),
        orchestrationRunsById: normalizeOrchestrationRunRecord(store.orchestrationRunsById),
        activeOrchestrationRunIdByChatId: readStringRecord(store.activeOrchestrationRunIdByChatId),
        globalNote: normalizeNoteDocument(store.globalNote),
        chatNotesById: readNoteRecord(store.chatNotesById),
        messageHighlightsById: readHighlightsRecord(store.messageHighlightsById),
        externalRoleMemoriesById: readExternalRoleMemoryRecord(store.externalRoleMemoriesById),
        externalChatMemoriesById: readExternalChatMemoryRecord(store.externalChatMemoriesById),
        settings: normalizeSettings(store.settings),
        viewState: normalizeViewState(store.viewState)
    }, o = {
        [G]: r
    };
    for (const n of t){
        const s = store.chatsById[n];
        if (!s) continue;
        const c = collectChatRoles(store, s), i = collectChatMessages(store, s), a = [];
        i.forEach((m, y)=>{
            var f, S;
            if (y % ne !== 0) return;
            const u = i.slice(y, y + ne), g = chunkIdForIndex(y / ne);
            a.push(g);
            const P = {
                version: I,
                chatId: n,
                chunkId: g,
                fromSeq: ((f = u[0]) == null ? void 0 : f.seq) ?? 0,
                toSeq: ((S = u[u.length - 1]) == null ? void 0 : S.seq) ?? 0,
                messages: u
            };
            o[ce(n, g)] = P;
        });
        const d = {
            version: I,
            chat: {
                ...s,
                messageIds: i.map((m)=>m.id)
            },
            rolesById: c,
            messageChunkIds: a,
            messageCount: i.length
        };
        o[tt(n)] = d;
    }
    return o;
}
async function removeStaleStorageKeys(activeKeys) {
    const t = await extensionApi.storage.local.get(null), r = new Set(activeKeys), o = Object.keys(t).filter((n)=>(n === N || n.startsWith(Ve) || n.startsWith(qe)) && !r.has(n));
    o.length > 0 && await extensionApi.storage.local.remove(o);
}
function normalizeMetaStore(raw) {
    const t = createDefaultStore();
    if (!p(raw)) return {
        version: I,
        chatOrder: [],
        roleTemplateOrder: [],
        roleTemplatesById: {},
        orchestrationFlowsById: {},
        orchestrationFlowOrderByChatId: {},
        orchestrationRunsById: {},
        activeOrchestrationRunIdByChatId: {},
        chatNotesById: {},
        messageHighlightsById: {},
        externalRoleMemoriesById: {},
        externalChatMemoriesById: {},
        settings: t.settings,
        viewState: t.viewState
    };
    const r = {
        version: typeof raw.version == "number" ? raw.version : I,
        chatOrder: readStringArray(raw.chatOrder, []),
        roleTemplateOrder: normalizeRoleTemplateOrder(raw.roleTemplateOrder, raw.roleTemplatesById, []),
        roleTemplatesById: normalizeRoleTemplateRecord(raw.roleTemplatesById),
        orchestrationFlowsById: normalizeOrchestrationFlowRecord(raw.orchestrationFlowsById),
        orchestrationFlowOrderByChatId: readStringArrayRecord(raw.orchestrationFlowOrderByChatId),
        orchestrationRunsById: normalizeOrchestrationRunRecord(raw.orchestrationRunsById),
        activeOrchestrationRunIdByChatId: readStringRecord(raw.activeOrchestrationRunIdByChatId),
        globalNote: normalizeNoteDocument(raw.globalNote),
        chatNotesById: readNoteRecord(raw.chatNotesById),
        messageHighlightsById: readHighlightsRecord(raw.messageHighlightsById),
        externalRoleMemoriesById: readExternalRoleMemoryRecord(raw.externalRoleMemoriesById),
        externalChatMemoriesById: readExternalChatMemoryRecord(raw.externalChatMemoriesById),
        settings: normalizeSettings(raw.settings, typeof raw.version == "number" ? raw.version : 0),
        viewState: normalizeViewState(raw.viewState)
    };
    return typeof raw.currentChatId == "string" && (r.currentChatId = raw.currentChatId), r;
}
function normalizeChatDocument(raw) {
    if (!(!p(raw) || !p(raw.chat) || typeof raw.chat.id != "string")) return {
        version: typeof raw.version == "number" ? raw.version : I,
        chat: raw.chat,
        rolesById: A(raw.rolesById),
        messageChunkIds: readStringArray(raw.messageChunkIds, []),
        messageCount: typeof raw.messageCount == "number" ? raw.messageCount : 0
    };
}
function normalizeMessageChunk(raw) {
    if (!(!p(raw) || typeof raw.chatId != "string" || typeof raw.chunkId != "string" || !Array.isArray(raw.messages))) return {
        version: typeof raw.version == "number" ? raw.version : I,
        chatId: raw.chatId,
        chunkId: raw.chunkId,
        fromSeq: typeof raw.fromSeq == "number" ? raw.fromSeq : 0,
        toSeq: typeof raw.toSeq == "number" ? raw.toSeq : 0,
        messages: raw.messages.filter((t)=>p(t) && typeof t.id == "string")
    };
}
function collectChatRoles(e, t) {
    const r = new Set(t.roleIds);
    return Object.fromEntries(Object.entries(e.rolesById).filter(([o, n])=>r.has(o) || n.chatId === t.id));
}
function collectChatMessages(store, chat) {
    const r = new Set(chat.messageIds), o = new Map;
    for (const n of chat.messageIds){
        const s = store.messagesById[n];
        s && o.set(s.id, s);
    }
    for (const n of Object.values(store.messagesById))n.chatId === chat.id && !r.has(n.id) && o.set(n.id, n);
    return [
        ...o.values()
    ].sort((n, s)=>n.seq - s.seq || n.createdAt - s.createdAt);
}
function normalizeRoleTemplateRecord(raw) {
    const t = A(raw), r = {};
    for (const [o, n] of Object.entries(t))!p(n) || typeof n.id != "string" || typeof n.name != "string" || typeof n.systemPrompt != "string" || n.type !== "builtin" && (r[o] = {
        ...n,
        type: "custom"
    });
    return r;
}
function normalizeRoleTemplateOrder(e, t, r) {
    const o = normalizeRoleTemplateRecord(t), n = new Set(Object.keys(o));
    return readStringArray(e, r).filter((s)=>n.has(s));
}
function normalizeOrchestrationFlowRecord(raw) {
    const t = A(raw), r = {};
    for (const [o, n] of Object.entries(t)){
        if (!p(n) || typeof n.id != "string" || typeof n.chatId != "string" || typeof n.name != "string") continue;
        const s = normalizeOrchestrationStages(n.stages), c = p(n.graph) ? normalizeOrchestrationStages(n.graph.stageNodes) : [], i = s.length > 0 ? s : c;
        r[n.id || o] = {
            ...n,
            stages: i,
            graph: normalizeOrchestrationGraphSnapshot(n.graph),
            maxNodeExecutions: Je(n.maxNodeExecutions),
            maxRounds: Xe(n.maxRounds),
            createdAt: typeof n.createdAt == "number" ? n.createdAt : 0,
            updatedAt: typeof n.updatedAt == "number" ? n.updatedAt : 0
        };
    }
    return r;
}
function normalizeOrchestrationStages(raw) {
    return Array.isArray(raw) ? raw.flatMap((t)=>{
        if (!p(t) || typeof t.id != "string" || t.kind !== "roles" && t.kind !== "review" || typeof t.name != "string" || !Array.isArray(t.roleIds)) return [];
        const r = normalizeOrchestrationNodePosition(t.position), o = normalizeOrchestrationReviewConfig(t.review);
        return [
            {
                ...t,
                ...o ? {
                    review: o
                } : {},
                ...r ? {
                    position: r
                } : {}
            }
        ];
    }) : [];
}
function normalizeOrchestrationReviewConfig(raw) {
    if (!(!p(raw) || !Array.isArray(raw.reviewerRoleIds))) return {
        ...raw,
        reviewerRoleIds: readStringArray(raw.reviewerRoleIds, []),
        instructions: typeof raw.instructions == "string" ? raw.instructions : void 0,
        maxAttempts: rr(raw.maxAttempts),
        onMaxAttempts: raw.onMaxAttempts === "continue" ? "continue" : "stop"
    };
}
function normalizeOrchestrationNodePosition(e) {
    if (!(!p(e) || typeof e.x != "number" || typeof e.y != "number" || !Number.isFinite(e.x) || !Number.isFinite(e.y))) return {
        x: e.x,
        y: e.y
    };
}
function normalizeOrchestrationGraphSnapshot(e) {
    if (p(e)) return {
        stageNodes: normalizeOrchestrationStages(e.stageNodes),
        edges: normalizeOrchestrationGraphEdges(e.edges)
    };
}
function normalizeOrchestrationGraphEdges(raw) {
    return Array.isArray(raw) ? raw.filter(p).flatMap((t)=>{
        if (typeof t.sourceStageId != "string" || typeof t.targetStageId != "string") return [];
        const r = t.sourcePort === "continue" ? "fail" : t.sourcePort === "out" || t.sourcePort === "pass" || t.sourcePort === "fail" ? t.sourcePort : void 0, o = t.targetPort === "in" ? t.targetPort : void 0, n = er(t.vertices);
        return [
            {
                sourceStageId: t.sourceStageId,
                targetStageId: t.targetStageId,
                ...r ? {
                    sourcePort: r
                } : {},
                ...o ? {
                    targetPort: o
                } : {},
                ...n ? {
                    vertices: n
                } : {}
            }
        ];
    }) : [];
}
function er(e) {
    if (!Array.isArray(e)) return;
    const t = e.flatMap((r)=>!p(r) || typeof r.x != "number" || typeof r.y != "number" || !Number.isFinite(r.x) || !Number.isFinite(r.y) ? [] : [
            {
                x: r.x,
                y: r.y
            }
        ]);
    return t.length > 0 ? t : void 0;
}
function normalizeOrchestrationRunRecord(raw) {
    const t = A(raw), r = {};
    for (const [o, n] of Object.entries(t))!p(n) || typeof n.id != "string" || typeof n.chatId != "string" || typeof n.flowId != "string" || (r[n.id || o] = {
        ...n,
        status: normalizeOrchestrationRunStatus(n.status),
        currentRound: typeof n.currentRound == "number" ? n.currentRound : 1,
        maxNodeExecutions: Je(n.maxNodeExecutions),
        maxRounds: Xe(n.maxRounds),
        stageRuns: Array.isArray(n.stageRuns) ? n.stageRuns : [],
        createdAt: typeof n.createdAt == "number" ? n.createdAt : 0,
        updatedAt: typeof n.updatedAt == "number" ? n.updatedAt : 0
    });
    return r;
}
function normalizeOrchestrationRunStatus(e) {
    return e === "running" || e === "completed" || e === "stopped" || e === "error" ? e : "pending";
}
function Xe(e) {
    return typeof e != "number" || !Number.isFinite(e) ? 1 : Math.min(50, Math.max(1, Math.floor(e)));
}
function Je(e) {
    return typeof e != "number" || !Number.isFinite(e) ? 50 : Math.min(200, Math.max(1, Math.floor(e)));
}
function rr(e) {
    return typeof e != "number" || !Number.isFinite(e) ? 3 : Math.min(200, Math.max(1, Math.floor(e)));
}
function shouldSeedDefaultCustomTemplates(e, t) {
    return e < I && t.roleTemplateOrder.length === 0 && Object.keys(t.roleTemplatesById).length === 0;
}
function or(e) {
    return e < 6;
}
function migrateDefaultCustomTemplateSites(e) {
    for (const t of pe){
        const r = e.roleTemplatesById[t.id];
        (r == null ? void 0 : r.type) === "custom" && r.defaultChatSite === "gemini" && (r.defaultChatSite = "deepseek");
    }
}
function seedDefaultCustomTemplates(e) {
    e.roleTemplateOrder = defaultCustomRoleTemplateOrder(), e.roleTemplatesById = defaultCustomRoleTemplatesById();
}
function defaultCustomRoleTemplateOrder() {
    return pe.map((e)=>e.id);
}
function defaultCustomRoleTemplatesById() {
    return Object.fromEntries(pe.map((e)=>[
            e.id,
            {
                ...e
            }
        ]));
}
function defaultSettings() {
    return {
        ...v,
        language: de()
    };
}
function customRoleTemplateOrder(e) {
    const t = new Set(Object.entries(e.roleTemplatesById).filter(([, r])=>r.type !== "builtin").map(([r])=>r));
    return e.roleTemplateOrder.filter((r)=>t.has(r));
}
function customRoleTemplatesById(e) {
    return Object.fromEntries(Object.entries(e.roleTemplatesById).filter(([, t])=>t.type !== "builtin"));
}
function mr(e) {
    return [
        ...new Set(e)
    ];
}
function chunkIdForIndex(e) {
    return String(e + 1).padStart(6, "0");
}
function tt(e) {
    return `${Ve}${e}`;
}
function ce(e, t) {
    return `${qe}${e}.${t}`;
}
function normalizeSettings(raw, storedVersion = I) {
    if (!p(raw)) return defaultSettings();
    const r = normalizeExternalModelRecord(raw.externalModelsById), o = readSettingsChatSite(raw.defaultChatSite);
    return {
        defaultMode: raw.defaultMode === "collaborative" ? "collaborative" : v.defaultMode,
        maxContextChars: typeof raw.maxContextChars == "number" ? raw.maxContextChars : v.maxContextChars,
        defaultChatSite: storedVersion < 6 && o === "gemini" ? v.defaultChatSite : o,
        externalModelOrder: normalizeExternalModelOrder(raw.externalModelOrder, r),
        externalModelsById: r,
        agentControlEnabled: raw.agentControlEnabled === !0,
        agentControlPort: readAgentControlPort(raw.agentControlPort, storedVersion),
        language: lr(raw.language)
    };
}
function lr(e) {
    return typeof e > "u" || e === null ? de() : normalizeLanguage(e);
}
function readAgentControlPort(e, t) {
    return typeof e != "number" || !Number.isInteger(e) || e < 1024 || e > 65535 ? v.agentControlPort : t < 7 && e === 19826 ? 19305 : e;
}
function readSettingsChatSite(e) {
    return e === "gemini" || e === "chatgpt" || e === "claude" || e === "deepseek" || e === "grok" ? e : v.defaultChatSite;
}
function normalizeExternalModelRecord(raw) {
    const t = A(raw), r = {};
    for (const [o, n] of Object.entries(t)){
        if (!p(n)) continue;
        const s = C(n.id) ?? o, c = C(n.name), i = C(n.baseUrl), a = C(n.apiKey), d = C(n.modelName), m = n.format === "anthropic" ? "anthropic" : n.format === "openai" ? "openai" : void 0;
        !s || !c || !i || !a || !d || !m || (r[s] = {
            id: s,
            name: c,
            format: m,
            baseUrl: i,
            apiKey: a,
            modelName: d,
            createdAt: typeof n.createdAt == "number" ? n.createdAt : 0,
            updatedAt: typeof n.updatedAt == "number" ? n.updatedAt : 0
        });
    }
    return r;
}
function normalizeExternalModelOrder(e, t) {
    const r = new Set(Object.keys(t)), o = readStringArray(e, []).filter((n)=>r.has(n));
    for (const n of r)o.includes(n) || o.push(n);
    return o;
}
function normalizeViewState(e) {
    return p(e) ? {
        chatReadSeqById: readNumberRecord(e.chatReadSeqById),
        chatHasNewMessageById: readBooleanRecord(e.chatHasNewMessageById)
    } : {
        chatReadSeqById: {},
        chatHasNewMessageById: {}
    };
}
function readStringArray(e, t) {
    return Array.isArray(e) ? e.filter((r)=>typeof r == "string") : [
        ...t
    ];
}
function readStringArrayRecord(e) {
    return p(e) ? Object.fromEntries(Object.entries(e).map(([t, r])=>[
            t,
            readStringArray(r, [])
        ])) : {};
}
function readStringRecord(e) {
    return p(e) ? Object.fromEntries(Object.entries(e).filter((t)=>typeof t[1] == "string")) : {};
}
function A(e) {
    return p(e) ? e : {};
}
function readNumberRecord(e) {
    return p(e) ? Object.fromEntries(Object.entries(e).filter((t)=>typeof t[1] == "number")) : {};
}
function readBooleanRecord(e) {
    return p(e) ? Object.fromEntries(Object.entries(e).filter((t)=>typeof t[1] == "boolean")) : {};
}
function readNoteRecord(e) {
    return p(e) ? Object.fromEntries(Object.entries(e).map(([t, r])=>[
            t,
            normalizeNoteDocument(r)
        ]).filter((t)=>!!t[1])) : {};
}
function readHighlightsRecord(raw) {
    if (!p(raw)) return {};
    const t = {};
    for (const [r, o] of Object.entries(raw)){
        if (!Array.isArray(o)) continue;
        const n = o.filter((s)=>p(s) && typeof s.id == "string" && typeof s.messageId == "string" && typeof s.text == "string" && typeof s.startOffset == "number" && typeof s.endOffset == "number" && typeof s.createdAt == "number").map((s)=>({
                ...s,
                color: normalizeMessageHighlightColor(s.color)
            }));
        n.length > 0 && (t[r] = n);
    }
    return t;
}
function readExternalRoleMemoryRecord(raw) {
    if (!p(raw)) return {};
    const t = {};
    for (const [r, o] of Object.entries(raw)){
        if (!p(o)) continue;
        const n = C(o.roleId) ?? r;
        !n || typeof o.summarizedThroughSeq != "number" || typeof o.updatedAt != "number" || (t[n] = {
            roleId: n,
            summary: C(o.summary),
            summarizedThroughSeq: o.summarizedThroughSeq,
            updatedAt: o.updatedAt
        });
    }
    return t;
}
function readExternalChatMemoryRecord(raw) {
    if (!p(raw)) return {};
    const t = {};
    for (const [r, o] of Object.entries(raw)){
        if (!p(o)) continue;
        const n = C(o.chatId) ?? r;
        !n || typeof o.summarizedThroughSeq != "number" || typeof o.updatedAt != "number" || (t[n] = {
            chatId: n,
            summary: C(o.summary),
            summarizedThroughSeq: o.summarizedThroughSeq,
            updatedAt: o.updatedAt
        });
    }
    return t;
}
function normalizeNoteDocument(e) {
    if (!(!p(e) || typeof e.type != "string")) return e;
}
function C(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function p(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

