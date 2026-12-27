function Mk(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}
async function Nk(e, t, r = !1) {
    const n = e.now(), { store: o, result: a } = await mutateStore((i)=>{
        const c = requireStoredChat(i, t.chatId), l = jn(i, c.id, t.flowId);
        if (kf(i, c, l), !r) {
            const v = i.activeOrchestrationRunIdByChatId[c.id], w = v ? i.orchestrationRunsById[v] : void 0;
            if (w && w.status === "pending") throw new Error("該群聊已有運行中的編排");
            if (w && w.status === "running") {
                if (Wk(i, c, w)) throw new Error("該群聊已有運行中的編排");
                Kk(i, c, w, n);
            }
            v && !w && delete i.activeOrchestrationRunIdByChatId[c.id];
        }
        const u = Rf(t.maxNodeExecutions ?? l.maxNodeExecutions), p = {
            id: e.newId("msg"),
            chatId: c.id,
            seq: c.nextMessageSeq,
            type: "user",
            content: t.task.trim(),
            targetRoleIds: [],
            mentionedRoleIds: [],
            mentionsAll: !1,
            orchestrationKind: "task",
            createdAt: n,
            status: "received"
        };
        if (!p.content) throw new Error("編排任務不能為空");
        const d = {
            id: e.newId("run"),
            chatId: c.id,
            flowId: l.id,
            status: "pending",
            currentRound: 1,
            maxNodeExecutions: u,
            maxRounds: u,
            stageRuns: [],
            createdAt: n,
            updatedAt: n
        };
        return p.orchestrationRunId = d.id, p.orchestrationRound = 1, i.messagesById[p.id] = p, c.messageIds.push(p.id), c.nextMessageSeq += 1, i.orchestrationRunsById[d.id] = d, r || (i.activeOrchestrationRunIdByChatId[c.id] = d.id, c.status = "running"), c.updatedAt = n, {
            run: d,
            stageIndices: Cf(l)
        };
    });
    r || await e.broadcastStoreUpdated(o), await $o(e, a.run.id, a.stageIndices);
    const s = await mutateStore((i)=>i.orchestrationRunsById[a.run.id]);
    return {
        store: s.store,
        run: s.result
    };
}
async function $k(e, t) {
    const r = e.now(), n = await mutateStore((o)=>{
        const a = requireStoredChat(o, t), s = o.activeOrchestrationRunIdByChatId[a.id], i = s ? o.orchestrationRunsById[s] : void 0;
        if (i) {
            i.status = "stopped", i.updatedAt = r, i.completedAt = r;
            for (const c of i.stageRuns)if (c.status === "running" || c.status === "pending" || c.status === "error") {
                c.status = "skipped", c.completedAt = r;
                for (const l of Object.values(c.roleRuns))(l.status === "running" || l.status === "pending" || l.status === "error") && (l.status = "skipped", l.completedAt = r);
            }
            delete o.activeOrchestrationRunIdByChatId[a.id];
            for (const c of getChatRoles(o, a))c.status === "thinking" && (c.status = "stopped", delete c.lastPromptMessageId, delete c.replyAttemptId, c.updatedAt = r);
            return a.status = e.getChatStatusFromRoles(o, a), a.updatedAt = r, i;
        }
    });
    return await e.broadcastStoreUpdated(n.store), {
        store: n.store,
        run: n.result
    };
}
async function Pk(e, t) {
    const r = e.now(), n = await mutateStore((a)=>{
        const s = requireStoredChat(a, t.chatId), i = Zk(a, s, t.runId);
        if (!i) throw new Error("找不到可繼續的編排");
        if (i.status !== "stopped") throw new Error("只有已停止的編排可以繼續");
        const c = jn(a, s.id, i.flowId);
        kf(a, s, c);
        const l = _s(i);
        if (i.status = "running", delete i.completedAt, delete i.error, i.updatedAt = r, a.activeOrchestrationRunIdByChatId[s.id] = i.id, s.status = "running", s.updatedAt = r, !l) return {
            run: i,
            stageIndices: Cf(c)
        };
        if (l.status === "skipped" || l.status === "error" || l.status === "pending" || l.status === "running") return nR(i, l), {
            run: i,
            stageIndices: [
                l.stageIndex
            ]
        };
        const u = Po(a, s, i, l, r);
        return {
            run: i,
            stageIndices: u.next ? u.stageIndices : []
        };
    });
    await e.broadcastStoreUpdated(n.store), n.result.stageIndices.length > 0 && await $o(e, n.result.run.id, n.result.stageIndices);
    const o = await mutateStore((a)=>a.orchestrationRunsById[n.result.run.id]);
    return {
        store: o.store,
        run: o.result
    };
}
async function Sf(e, t) {
    var a;
    if (!t.promptMessageId) return;
    const r = t.promptMessageId, n = e.now(), o = await mutateStore((s)=>{
        const i = requireStoredChat(s, t.chatId), c = s.activeOrchestrationRunIdByChatId[i.id], l = c ? s.orchestrationRunsById[c] : void 0;
        if (!l || l.status !== "running") return {
            next: !1
        };
        const u = Do(l, t.roleId, r);
        if (!u || u.status !== "running") return {
            next: !1
        };
        const p = u.roleRuns[t.roleId];
        if (!p || p.messageId !== r || p.status !== "running") return {
            next: !1
        };
        if (t.replyMessage) {
            const d = s.messagesById[t.replyMessage.id];
            d && (d.orchestrationRunId = l.id, d.orchestrationRound = u.round, d.orchestrationStageId = u.stageId, d.orchestrationStageIndex = u.stageIndex);
        }
        if (p.status = "completed", p.completedAt = n, l.updatedAt = n, u.kind === "review") {
            if (t.quiet) return otQuietReview(s, i, l, u, p, n);
            const d = t.replyMessage;
            if (!d) return {
                next: !1
            };
            const v = parseReviewDecision(d.content);
            return v.ok ? (u.reviewResults ?? (u.reviewResults = []), u.reviewResults.push({
                round: u.round,
                stageRunId: u.stageId,
                reviewerRoleId: t.roleId,
                messageId: d.id,
                ...v.decision,
                createdAt: n
            }), u.status = "completed", u.completedAt = n, qk(s, i, l, u, v.decision.decision, n)) : (p.status = "error", p.error = v.error, u.status = "error", l.status = "error", l.error = v.error, l.updatedAt = n, i.status = "error", i.updatedAt = n, {
                next: !1
            });
        }
        return Ef(u) ? (u.status = "completed", u.completedAt = n, Po(s, i, l, u, n)) : {
            next: !1
        };
    });
    return await e.broadcastStoreUpdated(o.store), await ((a = e.promptDeliveryLimiter) == null ? void 0 : a.complete(t.chatId, r, t.roleId)), o.result.next && await $o(e, o.result.runId, o.result.stageIndices), o.store;
}
async function Io(e, t) {
    var s;
    if (!t.promptMessageId) {
        e.log.warn("orchestration-diagnostic:role-error:missing-message-id", t);
        return;
    }
    const r = t.promptMessageId, n = e.now(), { store: o, result: a } = await mutateStore((i)=>{
        const c = requireStoredChat(i, t.chatId), l = i.activeOrchestrationRunIdByChatId[c.id], u = l ? i.orchestrationRunsById[l] : void 0;
        if (!u || u.status !== "running") return !1;
        const p = Do(u, t.roleId, r), d = p == null ? void 0 : p.roleRuns[t.roleId];
        return !p || !d || d.messageId !== r || d.status !== "running" ? !1 : (d.status = "error", d.error = t.error, d.completedAt = n, p.status = "error", u.status = "error", u.error = t.error, u.updatedAt = n, c.status = "error", c.updatedAt = n, !0);
    });
    return e.log.warn("orchestration-diagnostic:role-error:mark-result", {
        chatId: t.chatId,
        roleId: t.roleId,
        promptMessageId: r,
        error: t.error,
        marked: a
    }), a && (await e.broadcastStoreUpdated(o), await ((s = e.promptDeliveryLimiter) == null ? void 0 : s.complete(t.chatId, r, t.roleId))), a ? o : void 0;
}
async function xf(e, t, r) {
    const n = e.now(), o = await mutateStore((s)=>{
        const i = requireStoredChat(s, t), c = Mf(s, i), l = rR(c, r);
        if (l) return {
            runId: c.id,
            stageIndex: l.stageIndex,
            alreadyRestarting: !0
        };
        const u = Nf(c, r);
        if (!u) throw new Error("找不到可重試的編排節點");
        return oR(c, u), aR(u, n), c.status = "running", delete c.error, delete c.completedAt, c.updatedAt = n, i.status = "running", i.updatedAt = n, {
            runId: c.id,
            stageIndex: u.stageIndex,
            alreadyRestarting: !1
        };
    });
    return o.result.alreadyRestarting ? {
        store: o.store
    } : (await e.broadcastStoreUpdated(o.store), {
        store: (await ys(e, o.result.runId, o.result.stageIndex)).store
    });
}
async function Dk(e, t, r) {
    const n = e.now(), o = await mutateStore((a)=>{
        const s = requireStoredChat(a, t), i = Mf(a, s), c = Nf(i, r);
        if (!c) throw new Error("找不到可跳過的編排節點");
        c.status = "skipped", c.completedAt = n;
        for (const l of Object.values(c.roleRuns))l.status !== "completed" && (l.status = "skipped", l.completedAt = n);
        return i.status = "running", delete i.error, i.updatedAt = n, Po(a, s, i, c, n);
    });
    return await e.broadcastStoreUpdated(o.store), o.result.next && await $o(e, o.result.runId, o.result.stageIndices), {
        store: o.store
    };
}
async function Uk(e, t) {
    return xf(e, t);
}
async function $o(e, t, r) {
    for (const n of Of(r))await ys(e, t, n);
}
async function ys(e, t, r, n = 0) {
    var i;
    const o = e.now(), a = Vk(e, n), s = await mutateStore((c)=>{
        const l = c.orchestrationRunsById[t];
        if (!l || l.status !== "pending" && l.status !== "running") return {
            deliveries: [],
            externalDeliveries: []
        };
        const u = requireStoredChat(c, l.chatId);
        if (c.activeOrchestrationRunIdByChatId[u.id] !== l.id) return {
            deliveries: [],
            externalDeliveries: []
        };
        const d = jn(c, u.id, l.flowId).stages[r];
        if (!d) return bo(c, u, l, o), {
            deliveries: [],
            externalDeliveries: []
        };
        if (l.stageRuns.length >= mc(l)) return Tf(c, u, l, `已達到最大節點執行數（${mc(l)}），流程可能存在未收斂的循環。`, o), {
            deliveries: [],
            externalDeliveries: []
        };
        const v = lR(c, u, l);
        if (!v) throw new Error("找不到編排任務訊息");
        const w = Gk(d), b = Hk(c, u, w, e);
        if (b) return {
            deliveries: [],
            externalDeliveries: [],
            retry: {
                ...b,
                chatId: u.id,
                delayMs: a,
                retryCount: n + 1
            }
        };
        sR(l, r);
        const R = Fk(e, c, u, l, d, r, v.content, o);
        R.targetRoleIds = w, R.mentionedRoleIds = w, R.mentionsAll = !1, R.deliveryStatus = Object.fromEntries(w.map((T)=>[
                T,
                "pending"
            ])), R.status = w.length > 0 ? "pending" : "received", c.messagesById[R.id] = R, u.messageIds.push(R.id), u.nextMessageSeq += 1;
        const h = {
            stageId: d.id,
            stageIndex: r,
            kind: d.kind,
            round: l.currentRound,
            status: "running",
            roleRuns: {},
            startedAt: o
        };
        l.stageRuns.push(h), l.status = "running", l.updatedAt = o, u.status = "running", u.updatedAt = o;
        const y = [], m = [], _ = getChatMessages(c, u), k = getChatRoles(c, u);
        for (const T of w){
            const I = requireRole(c, u.id, T);
            h.roleRuns[I.id] = {
                roleId: I.id,
                status: "running",
                messageId: R.id,
                startedAt: o
            };
            try {
                const E = wo({
                    store: c,
                    chat: u,
                    role: I,
                    userMessage: R,
                    roles: k,
                    messages: _,
                    timestamp: o,
                    newId: e.newId,
                    runtimeFrames: e.runtimeFrames
                });
                E.delivery && y.push(E.delivery), E.externalDelivery && m.push(E.externalDelivery), I.status = "thinking", I.lastPromptMessageId = R.id, I.replyAttemptId = E.replyAttemptId, I.updatedAt = o;
            } catch (E) {
                h.roleRuns[I.id].status = "error", h.roleRuns[I.id].error = E instanceof Error ? E.message : String(E), I.status = "error", delete I.lastPromptMessageId, delete I.replyAttemptId;
            }
        }
        const x = Object.values(h.roleRuns).find((T)=>T.status === "error");
        return x ? (y.length = 0, m.length = 0, h.status = "error", h.completedAt = o, l.status = "error", l.error = x.error ?? "節點投遞失敗", u.status = "error") : (w.length === 0 || Ef(h)) && (h.status = w.length === 0 ? "skipped" : "error", h.completedAt = o, h.status === "error" && (l.status = "error", l.error = "節點沒有可投遞人員", u.status = "error")), {
            deliveries: y,
            externalDeliveries: m
        };
    });
    if (s.result.retry) {
        e.log.warn("orchestration-stage:preparation-retry-scheduled", {
            chatId: s.result.retry.chatId,
            roleId: s.result.retry.roleId,
            roleName: s.result.retry.roleName,
            runId: t,
            stageIndex: r,
            retryCount: s.result.retry.retryCount,
            delayMs: s.result.retry.delayMs,
            reason: s.result.retry.reason
        });
        const c = await ((i = e.requestRoleRecovery) == null ? void 0 : i.call(e, s.result.retry.chatId, s.result.retry.roleId, s.result.retry.reason).catch(()=>!1));
        return e.log.warn("orchestration-diagnostic:stage-preparation-recovery-result", {
            chatId: s.result.retry.chatId,
            roleId: s.result.retry.roleId,
            roleName: s.result.retry.roleName,
            runId: t,
            stageIndex: r,
            recovered: c ?? !1,
            reason: s.result.retry.reason
        }), c || await Jk(e, s.result.retry.delayMs), ys(e, t, r, n + 1);
    }
    await e.broadcastStoreUpdated(s.store), e.log.warn("orchestration-diagnostic:stage-deliveries-start", {
        runId: t,
        stageIndex: r,
        localDeliveries: s.result.deliveries.map((c)=>({
                chatId: c.message.chatId,
                roleId: c.roleId,
                chatSite: c.chatSite,
                messageId: c.message.messageId,
                replyAttemptId: c.message.replyAttemptId,
                tabId: c.tabId,
                frameId: c.frameId,
                payloadChatId: c.message.chatId,
                payloadRoleId: c.message.roleId
            })),
        externalDeliveries: s.result.externalDeliveries.map((c)=>({
                chatId: c.chatId,
                roleId: c.roleId,
                model: c.model,
                messageId: c.messageId
            }))
    }), await zk(e, s.result.deliveries);
    for (const c of s.result.externalDeliveries)Bk(e, c).catch((l)=>{
        e.log.warn("orchestration-external:failed", {
            chatId: c.chatId,
            roleId: c.roleId,
            messageId: c.messageId,
            error: l instanceof Error ? l.message : String(l)
        });
    });
    return {
        store: s.store,
        deliveries: s.result.deliveries,
        externalDeliveries: s.result.externalDeliveries
    };
}
async function zk(e, t) {
    await Promise.all(t.map((r)=>{
        const n = ()=>jk(e, r);
        return e.promptDeliveryLimiter ? e.promptDeliveryLimiter.enqueue({
            chatId: r.message.chatId,
            messageId: r.message.messageId,
            roleId: r.roleId,
            chatSite: r.chatSite,
            send: n
        }) : n().then(()=>{});
    }));
}
async function jk(e, t) {
    return await fc(t.message.chatId, t.roleId, t.message.messageId, t.message.replyAttemptId) ? sendPromptDeliveryWithRetry({
        log: e.log,
        sendPrompt: e.sendPrompt,
        getLatestBinding: (n, o)=>e.runtimeFrames.getByRole(n, o),
        isDeliveryStillActive: fc,
        markDeliveryError: (n, o, a, s)=>Io(e, {
                chatId: n,
                roleId: o,
                promptMessageId: a,
                error: s
            }).then(()=>{}),
        requestRoleRecovery: e.requestRoleRecovery,
        waitForRetry: e.waitForRetry
    }, {
        chatId: t.message.chatId,
        messageId: t.message.messageId,
        delivery: t,
        retryDelaysMs: e.deliveryRetryDelaysMs ?? DEFAULT_PROMPT_DELIVERY_RETRY_DELAYS_MS
    }) : !1;
}
async function Bk(e, t) {
    const r = e.externalModelClient;
    if (!r) {
        await Io(e, {
            chatId: t.chatId,
            roleId: t.roleId,
            promptMessageId: t.messageId,
            error: "外部智能體客戶端不可用"
        });
        return;
    }
    try {
        const n = await r.complete({
            model: t.model,
            prompt: t.prompt
        }), o = e.now(), a = await mutateStore((s)=>{
            var v;
            const i = requireStoredChat(s, t.chatId), c = requireRole(s, i.id, t.roleId), l = s.orchestrationRunsById[s.activeOrchestrationRunIdByChatId[i.id]], u = l ? Do(l, c.id, t.messageId) : void 0;
            if (c.lastPromptMessageId !== t.messageId || c.replyAttemptId !== t.replyAttemptId) return;
            const stAnswer = stReply(s, i, c, t.messageId, n.content);
            if (stAnswer.trim() === "<ST_QUIET>" || otQuietMatch(stAnswer, t.replyAttemptId)) return otFinishQuiet(e, s, i, c, t.messageId, o);
            const p = {
                id: e.newId("msg"),
                chatId: i.id,
                seq: i.nextMessageSeq,
                type: "assistant",
                content: stAnswer,
                contentFormat: "markdown",
                roleId: c.id,
                roleName: c.name,
                orchestrationRunId: l == null ? void 0 : l.id,
                orchestrationRound: u == null ? void 0 : u.round,
                orchestrationStageId: u == null ? void 0 : u.stageId,
                orchestrationStageIndex: u == null ? void 0 : u.stageIndex,
                createdAt: o,
                status: "received"
            };
            s.messagesById[p.id] = p, i.messageIds.push(p.id), i.nextMessageSeq += 1;
            const d = s.messagesById[t.messageId];
            return (v = d == null ? void 0 : d.deliveryStatus) != null && v[c.id] && (d.deliveryStatus[c.id] = "received"), c.status = "ready", c.lastReplyAt = o, c.updatedAt = o, delete c.lastPromptMessageId, delete c.replyAttemptId, i.status = e.getChatStatusFromRoles(s, i), i.updatedAt = o, p;
        });
        await e.broadcastStoreUpdated(a.store), a.result && await Sf(e, {
            chatId: t.chatId,
            roleId: t.roleId,
            promptMessageId: t.messageId,
            replyMessage: a.result.quiet ? undefined : a.result,
            quiet: !!a.result.quiet
        });
    } catch (n) {
        await Io(e, {
            chatId: t.chatId,
            roleId: t.roleId,
            promptMessageId: t.messageId,
            error: n instanceof Error ? n.message : String(n)
        });
    }
}
function Fk(e, t, r, n, o, a, s, i) {
    const c = o.kind === "review" ? bk({
        userTask: s,
        currentStage: o,
        language: t.settings.language
    }) : Ik({
        userTask: s,
        currentStage: o,
        previousReviewResult: Lk(n),
        language: t.settings.language
    });
    return {
        id: e.newId("msg"),
        chatId: r.id,
        seq: r.nextMessageSeq,
        type: "user",
        content: c,
        orchestrationRunId: n.id,
        orchestrationRound: n.currentRound,
        orchestrationStageId: o.id,
        orchestrationStageIndex: a,
        orchestrationKind: o.kind === "review" ? "review" : "role",
        createdAt: i,
        status: "pending"
    };
}
function Lk(e) {
    for (const t of [
        ...e.stageRuns
    ].reverse()){
        const r = t.reviewResults, n = r ? r[r.length - 1] : void 0;
        if (n) return n;
    }
}
function Po(e, t, r, n, o) {
    const a = jn(e, t.id, r.flowId), s = Yk(a, r, n.stageId);
    return s.length > 0 ? {
        next: !0,
        runId: r.id,
        stageIndices: s
    } : Aa(r) ? {
        next: !1
    } : (bo(e, t, r, o), {
        next: !1
    });
}
function qk(e, t, r, n, o, a) {
    var l;
    const s = jn(e, t.id, r.flowId), i = s.stages[n.stageIndex];
    if (!i) return Po(e, t, r, n, a);
    if (o === "fail" && Qk(r, i.id) >= hc(i)) {
        if (((l = i.review) == null ? void 0 : l.onMaxAttempts) !== "continue") return Tf(e, t, r, `審核未通過，已達到最大審核次數（${hc(i)} 次）`, a), {
            next: !1
        };
        const u = gc(s, n.stageId, "pass");
        return u.length > 0 ? {
            next: !0,
            runId: r.id,
            stageIndices: u
        } : (Aa(r) || bo(e, t, r, a), {
            next: !1
        });
    }
    const c = gc(s, n.stageId, o);
    return c.length > 0 ? {
        next: !0,
        runId: r.id,
        stageIndices: c
    } : (Aa(r) || bo(e, t, r, a), {
        next: !1
    });
}
function bo(e, t, r, n) {
    r.status = "completed", r.completedAt = n, r.updatedAt = n, delete e.activeOrchestrationRunIdByChatId[t.id], t.status = "ready", t.updatedAt = n;
}
function Tf(e, t, r, n, o) {
    r.status = "error", r.error = n, r.completedAt = o, r.updatedAt = o, delete e.activeOrchestrationRunIdByChatId[t.id], t.status = "error", t.updatedAt = o;
}
function jn(e, t, r) {
    const n = e.orchestrationFlowsById[r];
    if (!n || n.chatId !== t) throw new Error(`找不到編排流程：${r}`);
    return n;
}
function Zk(e, t, r) {
    if (r) {
        const a = e.orchestrationRunsById[r];
        return (a == null ? void 0 : a.chatId) === t.id ? a : void 0;
    }
    const n = e.activeOrchestrationRunIdByChatId[t.id], o = n ? e.orchestrationRunsById[n] : void 0;
    return (o == null ? void 0 : o.status) === "stopped" ? o : Object.values(e.orchestrationRunsById).filter((a)=>a.chatId === t.id && a.status === "stopped").sort((a, s)=>s.updatedAt - a.updatedAt)[0];
}
function kf(e, t, r) {
    var n, o, a;
    if (!Array.isArray(r.stages) || r.stages.length === 0) throw new Error("編排流程沒有可執行節點");
    for (const s of r.stages){
        if (s.kind === "roles" && s.roleIds.length === 0) throw new Error(`執行節點缺少人員：${s.name}`);
        if (s.kind === "review" && ((o = (n = s.review) == null ? void 0 : n.reviewerRoleIds) == null ? void 0 : o.length) !== 1) throw new Error(`複核節點必須綁定一個複核人員：${s.name}`);
        const i = s.kind === "review" ? ((a = s.review) == null ? void 0 : a.reviewerRoleIds) ?? [] : s.roleIds;
        for (const c of i)requireRole(e, t.id, c);
    }
}
function Gk(e) {
    return e.kind === "review" ? [
        iR(e)
    ] : e.roleIds;
}
function Hk(e, t, r, n) {
    for (const o of r){
        const a = requireRole(e, t.id, o);
        if (rr(a)) continue;
        const s = n.runtimeFrames.getByRole(t.id, a.id);
        if (!(s != null && s.ready)) return {
            roleId: a.id,
            roleName: a.name,
            reason: "人員 iframe 尚未就緒，請先恢復人員"
        };
    }
}
function Vk(e, t) {
    var n;
    const r = (n = e.deliveryRetryDelaysMs) != null && n.length ? e.deliveryRetryDelaysMs : DEFAULT_PROMPT_DELIVERY_RETRY_DELAYS_MS;
    return r[Math.min(t, r.length - 1)] ?? DEFAULT_PROMPT_DELIVERY_RETRY_DELAYS_MS[DEFAULT_PROMPT_DELIVERY_RETRY_DELAYS_MS.length - 1];
}
async function Jk(e, t) {
    if (!(t <= 0)) {
        if (e.waitForRetry) {
            await e.waitForRetry(t);
            return;
        }
        await new Promise((r)=>setTimeout(r, t));
    }
}
function Rf(e) {
    return typeof e != "number" || !Number.isFinite(e) ? defaultNodeExecutions : Math.min(maxNodeExecutions, Math.max(1, Math.floor(e)));
}
function _s(e) {
    return e.stageRuns[e.stageRuns.length - 1];
}
function Do(e, t, r) {
    return e.stageRuns.find((n)=>{
        const o = n.roleRuns[t];
        return n.status === "running" && (o == null ? void 0 : o.messageId) === r && o.status === "running";
    });
}
function Ef(e) {
    const t = Object.values(e.roleRuns);
    return t.length > 0 && t.every((r)=>r.status === "completed" || r.status === "skipped");
}
function Aa(e) {
    return e.stageRuns.some((t)=>t.status === "running");
}
async function fc(e, t, r, n) {
    const { result: o } = await mutateStore((a)=>{
        const s = requireStoredChat(a, e), i = requireRole(a, s.id, t);
        if (i.status === "stopped" || i.lastPromptMessageId !== r || n && i.replyAttemptId !== n) return !1;
        const c = a.activeOrchestrationRunIdByChatId[s.id], l = c ? a.orchestrationRunsById[c] : void 0;
        return !l || l.status !== "running" ? !1 : !!Do(l, t, r);
    });
    return o;
}
function Wk(e, t, r) {
    return r.stageRuns.some((n)=>n.status !== "running" ? !1 : Object.values(n.roleRuns).some((o)=>{
            if (o.status !== "running" || !o.messageId) return !1;
            const a = e.rolesById[o.roleId];
            return (a == null ? void 0 : a.chatId) === t.id && a.status === "thinking" && a.lastPromptMessageId === o.messageId;
        }));
}
function Kk(e, t, r, n) {
    r.status = "stopped", r.completedAt = n, r.updatedAt = n, r.error = r.error ?? "運行狀態已失效，已自動釋放";
    for (const o of r.stageRuns){
        (o.status === "running" || o.status === "pending") && (o.status = "skipped", o.completedAt = n);
        for (const a of Object.values(o.roleRuns))(a.status === "running" || a.status === "pending") && (a.status = "skipped", a.completedAt = n);
    }
    delete e.activeOrchestrationRunIdByChatId[t.id];
}
function Yk(e, t, r) {
    const n = new Map(e.stages.map((s, i)=>[
            s.id,
            i
        ])), a = ws(e).filter((s)=>s.sourceStageId === r && vs(s) !== "fail").map((s)=>s.targetStageId).filter((s)=>Xk(e, t, s)).map((s)=>n.get(s)).filter((s)=>typeof s == "number");
    return Of(a);
}
function Xk(e, t, r) {
    if (t.stageRuns.some((o)=>o.stageId === r && o.status === "running")) return !1;
    const n = eR(e).get(r) ?? [];
    return n.length <= 1 ? !0 : n.every((o)=>t.stageRuns.some((a)=>a.stageId === o && (a.status === "completed" || a.status === "skipped")));
}
function mc(e) {
    return Rf(e.maxNodeExecutions ?? e.maxRounds);
}
function hc(e) {
    var r;
    const t = (r = e.review) == null ? void 0 : r.maxAttempts;
    return typeof t != "number" || !Number.isFinite(t) ? defaultReviewAttempts : Math.min(maxNodeExecutions, Math.max(1, Math.floor(t)));
}
function Qk(e, t) {
    return e.stageRuns.filter((r)=>r.stageId === t && r.kind === "review").length;
}
function Cf(e) {
    const t = new Set(Af(e).map((n)=>n.targetStageId)), r = e.stages.map((n, o)=>t.has(n.id) ? void 0 : o).filter((n)=>typeof n == "number");
    return r.length > 0 ? r : [
        0
    ];
}
function eR(e) {
    const t = new Map;
    for (const r of Af(e))t.set(r.targetStageId, [
        ...t.get(r.targetStageId) ?? [],
        r.sourceStageId
    ]);
    return t;
}
function Af(e) {
    return ws(e).filter((t)=>vs(t) !== "fail");
}
function gc(e, t, r) {
    const n = new Map(e.stages.map((o, a)=>[
            o.id,
            a
        ]));
    return ws(e).filter((o)=>o.sourceStageId === t && tR(o, r)).map((o)=>n.get(o.targetStageId)).filter((o)=>typeof o == "number");
}
function tR(e, t) {
    const r = vs(e);
    return t === "pass" ? r !== "fail" : r === "fail";
}
function vs(e) {
    if (e.sourcePort === "pass" || e.sourcePort === "fail") return e.sourcePort;
}
function ws(e) {
    const t = new Set(e.stages.map((n)=>n.id));
    return (e.graph ? e.graph.edges : e.stages.slice(1).map((n, o)=>({
            sourceStageId: e.stages[o].id,
            targetStageId: n.id
        }))).filter((n)=>t.has(n.sourceStageId) && t.has(n.targetStageId) && n.sourceStageId !== n.targetStageId);
}
function Of(e) {
    return [
        ...new Set(e)
    ];
}
function Mf(e, t) {
    const r = e.activeOrchestrationRunIdByChatId[t.id], n = r ? e.orchestrationRunsById[r] : void 0;
    if (!n) throw new Error("該群聊沒有運行中的編排");
    return n;
}
function Nf(e, t) {
    const r = t ? [
        ...e.stageRuns
    ].reverse().find((n)=>n.stageId === t) : _s(e);
    if (!(!r || r.status !== "error" && r.status !== "running")) return r;
}
function rR(e, t) {
    const r = t ? [
        ...e.stageRuns
    ].reverse().find((n)=>n.stageId === t) : _s(e);
    return (r == null ? void 0 : r.status) === "pending" ? r : void 0;
}
function nR(e, t) {
    const r = e.stageRuns.indexOf(t);
    r >= 0 && e.stageRuns.splice(r);
}
function oR(e, t) {
    const r = e.stageRuns.indexOf(t);
    r >= 0 && e.stageRuns.splice(r + 1);
}
function aR(e, t) {
    e.status = "pending", e.startedAt = t, delete e.completedAt;
    for (const r of Object.values(e.roleRuns))r.status = "pending", r.startedAt = t, delete r.completedAt, delete r.error, delete r.messageId;
}
function sR(e, t) {
    const r = e.stageRuns.findIndex((n)=>n.stageIndex === t && n.status === "pending");
    r >= 0 && e.stageRuns.splice(r, 1);
}
function iR(e) {
    var r;
    const t = (r = e.review) == null ? void 0 : r.reviewerRoleIds[0];
    if (!t) throw new Error(`複核節點缺少複核人員：${e.name}`);
    return t;
}
function lR(e, t, r) {
    return getChatMessages(e, t).find((n)=>n.orchestrationRunId === r.id && n.orchestrationKind === "task");
}
const cR = 12e4, uR = [
    2e3,
    2e3,
    4e3,
    8e3,
    15e3
], dR = [
    2e3,
    8e3
];

