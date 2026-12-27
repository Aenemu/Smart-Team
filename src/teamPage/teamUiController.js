function Y0(e) {
    function u() {
        e.quickCreateChatEl.addEventListener("click", ()=>{
            k(e.createChatFormEl.hidden);
        }), e.settingsButtonEl.addEventListener("click", (U)=>{
            U.stopPropagation();
            const O = e.settingsMenuEl.hidden;
            if (O) k(!1);
            e.settingsMenuEl.hidden = !O, e.settingsButtonEl.setAttribute("aria-expanded", String(O)), e.log.debug("ui:settings-menu:open");
        }), e.registerPeopleLibraryEvents(), e.registerExternalModelsEvents(), e.togglePeopleDrawerEl.addEventListener("click", ()=>{
            e.state.peopleDrawerOpen = !e.state.peopleDrawerOpen, e.render();
        }), D("#close-people-drawer").addEventListener("click", ()=>{
            e.state.peopleDrawerOpen = !1, e.render();
        }), document.addEventListener("click", (U)=>{
            const O = U.target;
            !e.settingsMenuEl.hidden && !e.settingsMenuEl.contains(U.target) && U.target !== e.settingsButtonEl && (e.settingsMenuEl.hidden = !0, e.settingsButtonEl.setAttribute("aria-expanded", "false")), e.state.peopleDrawerOpen && O && !e.rolePanelEl.contains(O) && !e.togglePeopleDrawerEl.contains(O) && (e.state.peopleDrawerOpen = !1, e.render()), e.state.chatMenuChatId && !(O != null && O.closest(".chat-action-menu, .chat-menu-btn")) && (e.state.chatMenuChatId = void 0, e.renderChatList());
        }), document.addEventListener("keydown", (U)=>{
            U.key === "Escape" && (e.settingsMenuEl.hidden = !0, e.settingsButtonEl.setAttribute("aria-expanded", "false"), e.closePeopleModals(), e.closeExternalModels(), e.state.chatMenuChatId = void 0, e.state.roleActionMenuRoleId = void 0, e.renderChatList(), e.renderRolePanel());
        }), D("#cancel-create-chat").addEventListener("click", ()=>{
            k(!1);
        }), e.createChatFormEl.addEventListener("submit", (U)=>{
            U.preventDefault();
            const O = e.newChatNameEl.value.trim() || y("新群聊");
            e.newChatNameEl.value = "", k(!1), e.runCommand("GROUP_CHAT_CREATE", {
                name: O,
                mode: "collaborative",
                roles: []
            }).catch((te)=>e.showError(te instanceof Error ? te.message : String(te)));
        }), D("#restore-chat").addEventListener("click", ()=>{
            const U = e.getCurrentChat();
            if (!U) return;
            const O = e.getCurrentRoles().filter((H)=>H.modelSource !== "external");
            e.log.info("ui:restore-chat", {
                chatId: U.id,
                roleIds: O.map((H)=>H.id)
            });
            const Y = e.iframeHost.restoreChat({
                ...U,
                roleIds: O.map((H)=>H.id)
            }, O), te = new Set(Y.filter((H)=>H.status === "assigned").map((H)=>H.roleId)), F = O.filter((H)=>!te.has(H.id));
            Promise.all(F.map((H)=>e.runCommand("GROUP_ROLE_RECOVER", {
                    chatId: U.id,
                    roleId: H.id
                }))).catch((H)=>e.showError(H instanceof Error ? H.message : String(H)));
        }), e.registerComposerEvents(), D("#open-gemini-login").addEventListener("click", ()=>{
            extensionApi.tabs.create({
                url: getDefaultChatSiteUrl(e.getSelectedLoginSite())
            }).catch((U)=>e.showError(U instanceof Error ? U.message : String(U)));
        });
    }
    function d() {
        return normalizeLanguage(e.getLanguage());
    }
    function y(f) {
        return translateUi(f, d());
    }
    function k(f) {
        if (f) {
            e.settingsMenuEl.hidden = !0;
            e.settingsButtonEl.setAttribute("aria-expanded", "false");
        }
        e.createChatFormEl.hidden = !f, e.quickCreateChatEl.setAttribute("aria-expanded", String(f)), f && e.newChatNameEl.focus();
    }
    return {
        registerUi: u
    };
}

