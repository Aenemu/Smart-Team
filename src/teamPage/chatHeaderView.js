function createChatHeaderView(e) {
    function n() {
        const u = e.getCurrentChat(), o = e.getCurrentRoles(), a = e.getCurrentMessages();
        if (!u) {
            e.chatTitleEl.textContent = r("未選擇群聊"), e.chatSubtitleEl.textContent = r("建立或選擇一個群聊開始協作"), e.chatStatusEl.className = "status-pill", e.chatStatusEl.textContent = r("空"), e.togglePeopleDrawerEl.textContent = r("成員 0"), e.togglePeopleDrawerEl.disabled = !0, e.openOrchestrationEl.hidden = !0;
            return;
        }
        e.chatTitleEl.textContent = u.name, e.chatSubtitleEl.textContent = o.length ? r(`${o.length} 位成員 · ${e.state.store?.historyCounts?.[u.id] ?? a.length} 條訊息`) : r("暫無成員"), e.chatStatusEl.className = `status-pill status-${u.status}`, e.chatStatusEl.textContent = r(wa(u.status)), e.togglePeopleDrawerEl.disabled = !1, e.togglePeopleDrawerEl.textContent = r(`成員 ${o.length}`), e.togglePeopleDrawerEl.setAttribute("aria-label", r(e.state.peopleDrawerOpen ? "收起成員面板" : "打開成員面板")), e.togglePeopleDrawerEl.setAttribute("aria-expanded", String(e.state.peopleDrawerOpen)), e.openOrchestrationEl.hidden = !1;
    }
    function r(u) {
        return translateUi(u, normalizeLanguage(e.getLanguage()));
    }
    return {
        renderChatHeader: n
    };
}
function wa(e) {
    return ({
        draft: "草稿",
        initializing: "初始化中",
        ready: "進行中",
        running: "運行中",
        error: "異常"
    })[e];
}

