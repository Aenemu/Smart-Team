const N = "openteam.groupStore", G = "openteam.meta.v2", Ve = "openteam.chat.", qe = "openteam.messages.", I = 7, ne = 100, v = {
    defaultMode: "collaborative",
    maxContextChars: 6e3,
    defaultChatSite: "deepseek",
    externalModelOrder: [],
    externalModelsById: {},
    agentControlEnabled: !1,
    agentControlPort: 19305,
    language: detectLanguage()
};
let we = Promise.resolve();
function createDefaultStore() {
    return {
        version: I,
        chatOrder: [],
        chatsById: {},
        rolesById: {},
        messagesById: {},
        roleTemplateOrder: [],
        roleTemplatesById: {},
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
// Serialize background updates and the team's import/export across extension pages.
function withStoreLock(work) {
    const locks = globalThis.navigator?.locks;
    return locks?.request ? locks.request("smart-team.store.v1", () => work()) : work();
}
async function loadStore() {
    const snapshot = await indexedSnapshot();
    if (snapshot) return snapshot.store;
    const area = extensionApi.storage.local;
    const meta = (await area.get(G))[G];
    if (meta) return loadV2Store(meta);
    const legacy = (await area.get(N))[N];
    const store = normalizeStore(legacy);
    if (legacy) await writeFullStore(store);
    return store;
}
async function writeFullStore(store) {
    if (store.historyCounts) throw Error("不能以分頁資料覆蓋完整群聊。");
    const items = buildStorageItems(normalizeStore(store));
    const snapshot = await indexedSnapshot();
    if (snapshot) return commitChatRecords(snapshot.revision,{...items,[chatNotesKey]:snapshot.notes},[],true);
    await extensionApi.storage.local.set(items);
    await removeStaleStorageKeys(Object.keys(items));
}
function saveStore(store) {
    return withStoreLock(() => writeFullStore(store));
}
async function applyStoreUpdate(change) {
    const area = extensionApi.storage.local;
    // Snapshot before mutation: normalized messages can share references with the raw records.
    const before = new Map();
    const snapshot = await indexedSnapshot(before);
    const meta = snapshot ? null : (await area.get(G))[G];
    const store = snapshot ? snapshot.store : meta ? await loadV2Store(meta, before) : await loadStore();
    const notes = snapshot ? snapshot.notes : (await area.get(chatNotesKey))[chatNotesKey] ?? {};
    const oldNotes = JSON.stringify(notes);
    const result = await change(store,notes);
    const items = buildStorageItems(normalizeStore(store));
    const changed = {};
    for (const [key, value] of Object.entries(items)) {
        if (before.get(key) !== JSON.stringify(value)) changed[key] = value;
        before.delete(key);
    }
    if (oldNotes !== JSON.stringify(notes)) changed[chatNotesKey] = notes;
    const removed = [...before.keys()];
    if (snapshot) {
        if (Object.keys(changed).length || removed.length) await commitChatRecords(snapshot.revision,changed,removed);
    } else {
        if (Object.keys(changed).length) await area.set(changed);
        if (removed.length) await area.remove(removed);
    }
    return result;
}
function updateStoreQueued(change) {
    const run = () => withStoreLock(() => applyStoreUpdate(change));
    const result = we.then(run, run);
    we = result.then(() => {}, () => {});
    return result;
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
    return typeof raw.currentChatId == "string" && (o.currentChatId = raw.currentChatId), r < 6 && migrateDefaultCustomTemplateSites(o), o;
}
async function loadV2Store(rawMeta, before, strict = false, records) {
    const t = normalizeMetaStore(rawMeta), r = t.chatOrder.map(tt), o = records ?? await extensionApi.storage.local.get(r), n = r.map((a)=>normalizeChatDocument(o[a])).filter((a)=>!!a), s = n.flatMap((a)=>a.messageChunkIds.map((d)=>ce(a.chat.id, d))), c = records ?? (s.length > 0 ? await extensionApi.storage.local.get(s) : {}), i = createDefaultStore();
    if (strict && (!Array.isArray(rawMeta.chatOrder) || n.length !== rawMeta.chatOrder.length ||
        n.some((doc,index) => doc.chat.id !== rawMeta.chatOrder[index] ||
            doc.messageChunkIds.some(id => c[ce(doc.chat.id,id)]?.chatId !== doc.chat.id ||
                c[ce(doc.chat.id,id)].chunkId !== id || !Array.isArray(c[ce(doc.chat.id,id)].messages)))))
        throw Error("群聊或訊息區塊缺失，已停止備份與還原。");
    if (before) {
        for (const [key, value] of Object.entries(records ?? {[G]:rawMeta, ...o, ...c})) {
            if (key === G || key.startsWith(Ve) || key.startsWith(qe)) before.set(key, JSON.stringify(value));
        }
    }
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
    if (strict && n.some(doc => doc.messageCount !== i.chatsById[doc.chat.id].messageIds.length))
        throw Error("訊息數量不符，已停止備份與還原。");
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
    // Build the two indexes once instead of scanning all messages for every room.
    const messages = groupByChat(store.messagesById);
    const roles = groupByChat(store.rolesById);
    for (const id of t) {
        const chat = store.chatsById[id];
        if (!chat) continue;
        const members = collectRoomRecords(store.rolesById, chat.roleIds, roles.get(id));
        const ordered = collectRoomRecords(store.messagesById, chat.messageIds, messages.get(id))
            .sort((a,b)=>a.seq-b.seq || a.createdAt-b.createdAt);
        const messageChunkIds = [];
        for (let offset=0; offset<ordered.length; offset+=ne) {
            const chunkId = chunkIdForIndex(offset/ne);
            const batch = ordered.slice(offset,offset+ne);
            messageChunkIds.push(chunkId);
            o[ce(id,chunkId)] = {
                version:I,chatId:id,chunkId,fromSeq:batch[0].seq ?? 0,
                toSeq:batch.at(-1).seq ?? 0,messages:batch
            };
        }
        o[tt(id)] = {
            version:I,
            chat:{...chat,messageIds:ordered.map(m=>m.id)},
            rolesById:Object.fromEntries(members.map(role=>[role.id,role])),
            messageChunkIds,messageCount:ordered.length
        };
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
function groupByChat(records) {
    const groups = new Map();
    for (const item of Object.values(records)) {
        if (!groups.has(item.chatId)) groups.set(item.chatId,[]);
        groups.get(item.chatId).push(item);
    }
    return groups;
}
function collectRoomRecords(records, ids, assigned = []) {
    const ordered = new Map();
    for (const id of ids) if (records[id]) ordered.set(id,records[id]);
    for (const item of assigned) ordered.set(item.id,item);
    return Array.from(ordered.values());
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
// Preserve the pre-v6 upgrade for existing roles without seeding new personas.
function migrateDefaultCustomTemplateSites(store) {
    for (const id of ["default-custom-product-manager", "default-custom-engineer", "default-custom-growth"]) {
        const role = store.roleTemplatesById[id];
        if (role?.type === "custom" && role.defaultChatSite === "gemini") role.defaultChatSite = "deepseek";
    }
}
function defaultSettings() {
    return {
        ...v,
        language: detectLanguage()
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
        ...(typeof raw.personalName==="string" && raw.personalName.trim() ? {personalName:raw.personalName.trim()} : {}),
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
    return typeof e > "u" || e === null ? detectLanguage() : normalizeLanguage(e);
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

