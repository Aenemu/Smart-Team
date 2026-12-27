const ne = createTeamPageState(), ed = createIndexedDbImageAttachmentRepository();
let ae = ne.store;
const domRefs = Ua(), xe = H0, ge = createErrorPresenter(domRefs.errorEl), Oo = createSuccessPresenter(domRefs.errorEl), $o = j0({
    root: document.documentElement,
    lightButton: domRefs.themeLightEl,
    darkButton: domRefs.themeDarkEl
});
$o.initializeTheme();
const je = createIframeHost({
    visibleHost: domRefs.iframeHostEl,
    onEvent (e) {
        xe.debug(`iframe-host:${e.type}`, e);
    }
}), Jn = z0({
    navigator,
    window,
    onPrimaryChange: handlePrimaryModeChange,
    log: xe
}), runtimeClient = O0({
    getHostTabId: ()=>ne.hostTabId,
    applyStore: xt,
    refreshStore: _n,
    log: xe
}), jt = runtimeClient.sendRuntimeMessage, ve = runtimeClient.runCommand, yn = createLanguageSettingsController({
    englishButton: domRefs.languageEnEl,
    chineseButton: domRefs.languageZhEl,
    getLanguage: ()=>ae.settings.language,
    runCommand: ve,
    showError: ge
});
yn.render();
async function generatePersona(e) {
    const t = await jt("ROLE_TEMPLATE_PERSONA_GENERATE", {
        description: e
    });
    if (t.ok === !1) throw new Error(t.error || "AI 生成人設失敗");
    if (!t.persona) throw new Error("AI 生成人設返回格式無效");
    return t.persona;
}
async function Bm(e) {
    const t = await jt("EXTERNAL_MODEL_TEST", {
        modelId: e
    });
    if (t.ok === !1) throw new Error(t.error || "外部智能體測試失敗");
}
let pr = ()=>{}, gr = (e)=>{};
const floatingWindow = createFloatingWindowControls({
    appShellEl: domRefs.appShellEl,
    closeWindowEl: domRefs.closeWindowEl,
    toggleWindowSizeEl: domRefs.toggleWindowSizeEl,
    toggleFullscreenEl: domRefs.toggleFullscreenEl,
    windowLauncherEl: domRefs.windowLauncherEl,
    windowResizeHandleEl: domRefs.windowResizeHandleEl
}), Om = floatingWindow.setWindowMinimized, $m = floatingWindow.registerFloatingWindowControls, rolePanel = k0({
    state: ne,
    getStore: ()=>ae,
    rolePanelEl: domRefs.rolePanelEl,
    roleSummaryEl: domRefs.roleSummaryEl,
    roleListEl: domRefs.roleListEl,
    iframeHost: je,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    emptyCard: bn,
    roleToneClass: En,
    roleAvatarLabel: xn,
    insertMention: (e)=>gr(e),
    refreshCurrentChat: ()=>recoveryController.refreshCurrentChat(),
    focusRoleFrame: (e, t)=>recoveryController.focusRoleFrame(e, t),
    runCommand: ve,
    showError: ge
}), br = rolePanel.renderRolePanel, chatHeader = createChatHeaderView({
    state: ne,
    chatTitleEl: domRefs.chatTitleEl,
    chatSubtitleEl: domRefs.chatSubtitleEl,
    chatStatusEl: domRefs.chatStatusEl,
    togglePeopleDrawerEl: domRefs.togglePeopleDrawerEl,
    openOrchestrationEl: domRefs.openOrchestrationEl,
    getLanguage: ()=>ae.settings.language,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    getCurrentMessages: yr,
    runCommand: ve
}), qm = chatHeader.renderChatHeader, chatList = createChatListView({
    state: ne,
    getStore: ()=>ae,
    applyStore: xt,
    storeSummaryEl: domRefs.storeSummaryEl,
    chatListEl: domRefs.chatListEl,
    iframeHost: je,
    getTemplates: Ko,
    getChatRecentSummary: (e)=>X0(e, ae),
    roleToneClass: En,
    roleAvatarLabel: xn,
    emptyCard: bn,
    renderSelectedChat: Yo,
    renderRolePanel: br,
    sendRuntimeMessage: jt,
    runCommand: ve,
    log: xe,
    showError: ge
}), jo = chatList.renderChatList, jm = chatList.switchChat, recoveryController = createRoleRecoveryController({
    state: ne,
    getStore: ()=>ae,
    getCurrentRoles: Ye,
    refreshStore: _n,
    switchChat: jm,
    renderComposerState: ()=>pr(),
    setWindowMinimized: Om,
    iframeHost: je,
    runCommand: ve,
    showError: ge,
    log: xe
}), Wm = recoveryController.notifyRoleReadyWaiters, Cn = recoveryController.reconnectRolesForSend, Km = recoveryController.focusRoleFrame, Vm = recoveryController.resyncMessageReply, Zm = recoveryController.retryRoleReply, Ym = recoveryController.stopRoleReply, composer = createComposerView({
    state: ne,
    composerFormEl: domRefs.composerFormEl,
    targetPreviewEl: domRefs.targetPreviewEl,
    busyPreviewEl: domRefs.busyPreviewEl,
    sendButtonEl: domRefs.sendButtonEl,
    messageInputEl: domRefs.messageInputEl,
    referenceDraftEl: domRefs.referenceDraftEl,
    mentionPanelEl: domRefs.mentionPanelEl,
    getStore: ()=>ae,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    roleToneClass: En,
    roleAvatarLabel: xn,
    reconnectRolesForSend: Cn,
    runCommand: ve,
    showError: ge
});
pr = composer.renderComposerState;
gr = composer.insertMention;
const Xm = composer.registerComposerEvents, Qm = composer.setReference;
const memberPicker = ll({
    getStore: ()=>ae,
    addPersonModalEl: domRefs.addPersonModalEl,
    closeAddPersonEl: domRefs.closeAddPersonEl,
    addRoleFormEl: domRefs.addRoleFormEl,
    getCurrentChat: Le,
    runCommand: ve,
    showError: ge
}), wn = qa({
    getStore: ()=>ae,
    settingsButtonEl: domRefs.settingsButtonEl,
    settingsMenuEl: domRefs.settingsMenuEl,
    openExternalModelsEl: domRefs.openExternalModelsEl,
    closeExternalModelsEl: domRefs.closeExternalModelsEl,
    externalModelsModalEl: domRefs.externalModelsModalEl,
    externalModelsListEl: domRefs.externalModelsListEl,
    externalModelFormEl: domRefs.externalModelFormEl,
    externalModelIdEl: domRefs.externalModelIdEl,
    externalModelNameEl: domRefs.externalModelNameEl,
    externalModelFormatEl: domRefs.externalModelFormatEl,
    externalModelBaseUrlEl: domRefs.externalModelBaseUrlEl,
    externalModelApiKeyEl: domRefs.externalModelApiKeyEl,
    externalModelModelNameEl: domRefs.externalModelModelNameEl,
    resetExternalModelFormEl: domRefs.resetExternalModelFormEl,
    runCommand: ve,
    testExternalModel: Bm,
    showError: ge
}), th = wn.renderExternalModels, nh = wn.openExternalModels, rh = wn.closeExternalModels, uh = wn.registerExternalModelsEvents, xr = createOrchestrationModalView({
    openOrchestrationEl: domRefs.openOrchestrationEl,
    orchestrationModalEl: domRefs.orchestrationModalEl,
    orchestrationAutoModalEl: domRefs.orchestrationAutoModalEl,
    closeOrchestrationEl: domRefs.closeOrchestrationEl,
    orchestrationTaskEl: domRefs.orchestrationTaskEl,
    autoOrchestrationEl: domRefs.autoOrchestrationEl,
    openOrchestrationTemplateEl: domRefs.openOrchestrationTemplateEl,
    orchestrationTemplateModalEl: domRefs.orchestrationTemplateModalEl,
    closeOrchestrationTemplateEl: domRefs.closeOrchestrationTemplateEl,
    orchestrationTemplateContentEl: domRefs.orchestrationTemplateContentEl,
    closeAutoOrchestrationEl: domRefs.closeAutoOrchestrationEl,
    orchestrationAutoContentEl: domRefs.orchestrationAutoContentEl,
    orchestrationPeopleListEl: domRefs.orchestrationPeopleListEl,
    arrangeOrchestrationEl: domRefs.arrangeOrchestrationEl,
    orchestrationCanvasEl: domRefs.orchestrationCanvasEl,
    orchestrationHintEl: domRefs.orchestrationHintEl,
    orchestrationStageSettingsEl: domRefs.orchestrationStageSettingsEl,
    orchestrationReviewSettingsEl: domRefs.orchestrationReviewSettingsEl,
    orchestrationMaxRoundsEl: domRefs.orchestrationMaxRoundsEl,
    saveOrchestrationEl: domRefs.saveOrchestrationEl,
    runOrchestrationEl: domRefs.runOrchestrationEl,
    getStore: ()=>ae,
    applyStore: xt,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    reconnectRolesForSend: Cn,
    sendRuntimeMessage: jt,
    runCommand: ve,
    openExternalModels: nh,
    showError: ge,
    showSuccess: Oo
}), oh = xr.registerOrchestrationEvents, ah = xr.render, ih = createOrchestrationStatusView({
    getStore: ()=>ae,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    reconnectRolesForSend: Cn,
    runCommand: ve,
    showError: ge
}), sh = memberPicker.renderTemplates, Wo = memberPicker.renderAddPersonDialog, ch = memberPicker.openAddPersonDialog, lh = memberPicker.closePeopleModals, dh = memberPicker.registerPeopleLibraryEvents, fh = createMessagesView({
    state: ne,
    getStore: ()=>ae,
    messagesEl: domRefs.messagesEl,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    getCurrentMessages: yr,
    emptyCard: bn,
    openAddPersonDialog: ch,
    roleToneClass: En,
    roleAvatarLabel: xn,
    messageTitle: To,
    focusRoleFrame: Km,
    insertMention: gr,
    setReference: Qm,
    resyncMessageReply: Vm,
    retryRoleReply: Zm,
    stopRoleReply: Ym,
    loadImageAttachment: (e)=>ed.get(e),
    runCommand: ve,
    render: Sn,
    showError: ge,
    showSuccess: Oo,
    renderOrchestrationStatus: ih.renderOrchestrationStatus,
    log: xe
}), mh = fh.renderMessages, hh = Y0({
    state: ne,
    settingsButtonEl: domRefs.settingsButtonEl,
    settingsMenuEl: domRefs.settingsMenuEl,
    quickCreateChatEl: domRefs.quickCreateChatEl,
    createChatFormEl: domRefs.createChatFormEl,
    newChatNameEl: domRefs.newChatNameEl,
    togglePeopleDrawerEl: domRefs.togglePeopleDrawerEl,
    rolePanelEl: domRefs.rolePanelEl,
    iframeHost: je,
    getLanguage: ()=>ae.settings.language,
    getCurrentChat: Le,
    getCurrentRoles: Ye,
    getSelectedLoginSite: ()=>{
        var e;
        return ((e = ae.rolesById[ne.selectedRoleId ?? ""]) == null ? void 0 : e.chatSite) ?? ae.settings.defaultChatSite;
    },
    render: Sn,
    renderChatList: jo,
    renderRolePanel: br,
    renderAddPersonDialog: Wo,
    closePeopleModals: lh,
    closeExternalModels: rh,
    registerComposerEvents: Xm,
    registerPeopleLibraryEvents: dh,
    registerExternalModelsEvents: uh,
    runCommand: ve,
    showError: ge,
    log: xe
}), ph = hh.registerUi;
async function gh() {
    const e = await extensionApi.tabs.getCurrent();
    ne.hostTabId = e == null ? void 0 : e.id, xe.info("host-tab:resolved", {
        hostTabId: ne.hostTabId,
        url: e == null ? void 0 : e.url
    }), je.setHostTabId(ne.hostTabId);
}
async function _n(e = !0) {
    try {
        const t = await jt("GROUP_STORE_GET");
        if (t.ok === !1) throw new Error(t.error || "讀取群聊數據失敗");
        t.controlStatus && (ne.controlStatus = t.controlStatus), xt(t.store ?? createDefaultStore());
    } catch (t) {
        xt(createDefaultStore()), e && ge(t instanceof Error ? t.message : String(t));
    }
}
function xt(e) {
    var n;
    ne.store = e, ae = ne.store, ne.selectedChatId = pickSelectedChatId(ne);
    const t = Ye();
    (!ne.selectedRoleId || !t.some((r)=>r.id === ne.selectedRoleId)) && (ne.selectedRoleId = (n = t[0]) == null ? void 0 : n.id), ne.selectedReference && ne.selectedReference.messageId && !yr().some((r)=>{
        var u;
        return r.id === ((u = ne.selectedReference) == null ? void 0 : u.messageId);
    }) && (ne.selectedReference = void 0), syncIframeHost(), Sn(), Wm();
}
function Le() {
    return ne.selectedChatId ? ae.chatsById[ne.selectedChatId] : void 0;
}
function Ye() {
    const e = Le();
    return e ? e.roleIds.map((t)=>ae.rolesById[t]).filter((t)=>!!t) : [];
}
function yr() {
    const e = Le();
    return e ? e.messageIds.map((t)=>ae.messagesById[t]).filter((t)=>!!t) : [];
}
function Ko() {
    return listRoleTemplates(ae);
}
function syncIframeHost() {
    if (!Jn.isPrimary()) {
        je.setEnabled(!1);
        return;
    }
    const e = Le();
    if (!e) return;
    je.setEnabled(!0);
    const t = Ye(), n = t.filter((r)=>r.modelSource !== "external");
    xe.debug("iframe-sync:activate-chat", {
        chatId: e.id,
        roleIds: n.map((r)=>r.id),
        roleStatuses: t.map((r)=>({
                id: r.id,
                name: r.name,
                status: r.status,
                conversationUrl: r.geminiConversationUrl
            }))
    }), je.activateChat({
        ...e,
        roleIds: n.map((r)=>r.id)
    }, n);
}
function handlePrimaryModeChange(e) {
    if (je.setEnabled(e), document.body.dataset.teamPagePrimary = String(e), e) {
        xe.info("team-page-primary:enabled", {
            hostTabId: ne.hostTabId
        }), syncIframeHost();
        return;
    }
    xe.warn("team-page-primary:passive", {
        hostTabId: ne.hostTabId
    }), ge("已檢測到另一個 Smart Team 頁面正在運行。當前頁面已暫停 AI iframe，避免兩個頁面同時載入導致卡死。");
}
function Sn() {
    otShowOrder();
    Yo(), sh(), renderAgentControlSettings(), domRefs.externalModelsModalEl.hidden || th(), domRefs.orchestrationModalEl.hidden || ah(), Wo(), yn.render();
}
function renderAgentControlSettings() {
    const e = ae.settings.agentControlEnabled;
    domRefs.agentControlToggleEl.setAttribute("aria-pressed", String(e)), domRefs.agentControlToggleEl.textContent = `本機智能體控制：${e ? "開啟" : "關閉"}`, domRefs.agentControlStatusEl.dataset.controlState = agentControlStatusState(ae, ne.controlStatus), domRefs.agentControlStatusEl.textContent = agentControlStatusText(ae, ne.controlStatus);
}
function Eh() {
    domRefs.agentControlToggleEl.addEventListener("click", ()=>{
        ve("GROUP_SETTINGS_UPDATE", {
            agentControlEnabled: !ae.settings.agentControlEnabled
        }).catch((e)=>ge(e instanceof Error ? e.message : String(e)));
    });
}
function Yo() {
    jo(), qm(), mh(), pr(), br();
}
function xh() {
    chrome.runtime.onMessage.addListener((e, t, n)=>{
        if (e?.type === "OPENTEAM_GROUP_PUSH") {
            if (t.id !== chrome.runtime.id || t.url?.startsWith("https:")) return false;
            e = e.payload;
            if (e?.excludeTabId != null && e.excludeTabId === ne.hostTabId) return false;
        }
        if (!e || typeof e.type != "string") return !1;
        if (e.type === "GROUP_ROLE_RECOVERY_REQUEST") return yh(e, n), !0;
        if (e.type === "GROUP_CONTROL_STATUS_UPDATED") return ne.controlStatus = e.controlStatus, renderAgentControlSettings(), yn.render(), !1;
        if (xr.handleRuntimeMessage(e)) return !1;
        if (e.type === "TEAM_FRAME_ROLE_READY" && je.markRoleReady(e.chatId, e.roleId), "store" in e && e.store ? xt(e.store) : (e.type.startsWith("GROUP_") || e.type.startsWith("TEAM_")) && _n(!1).catch((r)=>xe.warn("runtime-push:refresh-failed", {
                type: e.type,
                error: r instanceof Error ? r.message : String(r)
            })), e.type === "GROUP_DELIVERY_ERROR") {
            const r = e.error || e.message;
            r && ge(r);
        }
        return !1;
    });
}
function yh(e, t) {
    const n = ae.chatsById[e.chatId], r = ae.rolesById[e.roleId];
    if (!n || !r || r.chatId !== n.id) {
        xe.warn("orchestration-diagnostic:role-recovery:missing-role", {
            chatId: e.chatId,
            roleId: e.roleId,
            reason: e.reason,
            hasChat: !!n,
            hasRole: !!r,
            roleChatId: r == null ? void 0 : r.chatId
        }), t({
            ok: !1,
            error: "找不到要恢復的人員"
        });
        return;
    }
    xe.warn("orchestration-diagnostic:role-recovery:start", {
        chatId: n.id,
        roleId: r.id,
        roleName: r.name,
        chatSite: r.chatSite,
        reason: e.reason
    }), Cn(n, [
        r
    ]).then(()=>{
        xe.warn("orchestration-diagnostic:role-recovery:ready", {
            chatId: n.id,
            roleId: r.id,
            roleName: r.name,
            chatSite: r.chatSite
        }), t({
            ok: !0
        });
    }).catch((u)=>{
        const o = u instanceof Error ? u.message : String(u);
        xe.warn("orchestration-diagnostic:role-recovery:failed", {
            chatId: n.id,
            roleId: r.id,
            roleName: r.name,
            chatSite: r.chatSite,
            reason: e.reason,
            error: o
        }), t({
            ok: !1,
            error: o
        });
    });
}

