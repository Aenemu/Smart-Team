const ME = 3e5, Jf = 500;
function createControlActionExecutor(deps) {
    return async (t)=>{
        try {
            const scoped=deps.loadTaskView && ['task.post','task.wait','task.read'].includes(t.action);
            const r=scoped?await deps.loadTaskView(oo(t.payload,'chatId'),t.action==='task.post'?undefined:oo(t.payload,'messageId')):await deps.loadStore();
            if (!r.settings.agentControlEnabled) return controlFailure(t.id, "control_disabled", "Smart Team 尚未啟用本機智能體控制。", {
                hint: "請在 Smart Team 頁面設定里開啟“本機智能體控制”。",
                recoverable: !0
            });
            const n = await executeEnabledCommand(t, r, deps);
            if(deps.markTaskRead && ['task.read','task.wait','run.createAndPost'].includes(t.action)){
                await deps.markTaskRead(n.chatId??n.taskMessage?.chatId,n.messageId??n.taskMessage?.id,n.replies??[]);
            }
            return controlSuccess(t.id, n);
        } catch (r) {
            return controlFailure(t.id, HE(r), r instanceof Error ? r.message : String(r), {
                recoverable: !0
            });
        }
    };
}
async function executeEnabledCommand(command, initialStore, deps) {
    switch(command.action){
        case "store.get":
            return {
                store: initialStore,
                bindings: deps.runtimeFrames.list(),
                capabilities: controlActions
            };
        case "chat.list":
            return {
                mioSender: 1,
                chats: initialStore.chatOrder.map((n)=>chatSummary(initialStore.chatsById[n], initialStore)).filter(Boolean)
            };
        case "chat.get":
            return chatDetails(initialStore, oo(command.payload, "chatId"));
        case "chat.create":
            return PE(command.payload, deps);
        case "chat.activate":
            return Wf(command.payload, deps);
        case "chat.initialize":
            return initializeChat(command.payload, deps);
        case "roles.batchAdd":
            return batchAddRoles(command.payload, deps);
        case "task.post":
            return postTask(command.payload, initialStore, deps, command.id);
        case "task.read":
            { const {chatId,messageId}=command.payload;return stAttachReports(readTaskResult(initialStore,chatId,messageId),initialStore,chatId,messageId); }
        case "task.wait":
            return waitForTask(command.payload, deps, initialStore);
        case "run.createAndPost":
            return zE(command.payload, initialStore, deps);
        default:
            throw new Error(`不支持的控制命令：${command.action}`);
    }
}
async function PE(payload, deps) {
    const r = Lt(payload, "缺少群聊參數"), n = await routeOk(deps, {
        type: "GROUP_CHAT_CREATE",
        name: jr(r.name) ?? "新群聊",
        description: jr(r.description),
        mode: Qf(r.mode)
    });
    return {
        chat: n.chat,
        store: n.store
    };
}
async function Wf(e, t) {
    const r = oo(e, "chatId"), n = await routeOk(t, {
        type: "GROUP_CHAT_SWITCH",
        chatId: r
    });
    return await t.openTeamPage(), {
        chatId: r,
        store: n.store
    };
}
async function initializeChat(payload, deps) {
    const r = Lt(payload, "缺少初始化參數"), n = Ut(r.chatId, "缺少群聊 ID"), o = r.waitForReady !== !1, a = readPositiveNumber(r.timeoutMs) ?? 12e4;
    return await Wf({
        chatId: n
    }, deps), o ? waitForReadyRoles(n, a, deps) : {
        chatId: n,
        readyRoleIds: [],
        pendingRoleIds: [],
        failedRoleIds: [],
        timedOut: !1
    };
}
async function batchAddRoles(e, t) {
    const r = Lt(e, "缺少人員參數");
    return routeOk(t, {
        type: "GROUP_ROLES_CREATE_BATCH",
        chatId: Ut(r.chatId, "缺少群聊 ID"),
        items: Array.isArray(r.items) ? r.items : []
    });
}
async function postTask(payload, store, deps, commandId) {
    const waitRoleId=payload?.waitUntil?stWaitRole(store,payload.chatId,payload.waitUntil):undefined;
    const n = Lt(payload, "缺少任務參數"), o = Ut(n.chatId, "缺少群聊 ID"), a = Ut(n.content, "任務內容不能為空"), s = n.target ?? "all", i = await routeOk(deps, {
        type: "GROUP_MESSAGE_SEND",
        chatId: o,
        raw: buildTaskRaw(store, o, s, a),
        stTask:true,
        requestId: n.requestId ?? commandId,
        publisherId: n.publisherId ?? store.chatsById[o]?.publisherId,
        reference: n.reference
    });
    return {
        message: i.message,
        waitRoleId,
        duplicate:!!i.duplicate,
        deliveries: i.deliveries
    };
}
async function waitForTask(payload,deps,initial) {
    const chatId=oo(payload,'chatId'),messageId=oo(payload,'messageId');
    const deadline=deps.now()+(readPositiveNumber(payload.timeoutMs)??ME);
    let view=initial, revision, result, snapshot, selection;
    for(;;){
        view??=deps.loadTaskView?await deps.loadTaskView(chatId,messageId,revision):await deps.loadStore();
        if(view.settings?.agentControlEnabled===false)throw Error('本機智能體控制已關閉');
        if(!result||view.revision==null||revision!==view.revision){
            revision=view.revision;
            result=readTaskResult(view,chatId,messageId);
            snapshot=view;
            selection=stWaitSelection(payload,view,result,selection?.role);
        }
        view=undefined;
        const left=deadline-deps.now();
        if(selection.ready||left<=0){
            const timedOut=!selection.ready;
            const waitState=selection.files?.length?'report':timedOut?'timeout':
              snapshot.messagesById[messageId].interrupted?'interrupted':selection.files&&!selection.cursor?'no-report':'complete';
            const data={...result,timedOut,waitState,complete:selection.ended,cursor:selection.cursor,waitRoleId:selection.role};
            if(selection.files)data.replies=selection.files.map(m=>result.replies.find(r=>r.messageId===m.id)).filter(Boolean);
            return stAttachReports(data,snapshot,chatId,messageId,selection.files);
        }
        await deps.waitFor(Math.min(left,Jf));
    }
}
async function zE(payload, initialStore, deps) {
    const n = Lt(payload, "缺少一鍵運行參數"), o = Lt(n.chat, "缺少群聊參數"), a = Lt(n.task, "缺少任務參數"), s = isControlRecord(n.options) ? n.options : {}, i = await resolveRunChat(o, initialStore, deps), c = Array.isArray(n.roles) ? n.roles : [];
    let l = i.roleIds.map((b)=>initialStore.rolesById[b]).filter((b)=>!!b);
    if (c.length > 0) {
        const b = await routeOk(deps, {
            type: "GROUP_ROLES_CREATE_BATCH",
            chatId: i.id,
            items: c
        });
        l = Array.isArray(b.roles) ? b.roles : l;
    }
    s.activateChat !== !1 && await routeOk(deps, {
        type: "GROUP_CHAT_SWITCH",
        chatId: i.id
    }), s.openTeamPage !== !1 && await deps.openTeamPage();
    const u = await deps.loadStore(), p = await postTask({
        chatId: i.id,
        target: a.target ?? "all",
        content: Ut(a.content, "任務內容不能為空"),
        reference: a.reference
    }, u, deps), d = requireMessage(p.message), w = s.waitForReplies === !0 ? await waitForTask({
        chatId: i.id,
        messageId: d.id,
        timeoutMs: readPositiveNumber(s.timeoutMs)
    }, deps) : readTaskResult(await deps.loadStore(), i.id, d.id);
    return {
        chat: chatSummary(i, await deps.loadStore()),
        roles: l.map(roleSummary),
        taskMessage: {
            id: d.id,
            chatId:i.id,
            stTask:!s.waitForReplies || !!w.timedOut,
            content: d.content,
            status: d.status
        },
        replies: w.replies, reports:w.reports,
        warnings: "timedOut" in w && w.timedOut ? [
            "任務等待超時，返回部分回覆。"
        ] : void 0
    };
}
async function resolveRunChat(chatInput, store, deps) {
    const n = isControlRecord(chatInput.reuse) ? chatInput.reuse : void 0, o = jr(n == null ? void 0 : n.strategy) ?? "none";
    if (o === "by-id") {
        const s = store.chatsById[Ut(n == null ? void 0 : n.chatId, "缺少復用群聊 ID")];
        if (!s) throw new Error("找不到要復用的群聊");
        return s;
    }
    if (o === "by-name") {
        const s = Ut(chatInput.name, "群聊名稱不能為空"), i = store.chatOrder.map((c)=>store.chatsById[c]).find((c)=>(c == null ? void 0 : c.name) === s);
        if (i) return i;
    }
    const a = await routeOk(deps, {
        type: "GROUP_CHAT_CREATE",
        name: jr(chatInput.name) ?? "智能體任務群聊",
        description: jr(chatInput.description),
        mode: Qf(chatInput.mode)
    });
    return requireChat(a.chat);
}
function readTaskResult(store, t, r) {
    var l;
    const n = store.chatsById[t];
    if (!n) throw new Error(`找不到群聊：${t}`);
    const o = store.messagesById[r];
    if (!o || o.chatId !== n.id || o.type !== "user") throw new Error(`找不到任務訊息：${r}`);
    const a = (l = o.targetRoleIds) != null && l.length ? o.targetRoleIds : [
        ...n.roleIds
    ], s = n.messageIds.map((u)=>store.messagesById[u]).filter((u)=>!!(u && u.type === "assistant" && u.sourceMessageId === o.id && u.roleId)), i = o.senderRoleId || s.length > 0 ? s : inferRepliesAfterTask(store, n, o, a), c = o.deliveryStatus ?? {};
    return {
        chatId: n.id,
        messageId: o.id,
        waveActive: n.otWave?.messageId === o.id,
        status: o.status,
        targetRoleIds: a,
        pendingRoleIds: a.filter((u)=>c[u] === "pending" || c[u] === "sent"),
        receivedRoleIds: a.filter((u)=>c[u] === "received"),
        errorRoleIds: a.filter((u)=>c[u] === "error"),
        replies: i.map((u)=>{
            const p = u.roleId ? store.rolesById[u.roleId] : void 0;
            return {
                messageId: u.id,
                roleId: u.roleId ?? "",
                roleName: u.roleName ?? (p == null ? void 0 : p.name) ?? "未知人員",
                content: u.content,
                status: u.status,
                conversationUrl: p == null ? void 0 : p.geminiConversationUrl
            };
        })
    };
}
function inferRepliesAfterTask(store, chat, taskMessage, targetRoleIds) {
    const o = chat.messageIds.indexOf(taskMessage.id);
    if (o < 0) return [];
    const a = new Set(targetRoleIds), s = [];
    for(let i = o + 1; i < chat.messageIds.length; i += 1){
        const c = store.messagesById[chat.messageIds[i]];
        if (c) {
            if (c.type === "user") break;
            c.type === "assistant" && c.roleId && a.has(c.roleId) && s.push(c);
        }
    }
    return s;
}
function buildTaskRaw(store, t, target, content) {
    if (target === "all") return `@所有人 ${content}`;
    if (isControlRecord(target) && Array.isArray(target.roleNames)) return `${target.roleNames.map((o)=>`@${String(o)}`).join(" ")} ${content}`;
    if (isControlRecord(target) && Array.isArray(target.roleIds)) {
        const o = target.roleIds.map((a)=>store.rolesById[String(a)]).filter((a)=>!!(a && a.chatId === t)).map((a)=>`@${a.name}`);
        if (o.length === 0) throw new Error("沒有找到可傳送的目標人員");
        return `${o.join(" ")} ${content}`;
    }
    throw new Error("不支持的任務目標");
}
async function waitForReadyRoles(e, timeoutMs, deps) {
    const n = deps.now();
    for(; deps.now() - n <= timeoutMs;){
        const l = await (deps.loadTaskView?.(e) ?? deps.loadStore()), u = l.chatsById[e];
        if (!u) throw new Error(`找不到群聊：${e}`);
        const d = u.roleIds.map((h)=>l.rolesById[h]).filter((h)=>!!h).filter((h)=>h.modelSource !== "external"), v = deps.runtimeFrames.list(), w = d.filter((h)=>v.some((y)=>y.chatId === u.id && y.roleId === h.id && y.ready)).map((h)=>h.id), b = d.filter((h)=>h.status === "error").map((h)=>h.id), R = d.map((h)=>h.id).filter((h)=>!w.includes(h) && !b.includes(h));
        if (R.length === 0) return {
            chatId: e,
            readyRoleIds: w,
            pendingRoleIds: R,
            failedRoleIds: b,
            timedOut: !1
        };
        await deps.waitFor(Jf);
    }
    const o = await (deps.loadTaskView?.(e) ?? deps.loadStore()), a = o.chatsById[e], s = deps.runtimeFrames.list(), i = (a == null ? void 0 : a.roleIds) ?? [], c = i.filter((l)=>s.some((u)=>u.chatId === e && u.roleId === l && u.ready));
    return {
        chatId: e,
        readyRoleIds: c,
        pendingRoleIds: i.filter((l)=>!c.includes(l)),
        failedRoleIds: i.filter((l)=>{
            var u;
            return ((u = o.rolesById[l]) == null ? void 0 : u.status) === "error";
        }),
        timedOut: !0
    };
}
async function routeOk(e, t) {
    const r = await e.routeRuntimeMessage(t);
    if ((r == null ? void 0 : r.ok) === !1) throw new Error(r.error || `${t.type} 執行失敗`);
    return r;
}
function chatSummary(chat, store) {
    if (chat) return {
        id: chat.id,
        name: chat.name,
        description: chat.description,
        mode: chat.mode,
        status: chat.status,
        roleCount: chat.roleIds.length,
        messageCount: chat.messageIds.length,
        current: store.currentChatId === chat.id,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt
    };
}
function chatDetails(store, chatId) {
    const r = store.chatsById[chatId];
    if (!r) throw new Error(`找不到群聊：${chatId}`);
    return {
        chat: chatSummary(r, store),
        roles: r.roleIds.map((n)=>store.rolesById[n]).filter((n)=>!!n).map(roleSummary),
        messages: r.messageIds.map((n)=>store.messagesById[n]).filter(Boolean)
    };
}
function roleSummary(e) {
    return {
        id: e.id,
        name: e.name,
        description: e.description,
        chatSite: e.chatSite,
        modelSource: e.modelSource,
        status: e.status,
        conversationUrl: e.geminiConversationUrl
    };
}
function oo(e, t) {
    return Ut(Lt(e, "缺少命令參數")[t], `缺少 ${t}`);
}
function Lt(e, t) {
    if (!isControlRecord(e)) throw new Error(t);
    return e;
}
function Ut(e, t) {
    const r = jr(e);
    if (!r) throw new Error(t);
    return r;
}
function jr(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function readPositiveNumber(e) {
    return typeof e == "number" && Number.isFinite(e) && e > 0 ? e : void 0;
}
function Qf() {
    return "collaborative";
}
function requireChat(e) {
    if (!isControlRecord(e) || typeof e.id != "string" || !Array.isArray(e.roleIds)) throw new Error("群聊建立返回格式無效");
    return e;
}
function requireMessage(e) {
    if (!isControlRecord(e) || typeof e.id != "string" || e.type !== "user") throw new Error("任務訊息返回格式無效");
    return e;
}
function HE(error) {
    const t = error instanceof Error ? error.message : String(error);
    return t.includes("找不到群聊") ? "chat_not_found" : t.includes("找不到人員") ? "role_not_found" : t.includes("不支持") ? "invalid_request" : "internal_error";
}
const JE = 2e3, WE = 6e4;

