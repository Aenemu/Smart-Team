const S0 = [
    "gemini",
    "chatgpt",
    "claude",
    "deepseek",
    "grok"
];
function renameMember(deps, member, en, trigger) {
    const dialog = D("#rename-member"), form = D("#rename-form"), input = D("#rename-input");
    const error = D("#rename-error"), cancel = D("#rename-cancel"), save = D("#rename-save");
    if (dialog.open) return;
    const site = roleModelOption(member, deps.getStore()).label;
    const old = member.name;
    D("#rename-title").textContent = en ? 'Rename member' : '修改成員名稱';
    D("#rename-label").textContent = site + ' · ' + (en ? 'Name in this chat' : '本群顯示名稱');
    D("#rename-hint").textContent = en ? 'Use the new name for @mentions. Up to 50 characters, without spaces or @.' : '改名後請用新名稱 @ 這位成員。限 50 字，不能包含空格或 @。';
    cancel.textContent = en ? 'Cancel' : '取消';
    save.textContent = en ? 'Save' : '儲存';
    error.hidden = true;
    input.value = old;
    const lock = (busy)=>{
        save.disabled = cancel.disabled = input.disabled = busy;
    };
    lock(false);
    cancel.onclick = ()=>dialog.close();
    dialog.oncancel = (ev)=>{
        if (save.disabled) ev.preventDefault();
    };
    dialog.onkeydown = (ev)=>ev.stopPropagation();
    dialog.onclick = (ev)=>{
        ev.stopPropagation();
        if (ev.target === dialog && !save.disabled) dialog.close();
    };
    dialog.onclose = ()=>{
        form.onsubmit = null;
        const target = trigger.isConnected ? trigger : [
            ...deps.roleListEl.querySelectorAll('.role-rename')
        ].find((el)=>el.dataset.renameRole === member.id);
        target?.focus();
    };
    form.onsubmit = async (ev)=>{
        ev.preventDefault();
        if (save.disabled) return;
        const name = input.value.trim();
        if (name === old) {
            dialog.close();
            return;
        }
        error.hidden = true;
        try {
            const current = deps.getStore().rolesById[member.id];
            if (!current || current.name !== old || deps.getCurrentChat()?.id !== member.chatId) throw Error(en ? 'The member or chat changed. Reopen this dialog.' : '成員或群聊已變更，請重新開啟改名視窗。');
            if (!name || [
                ...name
            ].length > 50 || /[\s@]/u.test(name)) throw Error(en ? 'Enter 1–50 characters without spaces or @.' : '請輸入 1 至 50 個字，不能含有空白或 @。');
            if (/^(?:all|所有人|編排|编排|orchestration)(?:$|[：:，。！？,.!?;；])/i.test(name)) throw Error(en ? 'This name is reserved for commands.' : '這個名稱會觸發廣播或編排指令，請換個名稱。');
            if (deps.getCurrentRoles().some((r)=>r.id !== member.id && r.name.toLowerCase() === name.toLowerCase())) throw Error(en ? 'This name is taken in this chat.' : '本群已有同名成員，請換個名稱。');
            lock(true);
            await deps.runCommand('GROUP_ROLE_UPDATE', {
                roleId: member.id,
                patch: {
                    name
                }
            });
            dialog.close();
        } catch (err) {
            error.textContent = err?.message || String(err);
            error.hidden = false;
            lock(false);
            input.focus();
        }
    };
    dialog.showModal();
    input.select();
}
function k0(e) {
    function t() {
        const d = e.getCurrentRoles(), y = e.getStore(), S = e.state.selectedRoleId ? y.rolesById[e.state.selectedRoleId] : void 0;
        if (e.rolePanelEl.classList.toggle("open", e.state.peopleDrawerOpen), e.roleSummaryEl.textContent = p(`${d.length} 人員${S ? ` · 當前：${S.name}` : ""}`), o(), e.roleListEl.replaceChildren(), !e.getCurrentChat()) e.roleListEl.append(e.emptyCard(p("未選擇群聊"), p("選擇群聊後可添加、查看、恢復和喚醒人員。")));
        else if (d.length === 0) e.roleListEl.append(e.emptyCard(p("尚未加入智能體"), p("選擇下方的「加入智能體」。")));
        else for (const k of d)e.roleListEl.append(n(k));
    }
    function n(d) {
        const y = document.createElement("section");
        y.className = `role-card${d.id === e.state.selectedRoleId ? " active" : ""}`, y.addEventListener("click", ()=>{
            e.state.selectedRoleId = d.id, e.state.roleActionMenuRoleId = void 0, t();
        });
        const S = document.createElement("div");
        S.className = `role-avatar ${e.roleToneClass(d.name)}`, S.textContent = e.roleAvatarLabel(d.name), b(S, d);
        const k = document.createElement("div");
        k.className = "role-card-main";
        const f = document.createElement("div");
        f.className = "role-row";
        const h = editName(d);
        f.append(h, statusPill(d.status, p(B0(d.status))));
        const w = document.createElement("div");
        w.className = "role-description", w.textContent = d.description || p("");
        const T = document.createElement("div");
        T.className = "chat-row tiny role-meta", T.append(l(d), roleContextProgress(d, p)), k.append(f, w, T);
        const R = document.createElement("div");
        R.className = "role-card-actions";
        const N = r(d), G = a(d), U = i(d), O = s(d);
        if (R.append(...d.systemPrompt ? [
            N
        ] : [], G, U, O), y.append(S, k, R), d.status === "error") {
            const Y = document.createElement("div");
            Y.className = "reference-box", Y.textContent = p("人員異常。若目標站點未登入，請打開登入頁後點選恢復人員。"), k.append(Y);
        }
        return y;
    }
    function r(d) {
        const y = document.createElement("button");
        return y.type = "button", y.className = "role-prompt-detail", y.dataset.rolePromptDetail = d.id, y.setAttribute("aria-label", C() === "en" ? `View ${d.name}'s prompt` : `查看 ${d.name} 的提示詞`), y.title = p("查看提示詞"), y.append(promptDetailIcon()), y.addEventListener("click", (S)=>{
            S.stopPropagation(), u(d);
        }), y;
    }
    function u(d) {
        var N, G;
        (N = document.querySelector(".role-prompt-modal")) == null || N.remove();
        const y = document.createElement("div");
        y.className = "modal-backdrop role-prompt-modal", y.addEventListener("click", (U)=>{
            U.target === y && y.remove();
        });
        const S = document.createElement("section");
        S.className = "modal template-detail-modal", S.setAttribute("role", "dialog"), S.setAttribute("aria-modal", "true"), S.setAttribute("aria-labelledby", "role-prompt-detail-title"), S.addEventListener("click", (U)=>U.stopPropagation());
        const k = document.createElement("div");
        k.className = "modal-header";
        const f = document.createElement("div"), h = document.createElement("h2");
        h.id = "role-prompt-detail-title", h.textContent = d.name;
        const w = document.createElement("p");
        w.className = "tiny", w.textContent = d.description || p("未填寫人員描述"), f.append(h, w);
        const T = document.createElement("button");
        T.type = "button", T.className = "icon-btn modal-close role-prompt-close", T.setAttribute("aria-label", p("關閉提示詞詳情")), T.textContent = "×", T.addEventListener("click", ()=>y.remove()), k.append(f, T);
        const R = document.createElement("pre");
        R.className = "template-prompt-preview", R.textContent = ((G = d.systemPrompt) == null ? void 0 : G.trim()) || p("未填寫提示詞"), S.append(k, R), y.append(S), document.body.append(y), T.focus();
    }
    function o() {
        var S;
        const d = (S = e.roleSummaryEl.parentElement) == null ? void 0 : S.parentElement;
        if (!d) return;
        let y = d.querySelector(".role-panel-actions");
        if (!y) {
            y = document.createElement("div"), y.className = "role-panel-actions";
            const k = d.querySelector("#open-gemini-login");
            k ? (d.insertBefore(y, k), y.append(k)) : d.append(y);
        }
    }
    function a(d) {
        const y = document.createElement("button");
        return y.type = "button", y.className = "role-refresh", y.dataset.roleRefresh = d.id, y.setAttribute("aria-label", C() === "en" ? `Refresh ${d.name}'s member window` : `重新整理 ${d.name} 的成員視窗`), y.title = d.modelSource === "external" ? p("API 成員無需重新整理視窗") : p("重新整理成員視窗"), y.textContent = "↻", d.modelSource === "external" && (y.disabled = !0), y.addEventListener("click", (S)=>{
            S.stopPropagation(), d.modelSource !== "external" && (e.iframeHost.recoverRole(d), e.runCommand("GROUP_ROLE_RECOVER", {
                chatId: d.chatId,
                roleId: d.id
            }).catch((k)=>e.showError(k instanceof Error ? k.message : String(k))));
        }), y;
    }
    function i(d) {
        const y = document.createElement("button");
        return y.type = "button", y.className = "role-jump", y.setAttribute("aria-label", C() === "en" ? `Jump to ${d.name}'s source window` : `跳轉到 ${d.name} 的原始視窗`), y.title = p("跳轉到原始視窗"), y.textContent = "↗", y.addEventListener("click", (S)=>{
            S.stopPropagation(), e.focusRoleFrame(d.chatId, d.id);
        }), y;
    }
    function s(d) {
        const y = document.createElement("button");
        return y.type = "button", y.className = "role-delete", y.dataset.roleDelete = d.id, y.setAttribute("aria-label", C() === "en" ? `Delete ${d.name}` : `刪除 ${d.name}`), y.title = p("刪除成員"), y.append(trashIcon()), y.addEventListener("click", (S)=>{
            S.stopPropagation(), e.state.roleActionMenuRoleId = void 0, E(d).catch((k)=>e.showError(k instanceof Error ? k.message : String(k)));
        }), y;
    }
    function l(member) {
        const badge = document.createElement('span'), site = roleModelOption(member, e.getStore());
        badge.className = 'site-pill member-model ' + site.className;
        badge.textContent = site.label;
        return badge;
    }
    function editName(member) {
        const btn = document.createElement('button'), en = C() === 'en';
        btn.type = 'button';
        btn.className = 'role-name role-rename';
        btn.textContent = member.name;
        btn.dataset.renameRole = member.id;
        btn.title = (en ? 'Rename member' : '修改成員名稱') + ' · ' + member.name;
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.addEventListener('click', (ev)=>{
            ev.stopPropagation();
            renameMember(e, member, en, btn);
        });
        return btn;
    }
    async function E(d) {
        if (!window.confirm(`確定將「${d.name}」移出當前群聊嗎？歷史聊天記錄會保留。`)) {
            t();
            return;
        }
        await e.runCommand("GROUP_ROLE_DELETE", {
            roleId: d.id
        });
    }
    return {
        renderRolePanel: t
    };
    function C() {
        return normalizeLanguage(e.getStore().settings.language);
    }
    function p(d) {
        return translateUi(d, C());
    }
    function b(d, y) {
        d.classList.add("mention-shortcut"), d.title = `@${roleMentionLabel(y, roleMentionLabelOptionsFromSettings(e.getStore().settings))}`, d.addEventListener("click", (S)=>{
            S.stopPropagation(), e.insertMention(y);
        }), d.addEventListener("contextmenu", (S)=>{
            S.preventDefault(), S.stopPropagation(), e.insertMention(y);
        });
    }
}
function trashIcon() {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    e.setAttribute("viewBox", "0 0 24 24"), e.setAttribute("aria-hidden", "true"), e.setAttribute("focusable", "false");
    const t = document.createElementNS("http://www.w3.org/2000/svg", "path");
    return t.setAttribute("d", "M9 4h6l1 2h4v2H4V6h4l1-2Zm-2 6h10l-.7 9.1A2 2 0 0 1 14.3 21H9.7a2 2 0 0 1-2-1.9L7 10Zm3 2v6h1.6v-6H10Zm2.4 0v6H14v-6h-1.6Z"), e.append(t), e;
}
function promptDetailIcon() {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    e.setAttribute("viewBox", "0 0 24 24"), e.setAttribute("aria-hidden", "true"), e.setAttribute("focusable", "false"), e.setAttribute("fill", "none"), e.setAttribute("stroke", "currentColor"), e.setAttribute("stroke-width", "1.8"), e.setAttribute("stroke-linecap", "round"), e.setAttribute("stroke-linejoin", "round");
    const t = document.createElementNS("http://www.w3.org/2000/svg", "path");
    t.setAttribute("d", "M7 3.8h6.4L17 7.4V20H7V3.8Z");
    const n = document.createElementNS("http://www.w3.org/2000/svg", "path");
    n.setAttribute("d", "M13.2 4v3.6h3.6");
    const r = document.createElementNS("http://www.w3.org/2000/svg", "path");
    r.setAttribute("d", "M9.6 11h4.8");
    const u = document.createElementNS("http://www.w3.org/2000/svg", "path");
    u.setAttribute("d", "M9.6 14h4.8");
    const o = document.createElementNS("http://www.w3.org/2000/svg", "path");
    return o.setAttribute("d", "M9.6 17h2.8"), e.append(t, n, r, u, o), e;
}
function T0(e) {
    return e === "chatgpt" ? "ChatGPT" : e === "claude" ? "Claude" : e === "deepseek" ? "DeepSeek" : e === "grok" ? "Grok" : "Gemini";
}
function selectableModels(e) {
    return [
        ...S0.map((t)=>({
                key: ko(t),
                label: T0(t),
                className: `site-pill-${t}`
            })),
        ...L0(e).map((t)=>({
                key: Io(t.id),
                label: `API · ${t.name}`,
                className: "site-pill-external"
            }))
    ];
}
function roleModelOption(e, t) {
    const n = Yn(e, t);
    return selectableModels(t).find((r)=>r.key === n) ?? {
        key: n,
        label: "API · 未配置",
        className: "site-pill-external"
    };
}
function Yn(e, t) {
    return e.modelSource === "external" && e.externalModelId ? Io(e.externalModelId) : ko(e.chatSite ?? t.settings.defaultChatSite);
}
function L0(e) {
    return e.settings.externalModelOrder.map((t)=>e.settings.externalModelsById[t]).filter((t)=>!!t);
}
function ko(e) {
    return `site:${e}`;
}
function Io(e) {
    return `external:${e}`;
}
function statusPill(e, t) {
    const n = document.createElement("span");
    return n.className = `status-pill status-${e}`, n.textContent = t, n;
}
function roleContextProgress(e, t) {
    const n = document.createElement("span");
    return n.className = "role-meta-item", n.textContent = t(e.contextCursor > 0 ? `已讀 ${e.contextCursor} 條` : "尚未讀取訊息"), n;
}
function B0(e) {
    return ({
        pending: "待喚醒",
        loading: "載入中",
        ready: "在線",
        thinking: "回覆中",
        stopped: "已停止",
        error: "異常"
    })[e];
}

