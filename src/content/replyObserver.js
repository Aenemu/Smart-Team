var Ht = 2500, De = 1500, Ut = 1000, Gt = 12e4, Ft = 50, Oe = 3000;
function He(options) {
    let { siteAdapter: t, roleSession: n, log: r } = options, i = new Set, o = new WeakMap, s = new Set, d = 0, h = "", b = null, u = !1, p = _e(), g = ke(Gt, (a, l)=>{
        let f = n.getAssignedRole();
        r.warn("reply-timeout", {
            messageId: a,
            roleId: f?.roleId,
            roleName: f?.roleName,
            reason: l
        });
        let c = n.getActiveReplyAttemptId();
        if (n.getActivePrompt()?.messageId === a && t.isGenerating()) {
            r.warn("reply-timeout:extended-generating", {
                messageId: a,
                roleId: f?.roleId,
                roleName: f?.roleName
            }), options.sendRuntimeMessage({
                type: "TEAM_ROLE_STATUS",
                status: "generating",
                ...ge()
            }).catch((M)=>r.warn("reply-timeout:heartbeat-failed", {
                    messageId: a,
                    error: M instanceof Error ? M.message : String(M)
                })), g.arm(a);
            return;
        }
        if (!t.isGenerating() && Lt(a, "timeout-compensation")) return;
        n.clearActivePrompt(a);
        let P = ge();
        options.sendRuntimeMessage({
            type: "TEAM_ROLE_STATUS",
            status: "error",
            ...P,
            error: l
        }).catch((M)=>r.warn("reply-timeout:status-failed", {
                error: M instanceof Error ? M.message : String(M)
            })), options.reportRoleError(a, l, void 0, void 0, c), Z();
    });
    function B() {
        return t.getConversationId();
    }
    function Ct(a) {
        let l = t.getResponseContainers(), f = l.map((m)=>t.readResponseText(m)).filter(Boolean), c = l.map((m)=>Y(m)).filter(hasReplySnapshot);
        i = new Set(l), o = new WeakMap;
        for (let m of c)o.set(m.element, m.key);
        s = new Set(c.map((m)=>m.key)), d = Pe(l), h = a ?? "", p.seed(B(), f), r.debug("reply-baseline:captured", {
            messageId: a,
            conversationId: B(),
            containerCount: i.size,
            replyCount: s.size,
            positionalContainerCount: d,
            promptId: h
        });
    }
    function ce() {
        i.clear(), o = new WeakMap, s.clear(), d = 0, h = "";
    }
    function At(a) {
        let l = (a ?? []).map((f)=>f.trim()).filter(Boolean);
        l.length !== 0 && (p.seedGlobal(l), r.debug("reply-history:seeded", {
            count: l.length,
            conversationId: B()
        }));
    }
    function pe(a, l) {
        let f = t.getResponseContainers(), c = f.indexOf(l), m = Y(l, a);
        if (!hasReplySnapshot(m)) return !0;
        let P, M;
        for (let A of i)if (A === l || A.contains(l)) {
            P = A, M = o.get(A);
            break;
        }
        let C = !!(P && M === m.key);
        return c >= 0 && f.length > d && c >= d && !C ? !1 : s.has(m.key) ? !0 : P ? C : !1;
    }
    function It(a) {
        return k(t.getResponseContainers()).map((l)=>Y(l)).filter((l)=>hasReplySnapshot(l) && !pe(l.text, l.element)).reverse().find((l)=>p.consumeIfNewForMessage(B(), l.key, n.getActiveReplyAttemptId() || a));
    }
    function Mt() {
        return k(t.getResponseContainers()).map((a)=>Y(a)).filter((a)=>hasReplySnapshot(a) && !pe(a.text, a.element)).reverse()[0];
    }
    function Z() {
        b && (window.clearTimeout(b), b = null), u = !1;
    }
    function me(a) {
        return a.replace(/\s+/g, "").length;
    }
    function fe(a) {
        let l = me(a);
        return l > 0 && l <= Ft;
    }
    function vt(a, l) {
        Z(), g.arm(a);
        let f = "", c = 0, m = ()=>{
            b = window.setTimeout(M, Ut);
        }, P = ()=>{
            f = "", c = 0;
        }, M = ()=>{
            b = null;
            let C = n.getActivePrompt();
            if (C?.messageId !== a || C.replyAttemptId !== l) {
                Z();
                return;
            }
            if (u) {
                m();
                return;
            }
            let A = Mt();
            if (!A) {
                P(), m();
                return;
            }
            let E = Y(A.element, A.text), S = Date.now(), O = t.isGenerating();
            if (E.key !== f) {
                f = E.key, c = S, r.debug("reply-poll:candidate", {
                    messageId: a,
                    textLength: A.text.length,
                    imageCount: E.images.length
                }), m();
                return;
            }
            let I = S - c;
            if (I < De) {
                m();
                return;
            }
            if (O) {
                r.debug("reply-poll:defer-generating", {
                    messageId: a,
                    stableDuration: I,
                    textLength: A.text.length
                }), m();
                return;
            }
            if (A.text && fe(A.text) && I < Oe) {
                r.debug("reply-poll:defer-short", {
                    messageId: a,
                    stableDuration: I,
                    textLength: A.text.length,
                    normalizedLength: me(A.text)
                }), m();
                return;
            }
            u = !0, le(t, A.element, A.text, r).then((v)=>{
                let D = n.getActivePrompt(), Ie = n.getAssignedRole();
                if (!(D?.messageId !== a || D.replyAttemptId !== l)) {
                    if (!p.consumeIfNewForMessage(B(), reportableReplyKey(v), l || a)) {
                        r.debug("reply-poll:skipped", {
                            messageId: a,
                            textLength: v.text.length,
                            roleId: Ie?.roleId
                        }), m();
                        return;
                    }
                    r.warn("reply-poll:compensated", {
                        messageId: a,
                        textLength: v.text.length,
                        roleId: Ie?.roleId
                    }), ie(a, v, "polling-compensation");
                }
            }).catch((v)=>{
                r.warn("reply-poll:resolve-failed", {
                    messageId: a,
                    error: v instanceof Error ? v.message : String(v)
                });
                let D = n.getActivePrompt();
                D?.messageId === a && D.replyAttemptId === l && m();
            }).finally(()=>{
                u = !1;
            });
        };
        m();
    }
    function ie(a, l, f) {
        let c = n.getAssignedRole();
        if (!c) return;
        let m = n.getActiveReplyAttemptId();
        ce(), g.clear(), Z();
        let P = l.text;
        r.info("reply:accepted", {
            messageId: a,
            textLength: P.length,
            roleId: c.roleId,
            roleName: c.roleName,
            source: f
        });
        let M = t.getConversationSnapshot();
        const payload = {
            type: "TEAM_ROLE_REPLY",
            chatId: n.getAssignedChatId(c),
            roleId: c.roleId,
            messageId: a,
            replyAttemptId: m,
            content: P,
            contentFormat: l.contentFormat,
            images: l.images,
            conversationId: M.conversationId,
            conversationUrl: M.conversationUrl
        };
        const current = ()=>n.getActiveMessageId() === a && n.getActiveReplyAttemptId() === m;
        async function report() {
            for(let index = 0; index < 3 && current(); index++){
                let timer;
                try {
                    const result = await Promise.race([
                        options.sendRuntimeMessage(payload),
                        new Promise((_, reject)=>{
                            timer = setTimeout(()=>reject(Error('群聊回傳逾時')), 8000);
                        })
                    ]);
                    if (!current()) return;
                    if (!result?.ok) throw Error(result?.error || '群聊未確認接收');
                    n.clearActivePrompt(a);
                    Z();
                    return;
                } catch (err) {
                    if (!current()) return;
                    r.warn('reply:report-failed', {
                        messageId: a,
                        error: String(err)
                    });
                    if (index === 2) {
                        n.clearActivePrompt(a);
                        Z();
                        options.reportRoleError(a, '已擷取回覆，但群聊未確認接收。請檢查原始視窗。', payload.chatId, payload.roleId, m);
                        return;
                    }
                    await new Promise((resolve)=>setTimeout(resolve, 500 * (index + 1)));
                } finally{
                    clearTimeout(timer);
                }
            }
        }
        void report();
    }
    function ge() {
        let a = n.getAssignedRole(), l = n.getAssignedChatId(a), f = a?.roleId;
        return {
            ...l ? {
                chatId: l
            } : {},
            ...f ? {
                roleId: f
            } : {}
        };
    }
    function Lt(a, l) {
        let f = n.getAssignedRole();
        if (!f) return !1;
        let c = It(a);
        if (!c) return !1;
        r.warn("reply:compensated", {
            messageId: a,
            textLength: c.text.length,
            roleId: f.roleId,
            source: l
        });
        let m = Y(c.element, c.text);
        return ie(a, {
            text: c.text,
            ...m.images.length > 0 ? {
                images: m.images
            } : {}
        }, l), !0;
    }
    function wt(a) {
        let l = null, f = new Set, c = new WeakMap;
        function m(E) {
            let S = t.readResponseText(E);
            if (!fe(S)) {
                c.delete(E);
                return;
            }
            c.get(E)?.text !== S && c.set(E, {
                text: S,
                since: Date.now()
            });
        }
        function P(E, S) {
            if (!fe(S)) return c.delete(E), !1;
            let O = c.get(E);
            if (!O || O.text !== S) return c.set(E, {
                text: S,
                since: Date.now()
            }), !0;
            let I = Date.now() - O.since;
            return I >= Oe ? (c.delete(E), !1) : (r.debug("observer:defer-short", {
                stableDuration: I,
                textLength: S.length,
                normalizedLength: me(S)
            }), !0);
        }
        function M() {
            l && (window.clearTimeout(l), l = null);
            let E = f.size, S = k([
                ...f
            ]), O = S.map((I)=>Y(I)).filter(hasReplySnapshot);
            r.debug("observer:flush", {
                pending: E,
                kept: S.length,
                snapshots: O.length
            }), f.clear(), window.setTimeout(()=>{
                let I = t.isGenerating();
                for (let v of O){
                    if (!v.element.isConnected) continue;
                    let D = Y(v.element);
                    if (hasReplySnapshot(D)) {
                        if (I || D.key !== v.key) {
                            r.debug("observer:defer-unstable", {
                                generating: I,
                                previousLength: v.text.length,
                                currentLength: D.text.length
                            }), C(v.element);
                            continue;
                        }
                        if (D.text && P(v.element, D.text)) {
                            C(v.element);
                            continue;
                        }
                        r.debug("observer:stable", {
                            textLength: D.text.length,
                            imageCount: D.images.length
                        }), a(D.text, v.element);
                    }
                }
            }, De);
        }
        function C(E) {
            m(E), f.add(E), l && window.clearTimeout(l), l = window.setTimeout(M, Ht);
        }
        function A(E) {
            if (E.nodeType === Node.TEXT_NODE) {
                let I = t.findResponseContainer(E.parentElement);
                I && C(I);
                return;
            }
            if (E.nodeType !== Node.ELEMENT_NODE) return;
            let S = E, O = t.findResponseContainer(S);
            if (O) {
                C(O);
                return;
            }
            for (let I of t.getResponseContainers())S.contains(I) && C(I);
        }
        new MutationObserver((E)=>{
            for (let S of E){
                if (S.type === "characterData" || S.type === "attributes") {
                    A(S.target);
                    continue;
                }
                S.addedNodes.forEach(A);
            }
        }).observe(document.body, {
            childList: !0,
            subtree: !0,
            characterData: !0,
            attributes: !0,
            attributeFilter: [
                "src",
                "data-turn-status",
                "data-final-response"
            ]
        }), requestAnimationFrame(()=>{
            t.getResponseContainers().forEach(C);
        });
    }
    function xt() {
        wt((a, l)=>{
            let f = n.getAssignedRole();
            if (!f) return;
            let attempt = n.getActiveReplyAttemptId(), c = n.getActiveMessageId();
            if (!c || t.otState?.clicked === false) {
                r.debug("reply:skipped-no-active-message", {
                    textLength: a.length,
                    roleId: f.roleId
                });
                return;
            }
            if (c && pe(a, l)) {
                r.debug("reply:skipped-baseline", {
                    messageId: c,
                    textLength: a.length,
                    roleId: f.roleId
                });
                return;
            }
            le(t, l, a, r).then((m)=>{
                let P = n.getAssignedRole();
                if (P && n.getActiveMessageId() === c && n.getActiveReplyAttemptId() === attempt) {
                    if (!p.consumeIfNewForMessage(B(), reportableReplyKey(m), attempt || c)) {
                        r.debug("reply:skipped", {
                            messageId: c,
                            textLength: m.text.length,
                            roleId: P.roleId
                        });
                        return;
                    }
                    ie(c, m, "observer");
                }
            }).catch(()=>{
                let m = n.getAssignedRole();
                if (m && n.getActiveMessageId() === c && n.getActiveReplyAttemptId() === attempt) {
                    if (!p.consumeIfNewForMessage(B(), a, attempt || c)) {
                        r.debug("reply:skipped", {
                            messageId: c,
                            textLength: a.length,
                            roleId: m.roleId
                        });
                        return;
                    }
                    ie(c, {
                        text: a
                    }, "observer");
                }
            });
        });
    }
    function kt() {
        ce(), g.clear(), Z(), p.seed(B(), t.getAllAssistantReplies());
    }
    function Y(a, l) {
        let f = l ?? t.readResponseText(a), c = t.readResponseImages?.(a) ?? [];
        return {
            element: a,
            text: f,
            images: c,
            key: buildReplyKey(f, c)
        };
    }
    return {
        capturePromptReplyBaseline: Ct,
        clearPromptReplyBaseline: ce,
        clearReplyPolling: ()=>{
            g.clear();
            Z();
        },
        startReplyPolling: vt,
        startReplyReporting: xt,
        seedStoredRoleReplies: At,
        resetForAssignedRole: kt
    };
}
function hasReplySnapshot(e) {
    return !!(e.text.trim() || e.images.length > 0);
}
function buildReplyKey(e, t) {
    return `${e.trim()}\0${t.map((n)=>n.sourceUrl).sort().join("\0")}`;
}
function reportableReplyKey(e) {
    return buildReplyKey(e.text, e.images ?? []);
}

