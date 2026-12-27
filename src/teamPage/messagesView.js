const Vc = 400, Zc = 1200, Yc = 48, Jr = 12, Xc = 148, Qc = 80, Jc = new Ne({
    html: !1,
    linkify: !0,
    breaks: !0
});
function el(e) {
    const t = e.toLowerCase();
    return t === "send_failed" ? "⚠️ 傳送失敗，請檢查 AI 視窗是否開啟或嘗試重新整理頁面。" : t === "response_not_found" ? "⚠️ 未檢測到回覆，可能是 AI 響應過慢或 DOM 結構已變更。" : t === "timeout" ? "⚠️ 回覆超時了，請嘗試重新傳送。" : t === "site_blocked" ? "⚠️ 站點阻斷，請檢查登入狀態或處理 Cookie 彈窗。" : `回覆失敗：${e}`;
}
function isStructuredFailureReason(e) {
    const t = e.trim().toLowerCase();
    return t === "send_failed" || t === "response_not_found" || t === "timeout" || t === "site_blocked";
}
function createMessagesView(e) {
    let t, n, r = defaultMessageHighlightColor, u = !1, o = !1, a;
    const i = new Map, s = new Map;
    function stMessageList(el) {
        let current;
        const gap = ()=>el.scrollHeight - el.clientHeight - el.scrollTop;
        let follow = true;
        el.addEventListener('scroll', ()=>{
            follow = gap() <= Yc;
        }, {
            passive: true
        });
        el.addEventListener('load', (event)=>{
            if (follow && event.target.tagName === 'IMG') el.scrollTop = el.scrollHeight;
        }, true);
        function begin(id, preserve) {
            const changed = current !== id;
            const top = el.scrollTop;
            const bottom = changed || !preserve && gap() <= Yc;
            let anchor, offset;
            if (!bottom && top > 0) {
                const edge = el.getBoundingClientRect().top;
                const rows = el.children;
                let lo = 0, hi = rows.length;
                while(lo < hi){
                    const mid = lo + hi >> 1;
                    if (rows[mid].getBoundingClientRect().bottom <= edge) lo = mid + 1;
                    else hi = mid;
                }
                for(let i = lo; i < rows.length; i++){
                    if (rows[i].dataset.messageId) {
                        anchor = rows[i].dataset.messageId;
                        offset = rows[i].getBoundingClientRect().top - edge;
                        break;
                    }
                }
            }
            return {
                id,
                top,
                bottom,
                anchor,
                offset,
                rows: []
            };
        }
        function commit(plan) {
            const { id, top, bottom, anchor, offset, rows } = plan;
            const wanted = new Set(rows);
            let cursor = el.firstElementChild, ref;
            for (const row of rows){
                if (cursor !== row) {
                    if (cursor && !wanted.has(cursor) && row.parentNode !== el) el.replaceChild(row, cursor);
                    else el.insertBefore(row, cursor);
                }
                if (anchor && row.dataset.messageId === anchor) ref = row;
                cursor = row.nextElementSibling;
            }
            while(cursor){
                const next = cursor.nextElementSibling;
                el.removeChild(cursor);
                cursor = next;
            }
            current = id;
            follow = bottom;
            if (bottom) el.scrollTop = el.scrollHeight;
            else if (ref) el.scrollTop += ref.getBoundingClientRect().top - el.getBoundingClientRect().top - offset;
            else el.scrollTop = top;
        }
        return {
            begin,
            commit
        };
    }
    const scrollList = stMessageList(e.messagesEl);
    function l() {
        var z;
        const m = e.getCurrentChat(), I = e.getCurrentMessages();
        f(I);
        const plan = scrollList.begin(m?.id, e.state.preserveNextMessageScroll);
        if (!m) {
            plan.rows.push(e.emptyCard("選擇一個群聊", "左側群聊列表會顯示最近摘要、狀態和更新時間。"));
            return scrollList.commit(plan);
        }
        const M = (z = e.renderOrchestrationStatus) == null ? void 0 : z.call(e);
        if (M && plan.rows.push(M), I.length === 0) {
            const q = e.getCurrentRoles(), j = getChatStartupNotice(m, q);
            q.length === 0 ? plan.rows.push(St("尚未加入智能體", "每個群聊可各加入一位 ChatGPT、Claude、Gemini 和 Grok。")) : plan.rows.push(j ? e.emptyCard(j.title, j.body) : e.emptyCard("等待第一條訊息", "直接傳送會記錄訊息；@ 人員或 @所有人 後觸發回覆。"));
        }
        for (const q of buildChatRenderItems(I, e.getCurrentRoles())){
            if (q.type === "time") {
                const j = document.createElement("div");
                j.className = "message-time-divider", j.textContent = q.label, plan.rows.push(j);
                continue;
            }
            plan.rows.push(E(q.message, q.showName, q.showAvatar));
        }
        const P = new Set(I.filter((q)=>q.type === "assistant" && q.status === "pending" && q.roleId).map((q)=>q.roleId));
        for (const q of getVisibleThinkingRoles(e.getCurrentRoles()).filter((j)=>!P.has(j.id)))plan.rows.push(et(q));
        for (const q of getStoppedReplyRoles(e.getCurrentRoles()))plan.rows.push(et(q));
        scrollList.commit(plan);
        st();
    }
    function E(m, I = !0, c = !0) {
        var At;
        const v = vt(m, I, c), _ = e.state.messageNodeCache.get(m.id);
        if ((_ == null ? void 0 : _.signature) === v) return _.node;
        const M = Me(m, I, c);
        if (_ != null && _.streamingSignature && M && _.streamingSignature === M && C(_.node, m)) return x(m.id, v, _.node, M), _.node;
        const P = document.createElement("article");
        if (P.className = `message-row message ${m.type}${I ? "" : " compact"}${c ? "" : " no-avatar"}`, P.dataset.messageId = m.id, m.type === "system") {
            const ue = document.createElement("div");
            ue.className = "message-system-pill";
            const fe = X(m);
            return fe && ue.append(fe), ue.append(document.createTextNode(m.content)), P.append(ue), x(m.id, v, P, M), P;
        }
        const z = document.createElement("div");
        z.className = "message-inner";
        const q = document.createElement("div");
        q.className = `message-avatar ${kt(m)}`, q.textContent = ct(m), q.hidden = !c, Fe(q, $e(m));
        const j = document.createElement("div");
        if (j.className = "message-stack", m.type === "assistant" && I) {
            const ue = document.createElement("div");
            ue.className = "message-name";
            const fe = document.createElement("span");
            fe.className = "message-name-text", fe.textContent = e.messageTitle(m), ue.append(fe);
            const me = $e(m);
            if (me) {
                ue.append(de(me));
            }
            Fe(ue, me), j.append(ue);
        }
        const V = document.createElement("div");
        V.className = "message-bubble";
        const W = X(m);
        W && V.append(W);
        const re = document.createElement("div");
        if (re.className = "message-body", m.type === "assistant" && m.status === "pending" && re.classList.add("thinking-dots"), m.type === "user") {
            const ue = wt(m);
            ue && _t(re, ue);
        }
        m.type === "assistant" && m.status === "pending" && !m.content.trim() ? re.textContent = "正在回覆中 " : m.type === "assistant" && m.status === "error" && isStructuredFailureReason(m.content) ? b(re, el(m.content)) : T(m) ? p(re, m.content) : b(re, m.content), w(re, m), (m.status === "pending" || !!m.content.trim()) && V.append(re);
        const we = d(m);
        we && V.append(we);
        const Xe = Ee(m);
        if (Xe && V.append(Xe), (At = m.references) != null && At.length && V.append(tt(m.references[0])), m.type === "assistant" && !m.senderRoleId) {
            const ue = document.createElement("div");
            ue.className = "message-tools";
            const fe = $e(m);
            m.roleId && m.status === "pending" && fe ? ue.append(G("停止回覆", "stop", ()=>e.stopRoleReply(fe).catch((me)=>e.showError(me instanceof Error ? me.message : String(me))), {
                activateOnPointerDown: !0
            })) : m.roleId && m.status === "error" && fe ? ue.append(G("重新回覆", "retry", ()=>e.retryRoleReply(fe, m.id).catch((me)=>e.showError(me instanceof Error ? me.message : String(me))))) : m.roleId && (fe == null ? void 0 : fe.modelSource) === "external" ? ue.append(G("重新回覆", "retry", ()=>e.retryRoleReply(fe, m.id).catch((me)=>e.showError(me instanceof Error ? me.message : String(me))))) : m.roleId && (ue.append(G("跳轉到原始視窗", "jump", ()=>e.focusRoleFrame(m.chatId, m.roleId))), ue.append(G("重新同步完整回覆", "retry", ()=>F(m)))), m.content.trim() && (ue.append(G("引用回覆", "quote", ()=>e.setReference(m))), ue.append(G("複製回覆", "copy", (me)=>te(me, m)))), V.append(ue);
        }
        return j.append(V), z.append(q, j), P.append(z), x(m.id, v, P, M), P;
    }
    function x(m, I, c, v) {
        for(e.state.messageNodeCache.set(m, {
            signature: I,
            node: c,
            streamingSignature: v
        }); e.state.messageNodeCache.size > Vc;){
            const _ = e.state.messageNodeCache.keys().next().value;
            if (!_) return;
            e.state.messageNodeCache.delete(_);
        }
    }
    function C(m, I) {
        const c = m.querySelector(".message-body");
        return c ? (c.className = "message-body thinking-dots", c.replaceChildren(), I.content.trim() ? T(I) ? p(c, I.content) : b(c, I.content) : c.textContent = "正在回覆中 ", w(c, I), !0) : !1;
    }
    function p(m, I) {
        m.classList.add("markdown-body"), m.innerHTML = Jc.render(R(I));
        for (const c of m.querySelectorAll("a[href]"))c.target = "_blank", c.rel = "noreferrer";
    }
    function b(m, I) {
        m.append(document.createTextNode(I));
    }
    function d(m) {
        var v;
        const I = ((v = m.attachments) == null ? void 0 : v.filter((_)=>_.type === "image")) ?? [];
        if (I.length === 0) return;
        const c = document.createElement("div");
        c.className = `message-image-grid image-count-${Math.min(I.length, 4)}`;
        for (const _ of I)c.append(y(m, _));
        return c;
    }
    function y(m, I) {
        const c = document.createElement("div");
        if (c.className = `message-image-tile ${I.status === "error" ? "message-image-error" : "message-image-loading"}`, I.status === "error") {
            const P = document.createElement("span");
            P.textContent = I.error || "圖片獲取失敗";
            const z = document.createElement("button");
            return z.type = "button", z.className = "message-image-retry", z.textContent = "重新同步", z.addEventListener("click", (q)=>{
                q.stopPropagation(), F(m);
            }), c.append(P, z), c;
        }
        const v = document.createElement("button");
        v.type = "button", v.className = "message-image-preview", v.setAttribute("aria-label", "預覽圖片"), v.disabled = !0;
        const _ = document.createElement("img");
        _.alt = I.alt || "ChatGPT 生成圖片", _.loading = "lazy", _.decoding = "async", I.width && (_.width = I.width), I.height && (_.height = I.height), v.append(_);
        const M = G("下載圖片", "download", ()=>{
            k(I).catch((P)=>e.showError(P instanceof Error ? P.message : String(P)));
        });
        return M.classList.add("message-image-download"), M.disabled = !0, c.append(v, M), S(I.id).then((P)=>{
            if (!P || !c.isConnected) {
                P && !c.isConnected && h(I.id);
                return;
            }
            _.src = P, v.disabled = !1, M.disabled = !1, c.classList.remove("message-image-loading"), v.addEventListener("click", ()=>window.open(P, "_blank", "noopener"));
        }).catch((P)=>{
            c.className = "message-image-tile message-image-error", c.replaceChildren();
            const z = document.createElement("span");
            z.textContent = P instanceof Error ? P.message : "圖片讀取失敗", c.append(z);
        }), c;
    }
    async function S(m) {
        const I = i.get(m);
        if (I) return I;
        const c = s.get(m);
        if (c) return c;
        const v = (async ()=>{
            var P;
            const _ = await ((P = e.loadImageAttachment) == null ? void 0 : P.call(e, m));
            if (!_) throw new Error("本地圖片不可用，請重新同步");
            const M = URL.createObjectURL(_.blob);
            return i.set(m, M), M;
        })().finally(()=>{
            s.delete(m);
        });
        return s.set(m, v), v;
    }
    async function k(m) {
        const I = await S(m.id);
        if (!I) throw new Error("本地圖片不可用，請重新同步");
        const c = document.createElement("a");
        c.href = I, c.download = m.fileName || "chatgpt-image.png", c.rel = "noreferrer", c.click();
    }
    function f(m) {
        const I = new Set(m.flatMap((c)=>c.attachments ?? []).filter((c)=>c.status === "ready").map((c)=>c.id));
        for (const c of i.keys())I.has(c) || h(c);
    }
    function h(m) {
        const I = i.get(m);
        I && (URL.revokeObjectURL(I), i.delete(m));
    }
    function w(m, I) {
        var v;
        const c = (v = e.getStore().messageHighlightsById) == null ? void 0 : v[I.id];
        c != null && c.length && applyHighlightsToBody(m, c);
    }
    function T(m) {
        return m.contentFormat === "markdown" || m.type === "assistant";
    }
    function R(m) {
        if (!N(m)) return m;
        const I = document.createElement("template");
        return I.innerHTML = m, extractMarkdownFromDom(I.content) || m;
    }
    function N(m) {
        return /<(table|thead|tbody|tr|th|td|pre|code|math|mi|mn|mo|msup|msub|mfrac|semantics|annotation|annotation-xml)\b/i.test(m);
    }
    function G(m, I, c, v = {}) {
        const _ = document.createElement("button");
        _.type = "button", _.className = "message-tool-btn", _.setAttribute("aria-label", m), U(_, I);
        if (I === "stop") _.dataset.stStop = "";
        let M = !1;
        return v.activateOnPointerDown && _.addEventListener("pointerdown", (P)=>{
            typeof PointerEvent < "u" && P instanceof PointerEvent && P.button !== 0 || (P.preventDefault(), P.stopPropagation(), M = !0, c(_));
        }), _.addEventListener("click", (P)=>{
            if (M) {
                M = !1;
                return;
            }
            P.stopPropagation(), c(_);
        }), _;
    }
    function U(m, I) {
        m.replaceChildren(O(I));
    }
    function O(m) {
        const I = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        I.setAttribute("viewBox", "0 0 24 24"), I.setAttribute("aria-hidden", "true"), I.setAttribute("focusable", "false");
        const c = document.createElementNS("http://www.w3.org/2000/svg", "path");
        return c.setAttribute("d", Y(m)), I.append(c), I;
    }
    function Y(m) {
        return m === "copy" ? "M8 7.5A2.5 2.5 0 0 1 10.5 5h6A2.5 2.5 0 0 1 19 7.5v6A2.5 2.5 0 0 1 16.5 16h-6A2.5 2.5 0 0 1 8 13.5v-6Zm-3 3A2.5 2.5 0 0 1 7.5 8H8v5.5a2.5 2.5 0 0 0 2.5 2.5H16v.5a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 5 16.5v-6Z" : m === "quote" ? "M7.2 6.5c-1.7 1.4-2.7 3-2.7 5.1 0 1.9 1.1 3.2 2.8 3.2 1.3 0 2.3-.9 2.3-2.2 0-1.2-.8-2-2-2.1.2-1.1.9-2 2.1-3l-1.1-1.4c-.5.1-1 .2-1.4.4Zm8 0c-1.7 1.4-2.7 3-2.7 5.1 0 1.9 1.1 3.2 2.8 3.2 1.3 0 2.3-.9 2.3-2.2 0-1.2-.8-2-2-2.1.2-1.1.9-2 2.1-3l-1.1-1.4c-.5.1-1 .2-1.4.4Z" : m === "check" ? "M9.2 16.4 4.8 12l1.4-1.4 3 3 8.6-8.6 1.4 1.4-10 10Z" : m === "stop" ? "M7.5 6h9A1.5 1.5 0 0 1 18 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6Z" : m === "retry" ? "M12 5a7 7 0 1 1-6.3 4H4a9 9 0 1 0 2.6-4.4L4 2v7h7L8.1 6.1A7 7 0 0 1 12 5Z" : m === "download" ? "M11 4h2v8.2l2.6-2.6L17 11l-5 5-5-5 1.4-1.4 2.6 2.6V4Zm-5 13h12v2H6v-2Z" : "M14 5h5v5h-1.6V7.7l-7.1 7.1-1.1-1.1 7.1-7.1H14V5ZM6.5 6h4v1.6h-4a.9.9 0 0 0-.9.9v9a.9.9 0 0 0 .9.9h9a.9.9 0 0 0 .9-.9v-4H18v4A2.5 2.5 0 0 1 15.5 20h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6Z";
    }
    async function te(m, I) {
        try {
            await K(I), H(m);
        } catch (c) {
            e.showError(c instanceof Error ? c.message : String(c));
        }
    }
    function F(m) {
        if (e.log.warn("ui:message-resync:click", {
            chatId: m.chatId,
            roleId: m.roleId,
            messageId: m.id,
            contentLength: m.content.length
        }), !m.roleId) {
            e.log.warn("ui:message-resync:missing-role", {
                chatId: m.chatId,
                messageId: m.id
            });
            return;
        }
        e.state.preserveNextMessageScroll = !0, e.resyncMessageReply(m).then(()=>{
            e.showSuccess("執行成功了");
        }).catch((I)=>{
            e.log.warn("ui:message-resync:failed", {
                chatId: m.chatId,
                roleId: m.roleId,
                messageId: m.id,
                error: I instanceof Error ? I.message : String(I)
            }), e.showError(I instanceof Error ? I.message : String(I));
        }).finally(()=>{
            e.state.preserveNextMessageScroll = !1;
        });
    }
    function H(m) {
        m.classList.add("copied"), m.setAttribute("aria-label", "已複製"), U(m, "check"), window.setTimeout(()=>{
            m.classList.remove("copied"), m.setAttribute("aria-label", "複製回覆"), U(m, "copy");
        }, Zc);
    }
    async function K(m) {
        var I;
        if (!((I = navigator.clipboard) != null && I.writeText)) throw new Error("當前瀏覽器不支持複製");
        await navigator.clipboard.writeText(m.content);
    }
    function X(m) {
        if (!m.orchestrationKind) return;
        const I = document.createElement("div");
        return I.className = `orchestration-message-label orchestration-message-${m.orchestrationKind}`, I.textContent = se(m), I;
    }
    function se(m) {
        const I = [
            "編排"
        ];
        return m.orchestrationStageIndex !== void 0 && I.push(`第 ${m.orchestrationStageIndex + 1} 步`), I.push(be(m.orchestrationKind)), I.join(" · ");
    }
    function be(m) {
        return m === "task" ? "任務" : m === "role" ? "人員" : m === "review" ? "複核" : "狀態";
    }
    function Ee(m) {
        if (m.orchestrationKind !== "review") return;
        const I = Oe(m);
        if (!I) return;
        const c = document.createElement("div");
        return c.className = "orchestration-review-summary", c.append(Je("決策", Ct(I.decision))), I.reason && c.append(Je("原因", I.reason)), I.failedCriteria.length > 0 && c.append(Je("未通過", I.failedCriteria.join("、"))), I.nextRoundInstruction && c.append(Je("重試說明", I.nextRoundInstruction)), c;
    }
    function Oe(m) {
        var c;
        if (!m.orchestrationRunId) return;
        const I = e.getStore().orchestrationRunsById[m.orchestrationRunId];
        for (const v of (I == null ? void 0 : I.stageRuns) ?? []){
            const _ = (c = v.reviewResults) == null ? void 0 : c.find((M)=>M.messageId === m.id);
            if (_) return _;
        }
    }
    function Je(m, I) {
        const c = document.createElement("div");
        c.className = "orchestration-review-line";
        const v = document.createElement("span");
        v.textContent = `${m}：`;
        const _ = document.createElement("span");
        return _.textContent = I, c.append(v, _), c;
    }
    function Ct(m) {
        return m === "pass" ? "通過" : "不通過";
    }
    function vt(m, I = !0, c = !0) {
        var v, _;
        return JSON.stringify({
            type: m.type,
            roleId: m.roleId,
            roleName: m.roleName,
            roleSite: (v = $e(m)) == null ? void 0 : v.chatSite,
            content: m.content,
            contentFormat: m.contentFormat,
            attachments: m.attachments,
            createdAt: m.createdAt,
            status: m.status,
            references: m.references,
            orchestrationRunId: m.orchestrationRunId,
            orchestrationRound: m.orchestrationRound,
            orchestrationStageId: m.orchestrationStageId,
            orchestrationStageIndex: m.orchestrationStageIndex,
            orchestrationKind: m.orchestrationKind,
            orchestrationReviewResult: Oe(m),
            highlights: (_ = e.getStore().messageHighlightsById) == null ? void 0 : _[m.id],
            targetRoleIds: m.targetRoleIds,
            mentionedRoleIds: m.mentionedRoleIds,
            mentionsAll: m.mentionsAll,
            showName: I,
            showAvatar: c
        });
    }
    function Me(m, I = !0, c = !0) {
        var v, _;
        if (!(m.type !== "assistant" || m.status !== "pending")) return JSON.stringify({
            type: m.type,
            roleId: m.roleId,
            roleName: m.roleName,
            roleSite: (v = $e(m)) == null ? void 0 : v.chatSite,
            contentFormat: m.contentFormat,
            createdAt: m.createdAt,
            status: m.status,
            references: m.references,
            orchestrationRunId: m.orchestrationRunId,
            orchestrationRound: m.orchestrationRound,
            orchestrationStageId: m.orchestrationStageId,
            orchestrationStageIndex: m.orchestrationStageIndex,
            orchestrationKind: m.orchestrationKind,
            orchestrationReviewResult: Oe(m),
            highlights: (_ = e.getStore().messageHighlightsById) == null ? void 0 : _[m.id],
            showName: I,
            showAvatar: c
        });
    }
    function wt(m) {
        var _;
        if (!m.mentionsAll && !((_ = m.mentionedRoleIds) != null && _.length)) return;
        const I = e.getStore(), c = (m.mentionedRoleIds ?? []).map((M)=>I.rolesById[M]).filter((M)=>!!M);
        if (!m.mentionsAll && c.length === 0) return;
        const v = document.createElement("div");
        if (v.className = "message-mentions", m.mentionsAll) {
            const M = document.createElement("span");
            M.className = "message-mention", M.textContent = "@所有人", v.append(M);
        }
        for (const M of c){
            const P = document.createElement("span");
            P.className = "message-mention", P.textContent = `@${roleMentionLabel(M, Ge())}`, v.append(P);
        }
        return v;
    }
    function _t(m, I) {
        m.append(I);
    }
    function st() {
        for (const I of e.state.thinkingTimeoutTimers)window.clearTimeout(I);
        e.state.thinkingTimeoutTimers = [];
        const m = Date.now();
        for (const I of e.getCurrentRoles()){
            if (I.status !== "thinking") continue;
            const c = THINKING_TIMEOUT_MS - (m - I.updatedAt);
            if (c <= 0) {
                e.state.loggedThinkingTimeoutRoleIds.has(I.id) || (e.state.loggedThinkingTimeoutRoleIds.add(I.id), e.log.warn("ui:thinking-bubble:timeout", {
                    chatId: I.chatId,
                    roleId: I.id,
                    timeoutMs: THINKING_TIMEOUT_MS
                }));
                continue;
            }
            e.state.loggedThinkingTimeoutRoleIds.delete(I.id), e.state.thinkingTimeoutTimers.push(window.setTimeout(e.render, c + 1));
        }
    }
    function et(m, I = !0, c = !0) {
        const v = m.status === "stopped", _ = document.createElement("article");
        _.className = `message-row message assistant ${v ? "stopped" : "thinking"}${I ? "" : " compact"}${c ? "" : " no-avatar"}`;
        const M = document.createElement("div");
        M.className = "message-inner";
        const P = document.createElement("div");
        P.className = `message-avatar ${e.roleToneClass(m.name)}`, P.textContent = e.roleAvatarLabel(m.name), P.hidden = !c, Fe(P, m);
        const z = document.createElement("div");
        if (z.className = "message-stack", I) {
            const W = document.createElement("div");
            W.className = "message-name";
            const re = document.createElement("span");
            re.className = "message-name-text", re.textContent = m.name, W.append(re, de(m));
            Fe(W, m), z.append(W);
        }
        const q = document.createElement("div");
        q.className = "message-bubble";
        const j = document.createElement("div");
        j.className = `message-body${v ? "" : " thinking-dots"}`, v || (j.dataset.otWait = m.id), j.textContent = v ? "已停止回覆" : "正在回覆中 ", q.append(j);
        const V = document.createElement("div");
        return V.className = "message-tools", V.append(v ? G("重新傳送", "retry", ()=>e.retryRoleReply(m).catch((W)=>e.showError(W instanceof Error ? W.message : String(W)))) : G("停止回覆", "stop", ()=>e.stopRoleReply(m).catch((W)=>e.showError(W instanceof Error ? W.message : String(W))), {
            activateOnPointerDown: !0
        })), q.append(V), z.append(q), M.append(P, z), _.append(M), _;
    }
    function tt(m) {
        const I = document.createElement("div");
        return I.className = "reference-box", I.textContent = `引用 ${m.roleName || "人員"}：${It(m.contentSnapshot, 160)}`, I;
    }
    function St(m, I) {
        const c = e.emptyCard(m, I), v = c.querySelector(".empty-card"), _ = document.createElement("button");
        return _.type = "button", _.className = "btn btn-primary", _.textContent = "加入智能體", _.addEventListener("click", e.openAddPersonDialog), v == null || v.append(_), c;
    }
    function ct(m) {
        return m.type === "user" ? "你" : e.roleAvatarLabel(m.roleName);
    }
    function kt(m) {
        return m.type === "user" ? "role-tone-5" : e.roleToneClass(m.roleName);
    }
    function It(m, I) {
        return m.length > I ? `${m.slice(0, I)}…` : m;
    }
    function $e(m) {
        if (!m.roleId) return;
        const I = e.getStore().rolesById[m.roleId];
        return (I == null ? void 0 : I.chatId) === m.chatId ? I : void 0;
    }
    function Fe(m, I) {
        I && (m.classList.add("mention-shortcut"), m.title = `@${roleMentionLabel(I, Ge())}`, m.addEventListener("click", (c)=>{
            c.stopPropagation(), e.insertMention(I);
        }), m.addEventListener("contextmenu", (c)=>{
            c.preventDefault(), c.stopPropagation(), e.insertMention(I);
        }));
    }
    e.messagesEl.addEventListener("mousedown", it), e.messagesEl.addEventListener("pointerdown", it), e.messagesEl.addEventListener("dragstart", ee), document.addEventListener("mouseup", ke), document.addEventListener("pointerup", ke), document.addEventListener("selectionchange", ()=>{
        if (u) return;
        const m = window.getSelection();
        if (!m || m.isCollapsed || m.rangeCount === 0) {
            J();
            return;
        }
        A();
    }), document.addEventListener("click", (m)=>{
        if (o) {
            o = !1;
            return;
        }
        if (t != null && t.contains(m.target)) return;
        const I = m.target;
        I != null && I.closest(".message-body") || J();
    }), document.addEventListener("keydown", (m)=>{
        m.key === "Escape" && J();
    });
    function it(m) {
        const I = m.target;
        !I || I.closest('button, input, textarea, select, a, [role="button"]') || e.messagesEl.contains(I) && (u = !0, L(), J());
    }
    function ke(m) {
        const I = m.target;
        !u && (!I || !e.messagesEl.contains(I)) || (u = !1, o = !0, A());
    }
    function ee() {
        u = !1, o = !1, L(), J();
    }
    function A() {
        L(), a = window.setTimeout(()=>{
            a = void 0, $();
        }, Qc);
    }
    function L() {
        a !== void 0 && (window.clearTimeout(a), a = void 0);
    }
    function $() {
        const m = window.getSelection();
        if (!m || m.isCollapsed || m.rangeCount === 0) {
            J();
            return;
        }
        const I = m.getRangeAt(0), c = closestMessageBody(I.commonAncestorContainer);
        if (!c || !e.messagesEl.contains(c)) {
            J();
            return;
        }
        const v = c.closest(".message-row[data-message-id]"), _ = v == null ? void 0 : v.dataset.messageId, M = _ ? e.getStore().messagesById[_] : void 0, P = m.toString().trim();
        if (!M || !P) {
            J();
            return;
        }
        const z = M.content.indexOf(P);
        if (z < 0) {
            J();
            return;
        }
        n = {
            message: M,
            text: P,
            startOffset: z,
            endOffset: z + P.length,
            rect: rangeRect(I),
            color: r
        }, B();
    }
    function B() {
        if (!n) return;
        t == null || t.remove(), t = document.createElement("div"), t.className = "mark-menu";
        const m = document.createElement("div");
        m.className = "mark-color-row", m.setAttribute("aria-label", "高亮顏色");
        for (const q of messageHighlightColors)m.append(Q(q.value, q.label));
        t.append(m, Z("高亮", "高亮", ce)), document.body.append(t);
        const I = t.getBoundingClientRect(), c = I.height || t.offsetHeight || Xc, v = I.width || t.offsetWidth, _ = n.rect.top - c - Jr, M = _ >= 8 ? _ : Math.min(Math.max(8, n.rect.bottom + Jr), window.innerHeight - c - 8), P = n.rect.left + n.rect.width / 2 - v / 2, z = Math.min(Math.max(8, P), window.innerWidth - v - 8);
        t.style.top = `${M}px`, t.style.left = `${z}px`;
    }
    function Z(m, I, c) {
        const v = document.createElement("button");
        return v.type = "button", v.textContent = m, v.setAttribute("aria-label", I), v.addEventListener("click", (_)=>{
            _.preventDefault(), _.stopPropagation(), c();
        }), v;
    }
    function Q(m, I) {
        const c = document.createElement("button");
        return c.type = "button", c.className = "mark-color-btn", c.setAttribute("aria-label", `高亮顏色：${I}`), c.setAttribute("aria-pressed", String((n == null ? void 0 : n.color) === m)), c.style.setProperty("--mark-color-rgb", messageHighlightColorRgb(m)), c.addEventListener("click", (v)=>{
            v.preventDefault(), v.stopPropagation(), r = m, n && (n.color = m), B();
        }), c;
    }
    function ce() {
        var v;
        const I = n;
        I && (e.runCommand("GROUP_MESSAGE_HIGHLIGHT_CREATE", {
            chatId: I.message.chatId,
            messageId: I.message.id,
            text: I.text,
            startOffset: I.startOffset,
            endOffset: I.endOffset,
            color: I.color
        }).catch((_)=>e.showError(_ instanceof Error ? _.message : String(_))), (v = window.getSelection()) == null || v.removeAllRanges(), J());
    }
    function J() {
        L(), n = void 0, t == null || t.remove(), t = void 0;
    }
    function de(m) {
        const I = document.createElement("span");
        return I.className = `role-site-badge ${m.modelSource === "external" ? "site-pill-external" : `site-pill-${m.chatSite ?? "gemini"}`}`, I.textContent = roleModelLabel(m, Ge()), I;
    }
    function Ge() {
        return roleMentionLabelOptionsFromSettings(e.getStore().settings);
    }
    return {
        renderMessages: l
    };
}
function closestMessageBody(e) {
    const t = e.nodeType === Node.ELEMENT_NODE ? e : e.parentElement;
    return (t == null ? void 0 : t.closest(".message-body")) ?? void 0;
}
function rangeRect(e) {
    return typeof e.getBoundingClientRect == "function" ? e.getBoundingClientRect() : new DOMRect(8, 8, 1, 1);
}
function applyHighlightsToBody(e, t) {
    const n = e.textContent ?? "", r = t.map((o)=>{
        const a = n.slice(o.startOffset, o.endOffset) === o.text ? o.startOffset : n.indexOf(o.text);
        return a >= 0 ? {
            ...o,
            startOffset: a,
            endOffset: a + o.text.length
        } : void 0;
    }).filter((o)=>!!o).sort((o, a)=>o.startOffset - a.startOffset);
    let u = 0;
    for (const o of r)o.startOffset < u || (wrapTextRange(e, o.startOffset, o.endOffset, o.color), u = o.endOffset);
}
function wrapTextRange(e, t, n, r) {
    var i;
    const u = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    let o = 0;
    const a = [];
    for(; u.nextNode();){
        const s = u.currentNode, l = o, g = l + s.data.length;
        g > t && l < n && a.push({
            node: s,
            start: Math.max(0, t - l),
            end: Math.min(s.data.length, n - l)
        }), o = g;
    }
    for (const s of a.reverse()){
        const l = s.node.splitText(s.start);
        l.splitText(s.end - s.start);
        const g = document.createElement("span");
        g.className = "message-highlight", g.style.setProperty("--message-highlight-rgb", messageHighlightColorRgb(r)), (i = l.parentNode) == null || i.insertBefore(g, l), g.append(l);
    }
}

