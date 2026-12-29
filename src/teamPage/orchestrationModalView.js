function createOrchestrationModalView(deps) {
    let t = b(), n, r = !1, u = !1, o = !1, a = !1, i = !1, s = !1, l = "", g, E = "", x = "";
    const C = new Set, p = "請先設定外部智能體，才能使用自動編排。";
    function b() {
        return {
            task: "",
            stages: [],
            graphEdges: [],
            autoPlanHistory: [],
            maxNodeExecutions: defaultNodeExecutions
        };
    }
    function d() {
        const c = deps.getCurrentChat();
        if (!c) {
            deps.showError("請選擇群聊後再編排任務");
            return;
        }
        S(c), deps.orchestrationModalEl.hidden = !1, deps.openOrchestrationTemplateEl.textContent = "範本", deps.orchestrationTaskEl.value = t.task, deps.orchestrationMaxRoundsEl.value = String(t.maxNodeExecutions), deps.orchestrationMaxRoundsEl.max = String(maxNodeExecutions), k(), f(), deps.orchestrationTaskEl.focus();
    }
    function y() {
        deps.orchestrationModalEl.hidden = !0, s = !1, l = "", et(), tt(), T(), n == null || n.destroy(), n = void 0, r = !1, t = b();
    }
    function S(c) {
        var z, q, j, V, W;
        const v = deps.getStore(), _ = (z = v.orchestrationFlowOrderByChatId[c.id]) == null ? void 0 : z[0], M = _ ? v.orchestrationFlowsById[_] : void 0;
        if (!M) {
            t = b();
            return;
        }
        const P = cloneStages((j = (q = M.graph) == null ? void 0 : q.stageNodes) != null && j.length ? M.graph.stageNodes : M.stages);
        t = {
            flowId: M.id,
            task: ((V = M.description) == null ? void 0 : V.trim()) ?? "",
            stages: P,
            graphEdges: (W = M.graph) != null && W.edges ? cloneGraphEdges(M.graph.edges) : sequentialGraphEdges(P),
            autoPlanHistory: cloneAutoPlanHistory(M.autoPlanHistory ?? []),
            maxNodeExecutions: clampMaxNodeExecutions(M.maxNodeExecutions ?? defaultNodeExecutions),
            selectedStageId: void 0
        };
    }
    function k() {
        n == null || n.destroy(), n = createOrchestrationCanvas({
            rootEl: deps.orchestrationCanvasEl,
            getRoleName: J,
            getRoleSiteLabel: de,
            onStageSelected (c) {
                t.selectedStageId = c, U(), n == null || n.selectStage(c);
            },
            onRoleDropped (c) {
                se(c);
            },
            onGraphChanged (c) {
                t.graphEdges = cloneGraphEdges(c);
            },
            loadX6: deps.loadX6
        }), n.mount(t.stages, t.selectedStageId, t.graphEdges).then(()=>{
            r = !0;
        }).catch((c)=>deps.showError(c instanceof Error ? c.message : String(c)));
    }
    function f() {
        deps.orchestrationModalEl.hidden || (t.maxNodeExecutions = clampMaxNodeExecutions(Number(deps.orchestrationMaxRoundsEl.value || defaultNodeExecutions)), deps.orchestrationHintEl.hidden = t.stages.length > 0, deps.orchestrationHintEl.textContent = "把人員拖到畫布生成節點，再從節點連接埠拖線編排執行關系。", h(), U(), Me(), r && (n == null || n.render(t.stages, t.selectedStageId, t.graphEdges)));
    }
    function h() {
        const c = deps.getCurrentRoles();
        if (deps.orchestrationPeopleListEl.replaceChildren(), c.length === 0) {
            const v = document.createElement("div");
            v.className = "empty-card compact", v.textContent = "當前群聊暫無人員，無法編排任務。", deps.orchestrationPeopleListEl.append(v);
            return;
        }
        for (const v of c){
            const _ = document.createElement("div");
            _.className = "orchestration-person", _.draggable = !0, _.addEventListener("dragstart", (V)=>{
                var W;
                (W = V.dataTransfer) == null || W.setData("application/x-openteam-role-id", v.id);
            });
            const M = document.createElement("span");
            M.className = `orchestration-person-avatar ${Wl(v.id)}`, M.textContent = roleInitial(v.name); stFace(M,v.id);
            const P = document.createElement("div");
            P.className = "orchestration-person-body";
            const z = document.createElement("div");
            z.className = "orchestration-person-title";
            const q = document.createElement("strong");
            q.textContent = v.name, z.append(q, G(v));
            const j = document.createElement("span");
            j.className = "tiny", j.textContent = v.description || "拖到畫布建立節點", P.append(z, j), _.append(M, P), deps.orchestrationPeopleListEl.append(_);
        }
    }
    function w() {
        var c;
        deps.orchestrationModalEl.hidden || (deps.orchestrationTemplateModalEl.hidden = !1, R(), (c = deps.orchestrationTemplateContentEl.querySelector(".orchestration-template-card")) == null || c.focus());
    }
    function T() {
        deps.orchestrationTemplateModalEl.hidden = !0, deps.orchestrationTemplateContentEl.replaceChildren();
    }
    function R() {
        deps.orchestrationTemplateContentEl.replaceChildren();
        const c = document.createElement("section");
        c.className = "orchestration-template-panel";
        const v = document.createElement("div");
        v.className = "orchestration-template-heading";
        const _ = document.createElement("h3");
        _.textContent = "從範本開始";
        const M = document.createElement("span");
        M.className = "tiny", M.textContent = "選擇後生成草稿，可繼續調整。", v.append(_, M), c.append(v);
        for (const P of [
            "structure",
            "scenario"
        ]){
            const z = document.createElement("div");
            z.className = "orchestration-template-group";
            const q = document.createElement("span");
            q.className = "orchestration-template-group-title", q.textContent = Gl(P);
            const j = document.createElement("div");
            j.className = "orchestration-template-list";
            for (const V of orchestrationPresets.filter((W)=>W.category === P))j.append(N(V));
            z.append(q, j), c.append(z);
        }
        deps.orchestrationTemplateContentEl.append(c);
    }
    function N(c) {
        const v = document.createElement("button");
        v.className = "orchestration-template-card", v.type = "button", v.dataset.templateId = c.id, v.disabled = u || o || a || i, v.addEventListener("click", ()=>St(c.id).catch((j)=>deps.showError(j instanceof Error ? j.message : String(j))));
        const _ = document.createElement("span");
        _.className = "orchestration-template-card-top";
        const M = document.createElement("strong");
        M.textContent = c.name;
        const P = document.createElement("span");
        P.className = "orchestration-template-tags", P.textContent = c.capabilities.map(zl).join(" · "), _.append(M, P);
        const z = document.createElement("span");
        z.className = "orchestration-template-summary", z.textContent = c.summary;
        const q = document.createElement("span");
        return q.className = "orchestration-template-structure", q.textContent = c.structure, v.append(_, z, q), v;
    }
    function G(c) {
        const v = roleModelDisplay(c, deps.getStore()), _ = document.createElement("span");
        return _.className = `site-pill orchestration-person-site ${v.className}`, _.textContent = v.label, _;
    }
    function U() {
        const c = ce();
        deps.orchestrationStageSettingsEl.replaceChildren(), deps.orchestrationReviewSettingsEl.replaceChildren();
        const v = deps.orchestrationStageSettingsEl.closest(".orchestration-settings"), _ = deps.orchestrationStageSettingsEl.closest(".orchestration-layout");
        if (v == null || v.toggleAttribute("hidden", !c), _ == null || _.classList.toggle("settings-hidden", !c), !c) return;
        const M = document.createElement("div");
        M.className = "orchestration-node-editor-header";
        const P = document.createElement("h3");
        P.textContent = c.kind === "review" ? "審核節點" : "執行節點";
        const z = document.createElement("button");
        z.className = "icon-btn orchestration-node-editor-close", z.type = "button", z.ariaLabel = "關閉節點設定", z.textContent = "×", z.addEventListener("click", Oe), M.append(P, z);
        const q = document.createElement("label");
        q.className = "field", q.textContent = "節點類型";
        const j = document.createElement("select");
        j.dataset.stageKind = "true", j.append(new Option("執行", "roles"), new Option("審核", "review")), j.value = c.kind, j.addEventListener("change", ()=>{
            be(c, j.value === "review" ? "review" : "roles");
        }), q.append(j);
        const V = document.createElement("label");
        V.className = "field", V.textContent = "節點名稱";
        const W = document.createElement("input");
        W.value = c.name, W.addEventListener("input", ()=>{
            c.name = W.value.trim() || (c.kind === "review" ? "審核" : "執行節點"), n == null || n.render(t.stages, t.selectedStageId, t.graphEdges);
        }), V.append(W);
        const re = document.createElement("label");
        re.className = "field", re.textContent = "任務描述";
        const oe = document.createElement("textarea");
        oe.value = c.description ?? "", oe.placeholder = "給這個節點單獨補充任務說明，例如：先澄清目標，只輸出優先級和風險。", oe.addEventListener("input", ()=>{
            const fe = oe.value.trim();
            fe ? c.description = fe : delete c.description;
        }), re.append(oe);
        const we = document.createElement("div");
        we.className = "field", we.textContent = c.kind === "review" ? "審核人員" : "執行人員";
        const Xe = document.createElement("div");
        Xe.className = "stage-role-chips";
        for (const fe of X(c))Xe.append(te(fe));
        we.append(Xe);
        const At = F(c), ue = document.createElement("button");
        ue.className = "btn btn-danger", ue.type = "button", ue.textContent = "刪除節點", ue.addEventListener("click", ()=>Ee(c.id)), deps.orchestrationStageSettingsEl.append(M, q, V, re, we), At && deps.orchestrationStageSettingsEl.append(At), deps.orchestrationStageSettingsEl.append(ue), c.kind === "review" && O(c);
    }
    function O(c) {
        var oe, we, Xe;
        const v = Y("審核節點由一個群聊人員根據標準判斷通過或不通過。"), _ = document.createElement("label");
        _.className = "field", _.textContent = "審核標準";
        const M = document.createElement("textarea");
        M.value = ((oe = c.review) == null ? void 0 : oe.instructions) ?? "", M.placeholder = "例如：答案需要覆蓋風險、方案和下一步行動。未滿足時返回 fail。", M.addEventListener("input", ()=>{
            c.review = normalizedReviewConfig(c, {
                instructions: M.value
            });
        }), _.append(M);
        const P = document.createElement("label");
        P.className = "field", P.textContent = "最大審核次數";
        const z = document.createElement("input");
        z.type = "number", z.min = "1", z.max = "50", z.value = String(((we = c.review) == null ? void 0 : we.maxAttempts) ?? defaultReviewAttempts), z.addEventListener("input", ()=>{
            c.review = normalizedReviewConfig(c, {
                maxAttempts: lo(Number(z.value || defaultReviewAttempts))
            });
        }), P.append(z);
        const q = document.createElement("label");
        q.className = "field", q.textContent = "達到上限後";
        const j = document.createElement("select");
        j.append(new Option("停止流程", "stop"), new Option("繼續往下走", "continue")), j.value = ((Xe = c.review) == null ? void 0 : Xe.onMaxAttempts) ?? "stop", j.addEventListener("change", ()=>{
            c.review = normalizedReviewConfig(c, {
                onMaxAttempts: j.value === "continue" ? "continue" : "stop"
            });
        }), q.append(j);
        const V = document.createElement("div");
        V.className = "orchestration-json-preview";
        const W = document.createElement("span");
        W.className = "tiny", W.textContent = "審核返回 JSON 預覽";
        const re = document.createElement("pre");
        re.textContent = `{
  "decision": "pass | fail",
  "reason": "審核說明",
  "failedCriteria": [],
  "nextRoundInstruction": "不通過時的重試說明"
}`, V.append(W, re), deps.orchestrationReviewSettingsEl.append(v, _, P, q, V);
    }
    function Y(c) {
        const v = document.createElement("p");
        return v.className = "tiny orchestration-note", v.textContent = c, v;
    }
    function te(c) {
        const v = document.createElement("span");
        return v.className = "stage-role-chip", v.textContent = J(c), v;
    }
    function F(c) {
        const v = X(c).map((P)=>deps.getStore().rolesById[P]).filter((P)=>!!P && isGeneratedEditableRole(P) && P.modelSource !== "external");
        if (v.length === 0) return;
        const _ = document.createElement("div");
        _.className = "field orchestration-auto-role-sites";
        const M = document.createElement("span");
        M.textContent = (v.length > 1, "自動人員設定"), _.append(M);
        for (const P of v){
            const z = document.createElement("label");
            z.className = "orchestration-auto-role-site-row";
            const q = document.createElement("span");
            q.textContent = P.name;
            const j = document.createElement("span");
            j.textContent = fo(mo(P.chatSite ?? deps.getStore().settings.defaultChatSite));
            z.append(q, j), _.append(z);
            const V = document.createElement("label");
            V.className = "orchestration-auto-role-prompt-row";
            const W = document.createElement("span");
            W.textContent = `${P.name} 人設提示詞`;
            const re = document.createElement("textarea");
            re.className = "orchestration-auto-role-prompt", re.value = P.systemPrompt ?? "", re.placeholder = "只修改自動編排生成的人員人設；已有群成員不會在這裡改。", re.addEventListener("change", ()=>{
                K(P.id, re.value).catch((oe)=>{
                    deps.showError(oe instanceof Error ? oe.message : String(oe)), U();
                });
            }), V.append(W, re), _.append(V);
        }
        return _;
    }
    async function K(c, v) {
        const _ = deps.getStore().rolesById[c];
        if (!_ || !isGeneratedEditableRole(_)) throw new Error("只有編排生成的人員可以在這裡修改人設");
        await deps.runCommand("GROUP_ROLE_UPDATE", {
            roleId: c,
            patch: {
                systemPrompt: v
            }
        }), deps.showSuccess("人員人設已更新"), f();
    }
    function X(c) {
        var v;
        return c.kind === "review" && (v = c.review) != null && v.reviewerRoleIds.length ? c.review.reviewerRoleIds : c.roleIds;
    }
    function se(c) {
        const v = {
            id: newId("stage"),
            kind: "roles",
            name: J(c),
            roleIds: [
                c
            ]
        }, _ = t.stages.findIndex((M)=>M.kind === "review");
        _ >= 0 ? t.stages.splice(_, 0, v) : t.stages.push(v), t.selectedStageId = void 0, f();
    }
    function be(c, v) {
        c.kind !== v && (c.kind = v, v === "review" ? (c.name = c.name.trim() || "審核", c.roleIds = c.roleIds.slice(0, 1), c.review = normalizedReviewConfig(c)) : (delete c.review, c.name = c.name.trim() || J(c.roleIds[0] ?? "") || "執行"), f());
    }
    function Ee(c) {
        t.stages = t.stages.filter((v)=>v.id !== c), t.graphEdges = t.graphEdges.filter((v)=>v.sourceStageId !== c && v.targetStageId !== c), t.selectedStageId = void 0, f();
    }
    function Oe() {
        t.selectedStageId = void 0, U(), n == null || n.selectStage(void 0);
    }
    function Je() {
        const c = arrangeOrchestrationGraph(t.stages, t.graphEdges);
        t.stages = c.stages, t.graphEdges = c.edges, f();
    }
    function Ct() {
        var c;
        Ge() && (s = !0, Me(), $(), (c = deps.orchestrationAutoContentEl.querySelector(".orchestration-auto-input")) == null || c.focus());
    }
    function vt() {
        s = !1, l = "", et(), tt(), $();
    }
    function Me() {
        if (!s || deps.orchestrationModalEl.hidden) {
            tt();
            return;
        }
        deps.orchestrationAutoModalEl.hidden = !1;
        let c = deps.orchestrationAutoContentEl.querySelector(".orchestration-auto-chat");
        c || (c = document.createElement("section"), c.className = "orchestration-auto-chat", deps.orchestrationAutoContentEl.append(c)), c.replaceChildren();
        const v = document.createElement("div");
        v.className = "orchestration-auto-messages";
        const _ = wt();
        if (_.length === 0) {
            const j = document.createElement("div");
            j.className = "orchestration-auto-empty", j.textContent = "輸入你的編排需求，自動編排會像網頁對話一樣返回結果。", v.append(j);
        } else for (const j of _)v.append(_t(j));
        const M = document.createElement("form");
        M.className = "orchestration-auto-composer", M.addEventListener("submit", (j)=>{
            j.preventDefault(), L().catch((V)=>deps.showError(V instanceof Error ? V.message : String(V)));
        });
        const P = document.createElement("div");
        P.className = "orchestration-auto-input-shell";
        const z = document.createElement("textarea");
        z.className = "orchestration-auto-input", z.value = l, z.placeholder = t.stages.length > 0 ? "繼續修改當前編排..." : "輸入自動編排需求...", z.disabled = a || u || o, z.addEventListener("input", ()=>{
            l = z.value;
        }), z.addEventListener("keydown", (j)=>{
            j.key !== "Enter" || j.shiftKey || j.isComposing || (j.preventDefault(), M.requestSubmit());
        });
        const q = document.createElement("button");
        q.className = "btn btn-primary orchestration-auto-submit", q.type = "submit", q.textContent = a ? "生成中..." : "傳送", q.disabled = a || u || o, P.append(z, q), M.append(P), c.append(v, M), v.scrollTop = v.scrollHeight;
    }
    function wt() {
        const c = cloneAutoPlanHistory(t.autoPlanHistory);
        return a && E && (c.push({
            id: "auto-pending-user",
            role: "user",
            content: E,
            createdAt: Date.now()
        }), c.push({
            id: "auto-pending-assistant",
            role: "assistant",
            content: x || "...",
            createdAt: Date.now()
        })), c;
    }
    function _t(c) {
        const v = document.createElement("article");
        v.className = `orchestration-auto-message ${c.role}`;
        const _ = document.createElement("div");
        return _.className = "orchestration-auto-message-content", _.textContent = c.content, v.append(_), v;
    }
    function st(c) {
        if (!Zl(c) || c.type !== "GROUP_ORCHESTRATION_AUTO_STREAM_CHUNK" || c.streamId !== g) return !1;
        const v = readOptionalString(c.content), _ = readOptionalString(c.chunk);
        return !v && !_ || (x = v ?? `${x}${_ ?? ""}`, Me()), !0;
    }
    function et() {
        g = void 0, E = "", x = "";
    }
    function tt() {
        deps.orchestrationAutoContentEl.replaceChildren(), deps.orchestrationAutoModalEl.hidden = !0;
    }
    async function St(c) {
        if (u || o || a || i) return;
        const v = deps.getCurrentChat(), _ = xl(c);
        if (!(!v || !_) && !(t.stages.length > 0 && !window.confirm(`用「${_.name}」替換當前畫布草稿嗎？`))) {
            i = !0, $();
            try {
                await ct(v);
                const M = await Fe(v, _), P = new Map(_.stages.map((W)=>[
                        W.id,
                        newId("stage")
                    ])), z = _.stages.map((W)=>{
                    const re = W.roleKeys.map((we)=>lu(M, we, _.name)), oe = W.review ? {
                        reviewerRoleIds: W.review.reviewerRoleKeys.map((we)=>lu(M, we, _.name)),
                        instructions: W.review.instructions,
                        maxAttempts: W.review.maxAttempts,
                        onMaxAttempts: W.review.onMaxAttempts
                    } : void 0;
                    return {
                        id: P.get(W.id) ?? newId("stage"),
                        kind: W.kind,
                        name: W.name,
                        description: W.description,
                        roleIds: re,
                        ...oe ? {
                            review: oe
                        } : {}
                    };
                }), q = _.edges.flatMap((W)=>{
                    const re = P.get(W.from), oe = P.get(W.to);
                    return !re || !oe ? [] : [
                        {
                            sourceStageId: re,
                            targetStageId: oe,
                            ...W.sourcePort ? {
                                sourcePort: W.sourcePort
                            } : {}
                        }
                    ];
                }), j = arrangeOrchestrationGraph(z, q), V = deps.orchestrationTaskEl.value.trim() || _.defaultTask;
                deps.orchestrationTaskEl.value = V, t = {
                    flowId: t.flowId,
                    task: V,
                    stages: j.stages,
                    graphEdges: j.edges,
                    autoPlanHistory: [],
                    maxNodeExecutions: clampMaxNodeExecutions(_.maxNodeExecutions),
                    selectedStageId: void 0
                }, deps.orchestrationMaxRoundsEl.value = String(t.maxNodeExecutions), deps.showSuccess(`已套用「${_.name}」範本`), T(), f();
            } finally{
                i = !1, $();
            }
        }
    }
    async function ct(c) {
        const v = kt(c);
        for (const _ of v)await deps.runCommand("GROUP_ROLE_DELETE", {
            roleId: _
        }), C.delete(_);
    }
    function kt(c) {
        const v = deps.getStore(), _ = new Set;
        for (const M of C){
            const P = v.rolesById[M];
            if (!P) {
                C.delete(M);
                continue;
            }
            P.chatId === c.id && _.add(M);
        }
        for (const M of c.roleIds)It(M) && _.add(M);
        return [
            ..._
        ];
    }
    function It(c) {
        const v = deps.getStore().rolesById[c];
        return v ? v.createdBy === "orchestration-template" ? !0 : v.createdBy !== "orchestration-auto" ? !1 : $e().has(v.id) ? !0 : Hl(v.name) : !1;
    }
    function $e() {
        var v;
        const c = new Set;
        for (const _ of t.stages){
            for (const M of _.roleIds)c.add(M);
            for (const M of ((v = _.review) == null ? void 0 : v.reviewerRoleIds) ?? [])c.add(M);
        }
        return c;
    }
    async function Fe(c, v) {
        const _ = new Map, M = new Set, P = [];
        for (const q of v.roles){
            const j = findReusableTemplateRole(q, deps.getCurrentRoles(), M);
            j ? (_.set(q.key, j.id), M.add(j.id)) : P.push(q);
        }
        if (P.length === 0) return _;
        const z = await it(c, P);
        return P.forEach((q, j)=>{
            const V = z[j];
            if (!V) throw new Error(`範本「${v.name}」缺少人員：${q.name}`);
            _.set(q.key, V.id);
        }), _;
    }
    async function it(c, v) {
        const _ = await deps.sendRuntimeMessage("GROUP_ROLES_CREATE_BATCH", {
            chatId: c.id,
            items: v.map((P)=>({
                    source: "temporary",
                    createdBy: "orchestration-template",
                    name: P.name,
                    description: P.description,
                    systemPrompt: P.systemPrompt,
                    modelSource: "site",
                    chatSite: "deepseek"
                }))
        });
        if (_.ok === !1) throw new Error(_.error || "建立範本人員失敗");
        _.store && deps.applyStore(_.store);
        const M = _.roles ?? ke(v);
        if (M.length !== v.length) throw new Error("建立範本人員失敗");
        for (const P of M)C.add(P.id);
        return M;
    }
    function ke(c) {
        const v = new Set;
        return c.flatMap((_)=>{
            const M = findReusableTemplateRole(_, deps.getCurrentRoles(), v);
            return M ? (v.add(M.id), [
                M
            ]) : [];
        });
    }
    async function ee() {
        if (u || o) return;
        const c = deps.getCurrentChat();
        if (!(!c || !Q(!1))) {
            u = !0, $();
            try {
                const v = Z(c);
                await deps.runCommand("GROUP_ORCHESTRATION_FLOW_SAVE", {
                    chatId: c.id,
                    flow: v
                }), t.flowId = v.id, deps.showSuccess("編排流程已儲存");
            } finally{
                u = !1, $();
            }
        }
    }
    async function A() {
        if (o || u) return;
        const c = deps.getCurrentChat(), v = deps.orchestrationTaskEl.value.trim();
        if (!(c && !Ge()) && !(!c || !Q(!0))) {
            if (!v) {
                deps.showError("請輸入編排任務");
                return;
            }
            o = !0, $();
            try {
                const _ = Z(c);
                await runCommandWithReconnect(deps, {
                    chat: c,
                    roles: Ie(),
                    type: "GROUP_ORCHESTRATION_RUN",
                    payload: {
                        chatId: c.id,
                        task: v,
                        flow: _
                    },
                    preconnectAll: !0
                }), t.flowId = _.id, deps.showSuccess("編排任務已開始"), y();
            } finally{
                o = !1, $();
            }
        }
    }
    async function L() {
        var P, z;
        if (a || u || o) return;
        const c = deps.getCurrentChat(), v = deps.orchestrationTaskEl.value.trim();
        if (!c || !Ge()) return;
        if (!v) {
            deps.showError("請輸入編排任務");
            return;
        }
        const _ = l.trim();
        if (t.stages.length > 0 && !_) {
            deps.showError("請輸入自動編排訊息");
            return;
        }
        const M = _ || v;
        a = !0, g = newId("auto-stream"), E = M, x = "", l = "", $(), Me();
        try {
            const q = t.stages.length > 0 ? Z(c) : void 0, j = {
                chatId: c.id,
                task: v,
                instruction: M,
                flowId: t.flowId,
                history: cloneAutoPlanHistory(t.autoPlanHistory),
                streamId: g
            };
            q && (j.flow = q);
            const V = await deps.sendRuntimeMessage("GROUP_ORCHESTRATION_AUTO_GENERATE", j);
            if (V.ok === !1) throw new Error(V.error || "自動編排失敗");
            V.store && deps.applyStore(V.store);
            const W = V.flow;
            if (!W) throw new Error("自動編排沒有返回流程");
            B(W), et(), Me(), deps.showSuccess($l(((P = V.createdRoleIds) == null ? void 0 : P.length) ?? 0, ((z = V.reusedRoleIds) == null ? void 0 : z.length) ?? 0));
        } finally{
            a = !1, $(), Me();
        }
    }
    function $() {
        deps.autoOrchestrationEl.disabled = a || u || o || i, deps.autoOrchestrationEl.textContent = a ? "生成中..." : "自動編排", deps.openOrchestrationTemplateEl.disabled = a || u || o || i, deps.saveOrchestrationEl.disabled = u || o || a || i, deps.runOrchestrationEl.disabled = u || o || a || i, deps.orchestrationTemplateModalEl.hidden || R();
    }
    function B(c) {
        var M, P, z;
        const v = cloneStages((P = (M = c.graph) == null ? void 0 : M.stageNodes) != null && P.length ? c.graph.stageNodes : c.stages), _ = arrangeOrchestrationGraph(v, (z = c.graph) != null && z.edges ? cloneGraphEdges(c.graph.edges) : sequentialGraphEdges(v));
        t = {
            flowId: c.id,
            task: deps.orchestrationTaskEl.value.trim(),
            stages: _.stages,
            graphEdges: _.edges,
            autoPlanHistory: cloneAutoPlanHistory(c.autoPlanHistory ?? []),
            maxNodeExecutions: clampMaxNodeExecutions(c.maxNodeExecutions ?? defaultNodeExecutions),
            selectedStageId: void 0
        }, deps.orchestrationMaxRoundsEl.value = String(t.maxNodeExecutions), f();
    }
    function Z(c) {
        const v = Date.now(), _ = filterGraphEdges(t.graphEdges, t.stages), M = orderStagesByGraph(cloneStages(t.stages), _), P = deps.orchestrationTaskEl.value.trim();
        return {
            id: t.flowId ?? newId("flow"),
            chatId: c.id,
            name: `${c.name} 編排流程`,
            description: P || void 0,
            stages: M,
            graph: {
                stageNodes: M,
                edges: _
            },
            autoPlanHistory: cloneAutoPlanHistory(t.autoPlanHistory),
            maxNodeExecutions: readMaxNodeExecutionsInput(deps.orchestrationMaxRoundsEl),
            maxRounds: readMaxNodeExecutionsInput(deps.orchestrationMaxRoundsEl),
            createdAt: v,
            updatedAt: v
        };
    }
    function Q(c) {
        var M, P;
        if (deps.getCurrentRoles().length === 0) return deps.showError("當前群聊暫無人員，無法編排任務"), !1;
        if (c && !deps.orchestrationTaskEl.value.trim()) return deps.showError("請輸入編排任務"), !1;
        if (t.stages.length === 0) return deps.showError("請至少添加一個流程節點"), !1;
        if (t.stages.some((z)=>z.roleIds.length === 0)) return deps.showError("每個節點都需要至少一個人員"), !1;
        const v = t.stages.find((z)=>z.kind === "review");
        if (v && (!((M = v.review) != null && M.reviewerRoleIds.length) || !((P = v.review.instructions) != null && P.trim()))) return deps.showError("審核節點需要審核人員和審核標準"), !1;
        const _ = Number(deps.orchestrationMaxRoundsEl.value);
        return !Number.isFinite(_) || _ < 1 || _ > maxNodeExecutions ? (deps.showError(`最大節點執行數需在 1-${maxNodeExecutions} 之間`), !1) : !0;
    }
    function ce() {
        return t.stages.find((c)=>c.id === t.selectedStageId);
    }
    function J(c) {
        var v;
        return ((v = deps.getStore().rolesById[c]) == null ? void 0 : v.name) ?? "未知人員";
    }
    function de(c) {
        const v = deps.getStore().rolesById[c];
        return v ? roleModelDisplay(v, deps.getStore()).label : "";
    }
    function Ie() {
        var _;
        const c = new Map(deps.getCurrentRoles().map((M)=>[
                M.id,
                M
            ])), v = new Set;
        for (const M of t.stages){
            for (const P of M.roleIds)v.add(P);
            if (M.kind === "review") for (const P of ((_ = M.review) == null ? void 0 : _.reviewerRoleIds) ?? [])v.add(P);
        }
        return [
            ...v
        ].map((M)=>c.get(M)).filter((M)=>!!M);
    }
    function Ge() {
        return m() ? !0 : (deps.showError(p), deps.openExternalModels(), !1);
    }
    function m() {
        const c = deps.getStore();
        return c.settings.externalModelOrder.some((v)=>{
            const _ = c.settings.externalModelsById[v];
            return !!(_ != null && _.name.trim() && _.baseUrl.trim() && _.apiKey.trim() && _.modelName.trim());
        });
    }
    function I() {
        deps.openOrchestrationEl.addEventListener("click", d), deps.closeOrchestrationEl.addEventListener("click", y), deps.closeAutoOrchestrationEl.addEventListener("click", vt), deps.openOrchestrationTemplateEl.addEventListener("click", w), deps.closeOrchestrationTemplateEl.addEventListener("click", T), deps.arrangeOrchestrationEl.addEventListener("click", Je), deps.autoOrchestrationEl.addEventListener("click", Ct), deps.orchestrationMaxRoundsEl.addEventListener("input", f), deps.saveOrchestrationEl.addEventListener("click", ()=>ee().catch((c)=>deps.showError(c instanceof Error ? c.message : String(c)))), deps.runOrchestrationEl.addEventListener("click", ()=>A().catch((c)=>deps.showError(c instanceof Error ? c.message : String(c))));
    }
    return {
        close: y,
        render: f,
        registerOrchestrationEvents: I,
        handleRuntimeMessage: st
    };
}
function $l(e, t) {
    return e > 0 && t > 0 ? `已自動生成編排草稿，復用 ${t} 個成員，新增 ${e} 個人員` : e > 0 ? `已自動生成編排草稿，新增 ${e} 個人員` : "已自動生成編排草稿，可繼續調整後儲存或運行";
}
function Gl(e) {
    return e === "structure" ? "編排類型" : "業務場景";
}
function zl(e) {
    return e === "sequential" ? "順序" : e === "parallel" ? "並行" : e === "review" ? "審核" : e === "loop" ? "循環" : e === "merge" ? "匯總" : e;
}
function lu(e, t, n) {
    const r = e.get(t);
    if (!r) throw new Error(`範本「${n}」缺少人員：${t}`);
    return r;
}
function findReusableTemplateRole(e, t, n) {
    const r = new Set([
        e.name,
        ...e.aliases ?? []
    ].map(normalizeTemplateRoleName));
    return t.find((u)=>!n.has(u.id) && r.has(normalizeTemplateRoleName(u.name)));
}
function isGeneratedEditableRole(e) {
    return e.createdBy === "orchestration-auto" || e.createdBy === "orchestration-template";
}
function Hl(e) {
    const t = normalizeTemplateRoleName(e);
    return builtinOrchestrationTemplateRoleNames().has(t);
}
function builtinOrchestrationTemplateRoleNames() {
    return new Set(orchestrationPresets.flatMap((e)=>e.roles.map((t)=>normalizeTemplateRoleName(t.name))));
}
function normalizeTemplateRoleName(e) {
    return e.trim().toLowerCase();
}
function cloneStages(stages) {
    return stages.map((t)=>({
            ...t,
            position: t.position ? {
                x: t.position.x,
                y: t.position.y
            } : void 0,
            roleIds: [
                ...t.roleIds
            ],
            review: t.review ? {
                ...t.review,
                reviewerRoleIds: [
                    ...t.review.reviewerRoleIds
                ]
            } : void 0
        }));
}
function normalizedReviewConfig(stage, patch = {}) {
    var n, r, u, o, a;
    return {
        reviewerRoleIds: (r = (n = stage.review) == null ? void 0 : n.reviewerRoleIds) != null && r.length ? [
            ...stage.review.reviewerRoleIds
        ] : [
            ...stage.roleIds.slice(0, 1)
        ],
        instructions: ((u = stage.review) == null ? void 0 : u.instructions) ?? "",
        maxAttempts: lo(((o = stage.review) == null ? void 0 : o.maxAttempts) ?? defaultReviewAttempts),
        onMaxAttempts: ((a = stage.review) == null ? void 0 : a.onMaxAttempts) === "continue" ? "continue" : "stop",
        ...patch
    };
}
function cloneGraphEdges(edges) {
    return edges.map((t)=>({
            sourceStageId: t.sourceStageId,
            targetStageId: t.targetStageId,
            ...t.sourcePort ? {
                sourcePort: t.sourcePort
            } : {},
            ...t.targetPort ? {
                targetPort: t.targetPort
            } : {},
            ...t.vertices && t.vertices.length > 0 ? {
                vertices: t.vertices.map((n)=>({
                        x: n.x,
                        y: n.y
                    }))
            } : {}
        }));
}
function cloneAutoPlanHistory(e) {
    return e.map((t)=>({
            id: t.id,
            role: t.role,
            content: t.content,
            createdAt: t.createdAt
        }));
}
function sequentialGraphEdges(e) {
    return e.slice(1).map((t, n)=>({
            sourceStageId: e[n].id,
            targetStageId: t.id
        }));
}
function filterGraphEdges(edges, stages) {
    const n = new Set(stages.map((o)=>o.id)), r = new Set, u = [];
    for (const o of edges){
        if (!n.has(o.sourceStageId) || !n.has(o.targetStageId) || o.sourceStageId === o.targetStageId) continue;
        const a = o.sourcePort ?? "", i = o.targetPort ?? "", s = `${o.sourceStageId}:${a}->${o.targetStageId}:${i}`;
        r.has(s) || (r.add(s), u.push({
            sourceStageId: o.sourceStageId,
            targetStageId: o.targetStageId,
            ...o.sourcePort ? {
                sourcePort: o.sourcePort
            } : {},
            ...o.targetPort ? {
                targetPort: o.targetPort
            } : {},
            ...o.vertices && o.vertices.length > 0 ? {
                vertices: o.vertices.map((l)=>({
                        x: l.x,
                        y: l.y
                    }))
            } : {}
        }));
    }
    return u;
}
function orderStagesByGraph(stages, edges) {
    const n = new Set(stages.map((g)=>g.id)), r = filterGraphEdges(edges, stages);
    if (r.length === 0) return stages;
    const u = new Map, o = new Map(stages.map((g)=>[
            g.id,
            0
        ]));
    for (const g of r)u.set(g.sourceStageId, [
        ...u.get(g.sourceStageId) ?? [],
        g.targetStageId
    ]), o.set(g.targetStageId, (o.get(g.targetStageId) ?? 0) + 1);
    const a = new Map(stages.map((g)=>[
            g.id,
            g
        ])), i = stages.filter((g)=>(o.get(g.id) ?? 0) === 0), s = [], l = new Set;
    for(let g = 0; g < i.length; g += 1){
        const E = i[g];
        if (!(!E || l.has(E.id))) {
            s.push(E), l.add(E.id);
            for (const x of u.get(E.id) ?? []){
                if (!n.has(x)) continue;
                const C = (o.get(x) ?? 0) - 1;
                o.set(x, C);
                const p = a.get(x);
                p && C === 0 && i.push(p);
            }
        }
    }
    return s.length === stages.length ? s : [
        ...s,
        ...stages.filter((g)=>!l.has(g.id))
    ];
}
function clampMaxNodeExecutions(e) {
    return Number.isFinite(e) ? Math.min(maxNodeExecutions, Math.max(1, Math.trunc(e))) : defaultNodeExecutions;
}
function readMaxNodeExecutionsInput(e) {
    return clampMaxNodeExecutions(Number(e.value || defaultNodeExecutions));
}
function lo(e) {
    return Number.isFinite(e) ? Math.min(50, Math.max(1, Math.trunc(e))) : defaultReviewAttempts;
}
function roleInitial(e) {
    return e.trim().slice(0, 1).toUpperCase() || "員";
}
function Wl(e) {
    const t = [
        "tone-blue",
        "tone-green",
        "tone-purple",
        "tone-orange"
    ], n = [
        ...e
    ].reduce((r, u)=>r + u.charCodeAt(0), 0);
    return t[n % t.length];
}
function roleModelDisplay(role, store) {
    if (role.modelSource === "external" && role.externalModelId) return {
        label: externalModelLabel(store.settings.externalModelsById[role.externalModelId]),
        className: "site-pill-external"
    };
    const n = mo(role.chatSite ?? store.settings.defaultChatSite);
    return {
        label: fo(n),
        className: `site-pill-${n}`
    };
}
function fo(e) {
    return e === "chatgpt" ? "ChatGPT" : e === "claude" ? "Claude" : e === "deepseek" ? "DeepSeek" : e === "grok" ? "Grok" : "Gemini";
}
function externalModelLabel(e) {
    return e ? `API · ${e.name}` : "API · 未配置";
}
function mo(e) {
    return [
        "gemini",
        "chatgpt",
        "claude",
        "deepseek",
        "grok"
    ].includes(e) ? e : "gemini";
}
function newId(e) {
    return typeof crypto < "u" && "randomUUID" in crypto ? `${e}-${crypto.randomUUID()}` : `${e}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function Zl(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}
function readOptionalString(e) {
    return typeof e == "string" ? e : void 0;
}
const gu = {
    pending: "編排等待中",
    running: "編排運行中",
    completed: "編排已完成",
    stopped: "編排已停止",
    error: "編排出錯"
}, ho = "openteam.orchestrationFloatingStatus.", Yl = "http://www.w3.org/2000/svg", po = 390, go = 376, bo = 300, Eo = 220, xo = 720, yo = 620, en = 8;

