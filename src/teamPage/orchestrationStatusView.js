function createOrchestrationStatusView(deps) {
    const t = new Set;
    function n() {
        const f = deps.getCurrentChat();
        if (!f) return;
        const h = deps.getStore(), w = getVisibleRun(h, f.id);
        if (!w) return;
        const T = h.orchestrationFlowsById[w.run.flowId];
        if (!T) return;
        const R = readPrefs(f.id);
        return R.collapsed ? r(f, w.run, T) : u(f, w.run, T, R);
    }
    function r(f, h, w, T) {
        const R = document.createElement("button");
        R.type = "button", R.className = `orchestration-status orchestration-status-floating orchestration-status-collapsed orchestration-status-${h.status}`;
        const N = `${gu[h.status]} · ${currentNodeText(h, w)} · ${h.stageRuns.length} / ${bu(h)}`;
        return R.textContent = "編", R.title = N, R.setAttribute("aria-label", `${N}，點選展開`), R.addEventListener("click", ()=>{
            const G = {
                ...readPrefs(f.id),
                collapsed: !1
            };
            writePrefs(f.id, G), R.replaceWith(u(f, h, w, G));
        }), R;
    }
    function u(f, h, w, T) {
        const R = currentStageRun(h), N = document.createElement("section");
        N.className = `orchestration-status orchestration-status-floating orchestration-status-${h.status}`, N.dataset.runId = h.id, N.setAttribute("aria-label", "編排運行狀態"), applyFloatingPosition(N, T, {
            width: po,
            height: go
        });
        const G = document.createElement("div");
        G.className = "orchestration-status-header";
        const U = document.createElement("div");
        U.className = "orchestration-status-title";
        const O = document.createElement("span");
        O.className = "orchestration-status-drag-grip", O.textContent = "⋮⋮";
        const Y = document.createElement("span");
        let te = gu[h.status];
        h.status === "running" && h.updatedAt && Date.now() - h.updatedAt > 6e5 && (te = "編排運行超時"), Y.textContent = te, U.append(O, Y), G.append(U);
        const F = document.createElement("div");
        F.className = "orchestration-status-window-actions";
        const H = s(f, h, w, R);
        H && F.append(H);
        const K = l("－", "orchestration-status-collapse", ()=>{
            const Oe = {
                ...readPrefs(f.id),
                collapsed: !0
            };
            writePrefs(f.id, Oe), N.replaceWith(r(f, h, w));
        });
        K.setAttribute("aria-label", "收起編排狀態"), F.append(K), (h.status === "running" || h.status === "pending") && F.append(l("停止", "btn-danger", ()=>g("GROUP_ORCHESTRATION_STOP", {
                chatId: f.id
            }))), G.append(F), N.append(G), makeDraggable(N, G, f.id);
        const X = document.createElement("div");
        X.className = "orchestration-status-body", X.append(o(h, w, R));
        const se = a(h, w, R);
        se && X.append(se);
        const be = i(h, w);
        be && X.append(be), X.append(renderMiniFlow(h, w, deps.getStore(), y()));
        const Ee = document.createElement("button");
        return Ee.type = "button", Ee.className = "orchestration-status-resize", Ee.setAttribute("aria-label", "調整編排狀態大小"), makeResizable(N, Ee, f.id), N.append(X, Ee), N;
    }
    function o(f, h, w) {
        const T = document.createElement("div");
        T.className = "orchestration-status-progress";
        const R = document.createElement("div");
        R.className = "orchestration-status-count";
        const N = document.createElement("strong");
        N.textContent = `${f.stageRuns.length} / ${bu(f)}`;
        const G = document.createElement("span");
        G.textContent = "已執行節點數", R.append(N, G);
        const U = document.createElement("div");
        return U.className = "orchestration-status-node-index", U.textContent = `節點 ${w ? w.stageIndex + 1 : Math.min(f.stageRuns.length + 1, h.stages.length)} / ${Math.max(1, h.stages.length)}`, T.append(R, U), T;
    }
    function a(f, h, w) {
        var O, Y;
        if (!w) return;
        const T = h.stages[w.stageIndex];
        if (!T) return;
        const R = document.createElement("div");
        R.className = "orchestration-status-current";
        const N = document.createElement("div");
        N.className = "orchestration-status-current-label", N.textContent = w.status === "error" ? "失敗節點" : "當前節點";
        const G = document.createElement("div");
        G.className = "orchestration-status-current-main", G.textContent = T.kind === "review" ? `審核 · ${stageStatusLabel(T, y(), deps.getStore())}` : stageStatusLabel(T, y(), deps.getStore());
        const U = document.createElement("div");
        if (U.className = "orchestration-status-current-sub", U.textContent = ((O = T.description) == null ? void 0 : O.trim()) || c0(w), R.append(N, G, U), T.kind === "review") {
            const te = document.createElement("div");
            te.className = "orchestration-status-review-meta";
            const F = document.createElement("span");
            F.textContent = `審核次數 ${_o(f, T.id)} / ${reviewMaxAttempts(T)}`;
            const H = document.createElement("span");
            H.textContent = ((Y = T.review) == null ? void 0 : Y.onMaxAttempts) === "continue" ? "上限後：繼續往下走" : "上限後：停止流程", te.append(F, H), R.append(te);
        }
        return R;
    }
    function i(f, h) {
        if (f.status !== "running" && f.status !== "pending") return;
        const w = currentStageRun(f), T = w ? w.stageIndex + 1 : f.stageRuns.length, R = h.stages.slice(T).map((O)=>stageStatusLabel(O, y(), deps.getStore()));
        if (R.length === 0) return;
        const N = document.createElement("div");
        N.className = "orchestration-status-waiting";
        const G = document.createElement("span");
        G.textContent = "等待";
        const U = document.createElement("strong");
        return U.textContent = R.join("、"), N.append(G, U), N;
    }
    function s(f, h, w, T) {
        const R = document.createElement("div");
        return R.className = "orchestration-status-actions", h.status === "stopped" && (R.append(l("繼續", "btn-primary", ()=>x(f, h, w))), R.append(l("重新運行", "btn-ghost", ()=>E(f, h, w)))), h.status === "completed" && R.append(l("重新運行", "btn-primary", ()=>E(f, h, w))), (h.status === "error" || (T == null ? void 0 : T.status) === "error") && T && (T.kind === "review" ? R.append(l("重發", "btn-primary", ()=>C(f, T, "GROUP_ORCHESTRATION_RETRY_REVIEW", {
                chatId: f.id
            }))) : R.append(l("重發", "btn-primary", ()=>C(f, T, "GROUP_ORCHESTRATION_RETRY_STAGE", {
                chatId: f.id,
                stageId: T.stageId
            }))), R.append(l("跳過節點", "btn-ghost", ()=>g("GROUP_ORCHESTRATION_SKIP_STAGE", {
                chatId: f.id,
                stageId: T.stageId
            }))), R.append(l("重新運行", "btn-ghost", ()=>E(f, h, w)))), h.status === "running" && h.updatedAt && Date.now() - h.updatedAt > 10 * 60 * 1e3 && R.append(l("強制重置", "btn-danger", ()=>g("GROUP_ORCHESTRATION_STOP", {
                chatId: f.id
            }))), R.childElementCount > 0 ? R : void 0;
    }
    function l(f, h, w) {
        const T = document.createElement("button");
        return T.type = "button", T.className = `btn ${h}`, T.textContent = f, T.addEventListener("click", (R)=>{
            R.stopPropagation(), w();
        }), T;
    }
    function g(f, h) {
        deps.runCommand(f, h).catch((w)=>deps.showError(w instanceof Error ? w.message : String(w)));
    }
    function E(f, h, w) {
        const T = k(h) || w.description || w.name;
        runCommandWithReconnect(deps, {
            chat: f,
            roles: S(w),
            type: "GROUP_ORCHESTRATION_RUN",
            payload: {
                chatId: f.id,
                flowId: w.id,
                task: T
            },
            preconnectAll: !0
        }).catch((R)=>deps.showError(R instanceof Error ? R.message : String(R)));
    }
    function x(f, h, w) {
        runCommandWithReconnect(deps, {
            chat: f,
            roles: b(h, w),
            type: "GROUP_ORCHESTRATION_RESUME",
            payload: {
                chatId: f.id,
                runId: h.id
            },
            preconnectAll: !0
        }).catch((T)=>deps.showError(T instanceof Error ? T.message : String(T)));
    }
    function C(f, h, w, T) {
        const R = p(f, w, T);
        t.has(R) || (t.add(R), runCommandWithReconnect(deps, {
            chat: f,
            roles: d(h),
            type: w,
            payload: T,
            preconnectAll: !0
        }).catch((N)=>deps.showError(N instanceof Error ? N.message : String(N))).finally(()=>t.delete(R)));
    }
    function p(f, h, w) {
        return `${f.id}:${h}:${String(w.stageId ?? "")}`;
    }
    function b(f, h) {
        const w = currentStageRun(f);
        return w && (w.status === "skipped" || w.status === "error" || w.status === "pending" || w.status === "running") ? d(w) : S(h);
    }
    function d(f) {
        const h = y();
        return Object.keys(f.roleRuns).map((w)=>h.get(w)).filter((w)=>!!w);
    }
    function y() {
        return new Map(deps.getCurrentRoles().map((f)=>[
                f.id,
                f
            ]));
    }
    function S(f) {
        const h = y();
        return [
            ...new Set(f.stages.flatMap((T)=>T.roleIds))
        ].map((T)=>h.get(T)).filter((T)=>!!T);
    }
    function k(f) {
        var T, R;
        const h = deps.getStore(), w = h.chatsById[f.chatId];
        return (R = (T = w == null ? void 0 : w.messageIds.map((N)=>h.messagesById[N]).find((N)=>(N == null ? void 0 : N.orchestrationRunId) === f.id && N.orchestrationKind === "task")) == null ? void 0 : T.content) == null ? void 0 : R.trim();
    }
    return {
        renderOrchestrationStatus: n
    };
}
function renderMiniFlow(run, t, store, rolesById) {
    const u = svgEl("svg");
    u.classList.add("orchestration-mini-flow"), u.setAttribute("role", "img"), u.setAttribute("aria-label", "編排流程示意圖");
    const o = diagramNodes(t), a = o0(t), i = diagramBounds(o, a);
    u.setAttribute("viewBox", `${i.x} ${i.y} ${i.width} ${i.height}`);
    const s = svgEl("defs"), l = svgEl("marker");
    l.setAttribute("id", `orchestration-mini-arrow-${run.id}`), l.setAttribute("viewBox", "0 0 10 10"), l.setAttribute("refX", "8"), l.setAttribute("refY", "5"), l.setAttribute("markerWidth", "5"), l.setAttribute("markerHeight", "5"), l.setAttribute("orient", "auto-start-reverse");
    const g = svgEl("path");
    g.setAttribute("d", "M 0 0 L 10 5 L 0 10 z"), l.append(g), s.append(l), u.append(s);
    const E = new Map(o.map((b)=>[
            b.stage.id,
            b
        ]));
    for (const b of a){
        const d = E.get(b.sourceStageId), y = E.get(b.targetStageId);
        if (!d || !y) continue;
        const S = svgEl("path");
        S.classList.add("orchestration-mini-edge");
        const k = reviewEdgeBranch(b, t.stages);
        k && S.classList.add(`branch-${k}`), S.setAttribute("d", edgePath(d, y, b)), S.setAttribute("marker-end", `url(#orchestration-mini-arrow-${run.id})`), u.append(S), k && u.append(edgeLabel(d, y, b, k));
    }
    const x = currentStageRun(run), C = new Set(run.stageRuns.filter((b)=>b.status === "completed" || b.status === "skipped").map((b)=>b.stageId)), p = run.status === "error" ? x == null ? void 0 : x.stageId : void 0;
    for (const b of o){
        const d = b.stage.kind === "review" ? reviewNodeShape(b) : roleNodeShape(b);
        d.dataset.nodeId = b.stage.id, d.classList.add("orchestration-mini-node"), b.stage.id === (x == null ? void 0 : x.stageId) && d.classList.add("current"), C.has(b.stage.id) && d.classList.add("completed"), b.stage.id === p && d.classList.add("error"), u.append(d), u.append(nodeLabel(b, miniNodeLines(b.stage, store, rolesById, run)));
    }
    return u;
}
function roleNodeShape(node) {
    const t = svgEl("rect");
    return t.setAttribute("x", String(node.x)), t.setAttribute("y", String(node.y)), t.setAttribute("width", String(node.width)), t.setAttribute("height", String(node.height)), t.setAttribute("rx", "14"), t;
}
function reviewNodeShape(e) {
    const t = svgEl("polygon"), n = e.x + e.width / 2, r = e.y + e.height / 2;
    return t.setAttribute("points", `${n},${e.y} ${e.x + e.width},${r} ${n},${e.y + e.height} ${e.x},${r}`), t;
}
function nodeLabel(node, lines) {
    const n = svgEl("g");
    n.classList.add("orchestration-mini-label");
    const r = node.y + node.height / 2 - (lines.length - 1) * 8;
    for (const [u, o] of lines.entries()){
        const a = svgEl("text");
        a.setAttribute("x", String(node.x + node.width / 2)), a.setAttribute("y", String(r + u * 17)), a.setAttribute("text-anchor", "middle"), a.textContent = o, n.append(a);
    }
    return n;
}
function edgeLabel(source, target, n, branch) {
    const u = edgePoints(source, target, n), o = u[Math.floor(u.length / 2)], a = svgEl("g");
    a.classList.add("orchestration-mini-edge-label");
    const i = svgEl("rect");
    i.setAttribute("x", String(o.x - 24)), i.setAttribute("y", String(o.y - 12)), i.setAttribute("width", "48"), i.setAttribute("height", "20"), i.setAttribute("rx", "8");
    const s = svgEl("text");
    return s.setAttribute("x", String(o.x)), s.setAttribute("y", String(o.y + 3)), s.setAttribute("text-anchor", "middle"), s.textContent = branch === "pass" ? "通過" : "不通過", a.append(i, s), a;
}
function diagramNodes(flow) {
    var n, r;
    return ((r = (n = flow.graph) == null ? void 0 : n.stageNodes) != null && r.length ? flow.graph.stageNodes : flow.stages).map((u, o)=>{
        var a, i;
        return {
            stage: u,
            x: ((a = u.position) == null ? void 0 : a.x) ?? 40 + o * 170,
            y: ((i = u.position) == null ? void 0 : i.y) ?? (u.kind === "review" ? 52 : 64),
            width: u.kind === "review" ? 116 : 128,
            height: u.kind === "review" ? 90 : 64
        };
    });
}
function diagramBounds(nodes, edges) {
    const n = [], r = [];
    for (const s of nodes)n.push(s.x, s.x + s.width), r.push(s.y, s.y + s.height);
    for (const s of edges)for (const l of s.vertices ?? [])n.push(l.x), r.push(l.y);
    const u = Math.min(...n, 0) - 36, o = Math.min(...r, 0) - 36, a = Math.max(...n, 360) + 36, i = Math.max(...r, 180) + 36;
    return {
        x: u,
        y: o,
        width: a - u,
        height: i - o
    };
}
function o0(flow) {
    var t, n;
    return (n = (t = flow.graph) == null ? void 0 : t.edges) != null && n.length ? flow.graph.edges : flow.stages.slice(0, -1).map((r, u)=>({
            sourceStageId: r.id,
            targetStageId: flow.stages[u + 1].id
        }));
}
function edgePath(e, t, n) {
    return edgePoints(e, t, n).map((r, u)=>`${u === 0 ? "M" : "L"} ${r.x} ${r.y}`).join(" ");
}
function edgePoints(source, target, edge) {
    var i;
    const r = edge.sourcePort === "fail", u = r ? {
        x: source.x + source.width / 2,
        y: source.y + source.height
    } : {
        x: source.x + source.width,
        y: source.y + source.height / 2
    }, o = {
        x: target.x,
        y: target.y + target.height / 2
    };
    if ((i = edge.vertices) != null && i.length) return orthogonalPoints(u, edge.vertices, o);
    if (r) {
        const s = Math.max(source.y + source.height, target.y + target.height) + 58;
        return [
            u,
            {
                x: u.x,
                y: s
            },
            {
                x: o.x,
                y: s
            },
            o
        ];
    }
    if (Math.abs(u.y - o.y) < 8) return [
        u,
        o
    ];
    const a = u.x + Math.max(34, (o.x - u.x) / 2);
    return [
        u,
        {
            x: a,
            y: u.y
        },
        {
            x: a,
            y: o.y
        },
        o
    ];
}
function orthogonalPoints(e, t, n) {
    const r = [
        e
    ];
    let u = e;
    for (const o of t)u.x !== o.x && u.y !== o.y && r.push({
        x: o.x,
        y: u.y
    }), r.push(o), u = o;
    return u.x !== n.x && u.y !== n.y && r.push({
        x: n.x,
        y: u.y
    }), r.push(n), r;
}
function currentStageRun(e) {
    return [
        ...e.stageRuns
    ].reverse().find((t)=>t.status === "running" || t.status === "error") ?? e.stageRuns[e.stageRuns.length - 1];
}
function currentNodeText(e, t) {
    const n = currentStageRun(e), r = n ? t.stages[n.stageIndex] : void 0;
    return (r == null ? void 0 : r.kind) === "review" ? "審核" : (r == null ? void 0 : r.name) ?? "未開始";
}
function c0(e) {
    return e.status === "running" ? e.kind === "review" ? "正在判斷流程走向" : "正在執行" : e.status === "error" ? e.kind === "review" ? "審核失敗" : "節點失敗" : e.status === "skipped" ? "已停止，等待繼續" : e.status === "completed" ? "已完成" : "等待執行";
}
function getVisibleRun(store, t) {
    const n = store.activeOrchestrationRunIdByChatId[t], r = n ? store.orchestrationRunsById[n] : void 0;
    if (r) return {
        run: r
    };
    const u = Object.values(store.orchestrationRunsById).filter((o)=>o.chatId === t).sort((o, a)=>a.updatedAt - o.updatedAt)[0];
    return u ? {
        run: u
    } : void 0;
}
function stageStatusLabel(stage, rolesById, store) {
    var o;
    const u = (stage.kind === "review" ? ((o = stage.review) == null ? void 0 : o.reviewerRoleIds) ?? stage.roleIds : stage.roleIds).map((a)=>f0(rolesById.get(a), a, store));
    return u.length > 0 ? u.join("、") : stage.name;
}
function miniNodeLines(stage, store, rolesById, run) {
    var s;
    const u = stage.kind === "review" ? ((s = stage.review) == null ? void 0 : s.reviewerRoleIds) ?? stage.roleIds : stage.roleIds, o = u[0] ? rolesById.get(u[0]) : void 0, a = (o == null ? void 0 : o.name) ?? stage.name, i = o ? vo(o, store) : "";
    return stage.kind === "review" ? [
        a,
        i,
        reviewAttemptText(run, stage)
    ].filter(Boolean) : u.length > 1 ? [
        a,
        `${u.length} 人 · ${i}`
    ].filter(Boolean) : [
        a,
        i
    ].filter(Boolean);
}
function f0(e, t, n) {
    return e ? `${e.name}（${vo(e, n)}）` : t;
}
function vo(e, t) {
    return e.modelSource === "external" && e.externalModelId ? m0(t.settings.externalModelsById[e.externalModelId]) : h0(e.chatSite ?? t.settings.defaultChatSite);
}
function m0(e) {
    return (e == null ? void 0 : e.name) ?? "API";
}
function h0(e) {
    return e === "chatgpt" ? "ChatGPT" : e === "claude" ? "Claude" : e === "deepseek" ? "DeepSeek" : e === "grok" ? "Grok" : "Gemini";
}
function bu(e) {
    return e.maxNodeExecutions ?? e.maxRounds;
}
function reviewMaxAttempts(e) {
    var n;
    const t = (n = e.review) == null ? void 0 : n.maxAttempts;
    return typeof t != "number" || !Number.isFinite(t) ? defaultReviewAttempts : Math.max(1, Math.floor(t));
}
function _o(e, t) {
    return e.stageRuns.filter((n)=>n.stageId === t && n.kind === "review").length;
}
function reviewAttemptText(e, t) {
    return `${_o(e, t.id)}/${reviewMaxAttempts(t)}`;
}
function reviewEdgeBranch(e, t) {
    const n = t.find((r)=>r.id === e.sourceStageId);
    if ((n == null ? void 0 : n.kind) === "review") return e.sourcePort === "fail" ? "fail" : "pass";
}
function applyFloatingPosition(element, prefs, defaults) {
    const r = clampNumber(prefs.width ?? defaults.width, bo, xo), u = clampNumber(prefs.height ?? defaults.height, Eo, yo);
    if (element.style.width = `${r}px`, element.classList.contains("orchestration-status-collapsed") || (element.style.height = `${u}px`), typeof prefs.x == "number" && typeof prefs.y == "number") {
        const o = clampViewportPosition(prefs.x, prefs.y, r, u);
        element.style.left = `${o.x}px`, element.style.top = `${o.y}px`, element.style.right = "auto", element.style.bottom = "auto";
    }
}
function makeDraggable(card, handle, chatId, options = {}) {
    const u = options.persistSize ?? !0;
    let o = !1;
    return handle.addEventListener("mousedown", (a)=>{
        if (a.button !== 0) return;
        const i = a.target instanceof HTMLElement ? a.target : void 0;
        if (i != null && i.closest("button") && i !== handle) return;
        const s = card.getBoundingClientRect(), l = a.clientX, g = a.clientY, E = s.left, x = s.top;
        let C = !1;
        const p = (d)=>{
            if (Math.abs(d.clientX - l) <= 3 && Math.abs(d.clientY - g) <= 3) return;
            C || (C = !0, card.style.left = `${E}px`, card.style.top = `${x}px`, card.style.right = "auto", card.style.bottom = "auto"), d.preventDefault();
            const y = card.offsetWidth || s.width, S = card.offsetHeight || s.height, k = clampViewportPosition(E + d.clientX - l, x + d.clientY - g, y, S), f = k.x, h = k.y;
            card.style.left = `${f}px`, card.style.top = `${h}px`, card.style.right = "auto", card.style.bottom = "auto";
        }, b = ()=>{
            if (document.removeEventListener("mousemove", p), document.removeEventListener("mouseup", b), !C) return;
            const d = card.getBoundingClientRect();
            o = C;
            const y = card.offsetWidth || d.width, S = card.offsetHeight || d.height, k = clampViewportPosition(d.left, d.top, y, S), f = {
                ...readPrefs(chatId),
                x: k.x,
                y: k.y
            };
            u && (f.width = y, f.height = S), writePrefs(chatId, f);
        };
        document.addEventListener("mousemove", p), document.addEventListener("mouseup", b);
    }), ()=>{
        const a = o;
        return o = !1, a;
    };
}
function makeResizable(card, handle, chatId) {
    handle.addEventListener("mousedown", (r)=>{
        if (r.button !== 0) return;
        r.preventDefault(), r.stopPropagation();
        const u = r.clientX, o = r.clientY, a = card.offsetWidth || po, i = card.offsetHeight || go, s = (g)=>{
            const E = clampNumber(a + g.clientX - u, bo, xo), x = clampNumber(i + g.clientY - o, Eo, yo);
            card.style.width = `${E}px`, card.style.height = `${x}px`;
        }, l = ()=>{
            document.removeEventListener("mousemove", s), document.removeEventListener("mouseup", l);
            const g = card.getBoundingClientRect();
            writePrefs(chatId, {
                ...readPrefs(chatId),
                x: g.left,
                y: g.top,
                width: g.width,
                height: g.height
            });
        };
        document.addEventListener("mousemove", s), document.addEventListener("mouseup", l);
    });
}
function readPrefs(e) {
    try {
        const t = window.localStorage.getItem(`${ho}${e}`);
        if (!t) return {};
        const n = JSON.parse(t);
        return typeof n == "object" && n !== null ? n : {};
    } catch  {
        return {};
    }
}
function writePrefs(e, t) {
    window.localStorage.setItem(`${ho}${e}`, JSON.stringify(t));
}
function clampNumber(e, t, n) {
    if (!Number.isFinite(e)) return t;
    const r = Math.max(t, n);
    return Math.min(r, Math.max(t, e));
}
function clampViewportPosition(e, t, n, r) {
    return {
        x: clampNumber(e, en, window.innerWidth - n - en),
        y: clampNumber(t, en, window.innerHeight - r - en)
    };
}
function svgEl(e) {
    return document.createElementNS(Yl, e);
}

