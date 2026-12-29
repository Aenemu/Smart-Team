function createChatListView(deps) {
    function t() {
        var C, p;
        const E = deps.getStore(), x = stRooms(E);
        if (deps.storeSummaryEl.textContent = o(`${x.length} 個群聊`), deps.chatListEl.replaceChildren(), !stUI.contacts && x.length === 0) {
            deps.chatListEl.append(deps.emptyCard(stUI.query ? stLabel("沒有符合的對話","No matches") : o("還沒有群聊"), stUI.query ? "" : o("建立群聊後即可加入智能體。")));
            return;
        }
        for (const b of x){
            const d = document.createElement("section"), y = b.id !== deps.state.selectedChatId && !!((p = (C = E.viewState) == null ? void 0 : C.chatHasNewMessageById) != null && p[b.id]);
            d.className = `chat-item${b.id === deps.state.selectedChatId ? " active" : ""}${y ? " has-activity" : ""}`, d.tabIndex = 0, d.setAttribute("role", "button"), d.setAttribute("aria-label", u() === "en" ? `Switch to ${b.name}` : `切換到 ${b.name}`), d.addEventListener("click", ()=>n(b.id)), d.addEventListener("keydown", (G)=>{
                G.key !== "Enter" && G.key !== " " || (G.preventDefault(), n(b.id));
            });
            const S = document.createElement("div");
            S.className = `chat-avatar ${deps.roleToneClass(b.name)}`, S.textContent = deps.roleAvatarLabel(b.name); stFace(S,b.id);
            const k = document.createElement("div");
            k.className = "chat-item-body";
            const f = document.createElement("div");
            f.className = "chat-row chat-item-title";
            const h = document.createElement("button");
            h.type = "button", h.className = "chat-name", h.textContent = (stPinned(b)?"↑  ":"")+b.name;
            const w = document.createElement("button");
            w.type = "button", w.className = "icon-btn chat-menu-btn", w.setAttribute("aria-label", u() === "en" ? `Open chat menu for ${b.name}` : `打開 ${b.name} 的群聊菜單`), w.textContent = "⋯", w.addEventListener("click", (G)=>{
                G.stopPropagation(), deps.state.chatMenuChatId = deps.state.chatMenuChatId === b.id ? void 0 : b.id, t();
            }), f.append(h);
            const T = document.createElement("div");
            T.className = "summary-line", T.textContent = stUI.hits.get(b.id) || (b.directKey && !b.messageIds.length ? stLabel("一對一聊天","Direct message") : deps.getChatRecentSummary(b)), k.append(f, T);
            const R = document.createElement("div");
            R.className = "chat-item-side";
            const N = document.createElement("span");
            N.className = "chat-time", N.textContent = formatChatListTime(b.updatedAt), R.append(N, w), d.append(S, k, R), deps.state.chatMenuChatId === b.id && d.append(r(b)), deps.chatListEl.append(d);
        }
        if(stUI.contacts) stContacts(E,deps);
    }
    function n(E) {
        if (E === deps.state.selectedChatId) {
            deps.state.chatMenuChatId = void 0, t(), deps.renderRolePanel();
            return;
        }
        deps.state.selectedChatId = E, deps.state.selectedRoleId = void 0, deps.state.selectedReference = void 0, deps.state.peopleDrawerOpen = !1, deps.state.chatMenuChatId = void 0, deps.renderSelectedChat(), deps.state.pendingSwitchAnimationFrame !== void 0 && window.cancelAnimationFrame(deps.state.pendingSwitchAnimationFrame), deps.state.pendingSwitchAnimationFrame = window.requestAnimationFrame(()=>{
            deps.state.pendingSwitchAnimationFrame = void 0, deps.state.selectedChatId === E && deps.runCommand("GROUP_CHAT_SWITCH", {
                chatId: E
            }).catch((x)=>deps.showError(x.message));
        });
    }
    function r(E) {
        const x = document.createElement("div");
        x.className = "chat-action-menu", x.addEventListener("click", (k)=>k.stopPropagation());
        const C = document.createElement("button");
        C.type = "button", C.className = "btn btn-ghost", C.textContent = o("編輯名稱"), C.addEventListener("click", ()=>{
            var f;
            const k = (f = window.prompt(o("編輯名稱"), E.name)) == null ? void 0 : f.trim();
            if (deps.state.chatMenuChatId = void 0, !k) {
                t();
                return;
            }
            deps.runCommand("GROUP_CHAT_UPDATE", {
                chatId: E.id,
                patch: {
                    name: k
                }
            }).catch((h)=>deps.showError(h.message));
        });
        const p = document.createElement("button");
        p.type = "button", p.className = "btn btn-ghost", p.textContent = o("複製群聊"), p.addEventListener("click", ()=>{
            deps.state.chatMenuChatId = void 0, t(), deps.runCommand("GROUP_CHAT_DUPLICATE", {
                chatId: E.id
            }).catch((k)=>deps.showError(k.message));
        });
        const b = document.createElement("button");
        b.type = "button", b.className = "btn btn-ghost", b.textContent = o("匯出聊天文字"), b.addEventListener("click", ()=>{
            deps.state.chatMenuChatId = void 0, t(), a(E);
        });
        const d = document.createElement("button");
        d.type = "button", d.className = "btn btn-ghost", d.textContent = o("清空訊息"), d.addEventListener("click", ()=>{
            deps.state.chatMenuChatId = void 0, t(), window.confirm(`確定清空「${E.name}」的聊天訊息嗎？人員會保留，但所有 iframe 會重新建立。`) && i(E.id).catch((k)=>deps.showError(k.message));
        });
        const y = document.createElement("button");
        y.type = "button", y.className = "btn btn-ghost", y.textContent = o("關閉群聊"), y.addEventListener("click", ()=>{
            deps.state.chatMenuChatId = void 0, t(), s(E.id).catch((k)=>deps.showError(k.message));
        });
        const S = document.createElement("button");
        return S.type = "button", S.className = "btn btn-ghost btn-danger", S.textContent = o("刪除群聊"), S.addEventListener("click", ()=>{
            deps.state.chatMenuChatId = void 0, t(), window.confirm(`確定刪除「${E.name}」嗎？刪除後這個群聊的訊息和角色都會移除。`) && l(E.id).catch((k)=>deps.showError(k.message));
        }), x.append(otSettingsButton(E, ()=>{
            deps.state.chatMenuChatId = void 0;
            t();
        }), C, p, b, d, y, S), stMenu(x,E,t), x;
    }
    function u() {
        return normalizeLanguage(deps.getStore().settings.language);
    }
    function o(E) {
        return translateUi(E, u());
    }
    async function a(E) {
        try {
            const full = await loadStore();
            if (!full.chatsById[E.id]) throw Error("群聊已移除。");
            const x = new Date, C = _a(full, full.chatsById[E.id], x), p = new Blob([
                C
            ], {
                type: "text/markdown;charset=utf-8"
            }), b = URL.createObjectURL(p), d = document.createElement("a");
            d.href = b, d.download = Sa(E.name, x), d.click(), window.setTimeout(()=>URL.revokeObjectURL(b), 0);
        } catch (x) {
            deps.showError(x instanceof Error ? x.message : "匯出群聊記錄失敗");
        }
    }
    async function i(E) {
        await deps.runCommand("GROUP_CHAT_CLEAR_MESSAGES", {
            chatId: E
        }), deps.state.messageNodeCache.clear(), deps.iframeHost.removeChat(E);
        const x = deps.getStore(), C = x.chatsById[E];
        if (C && deps.state.selectedChatId === E) {
            const p = C.roleIds.map((b)=>x.rolesById[b]).filter((b)=>!!b && b.modelSource !== "external");
            deps.iframeHost.restoreChat({
                ...C,
                roleIds: p.map((b)=>b.id)
            }, p);
        }
    }
    async function s(E) {
        await deps.runCommand("GROUP_CHAT_CLOSE", {
            chatId: E
        }), deps.iframeHost.removeChat(E);
    }
    async function l(E) {
        const x = await deps.sendRuntimeMessage("GROUP_CHAT_DELETE", {
            chatId: E
        });
        if (x.ok === !1) {
            if (x.error === "Unknown OpenTeam message") {
                deps.log.warn("chat-delete:fallback-local-store", {
                    chatId: E,
                    error: x.error
                }), await g(E);
                return;
            }
            throw new Error(x.error || "刪除群聊失敗");
        }
        deps.iframeHost.removeChat(E), deps.applyStore(x.store ?? createDefaultStore());
    }
    async function g(E) {
        const state = await updateStoreQueued(store => {
            const chat = store.chatsById[E];
            if (!chat) throw new Error("找不到群聊：" + E);
            for (const id of chat.roleIds) delete store.rolesById[id];
            for (const id of chat.messageIds) delete store.messagesById[id];
            store.chatOrder = store.chatOrder.filter(id => id !== E);
            delete store.chatsById[E];
            if (store.currentChatId === E) store.currentChatId = store.chatOrder[0];
            delete store.viewState?.chatReadSeqById?.[E];
            delete store.viewState?.chatHasNewMessageById?.[E];
            return store;
        });
        deps.iframeHost.removeChat(E);
        deps.applyStore(state);
    }
    return {
        renderChatList: t,
        switchChat: n
    };
}

