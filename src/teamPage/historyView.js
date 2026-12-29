// Hold just one historical page, separate from the live tail and the composer.
function createHistoryView(deps) {
    let page, activeId, token = 0;
    const list = deps.messagesEl;
    let lastTop = list.scrollTop, timer, hint, visible = false;
    function showHint(show) {
        visible = show;
        if (hint) hint.className = "history-nav history-hint" + (show ? " is-visible" : "");
    }
    function reveal() {
        if (!hint || page) return;
        showHint(true);
        clearTimeout(timer);
        timer = setTimeout(()=>showHint(false), 1600);
    }
    list.addEventListener("scroll", ()=>{
        const top = Math.max(0,list.scrollTop);
        // Two visible pages above the latest messages, or the top of a shorter list.
        const trigger = Math.max(0, list.scrollHeight - 3 * list.clientHeight);
        if (top < lastTop && top <= trigger) reveal();
        else if (top > lastTop) showHint(false);
        lastTop = top;
    }, {passive:true});
    list.addEventListener("wheel", event=>{
        if (event.deltaY < 0 && list.scrollTop <= 0) reveal();
    }, {passive:true});
    function reset() { page = undefined; token++; hint = undefined; visible = false; lastTop = list.scrollTop; }
    function select(chat,latest) {
        if (chat?.id !== activeId || !latest.length) {
            reset();
            activeId = chat?.id;
        }
        return page?.messages ?? latest;
    }
    function navigate(direction) {
        const id = activeId;
        const request = ++token;
        const messages = page?.messages ?? deps.getCurrentMessages();
        const anchor = direction === "older" ? messages[0] : messages.at(-1);
        if (!anchor) return;
        (async ()=>{
            const next = direction === "latest" ? null : await readHistoryPage(id,anchor.id,direction);
            if (token !== request || id !== deps.getCurrentChat()?.id) return;
            page = next?.messages.length && next.end < next.total ? next : undefined;
            deps.render();
            const list = deps.messagesEl;
            list.scrollTop = page && direction === "newer" ? 0 : list.scrollHeight;
        })().catch(error=>{
            if (token === request) deps.showError(error.message);
        });
    }
    function controls(plan,chat,latest) {
        const count = deps.getStore().historyCounts?.[chat.id] ?? latest.length;
        hint = undefined;
        if (!page && count <= latest.length) return;
        const english = deps.getStore().settings.language === "en";
        const bar = document.createElement("nav");
        bar.className = "history-nav";
        const button = (dir,label)=>{
            const el = document.createElement("button");
            el.type = "button";
            el.textContent = label;
            el.onclick = ()=>navigate(dir);
            bar.append(el);
        };
        if (!page || page.start>0) button("older",english?"Earlier messages":"更早的訊息");
        if (page) {
            const label = document.createElement("span");
            label.textContent = (page.start+1)+"–"+page.end+" / "+count;
            bar.append(label);
            button("newer",english?"Newer messages":"較新的訊息");
            button("latest",english?"Latest":"回到最新");
        }
        if (!page) { hint = bar; showHint(visible); }
        plan.rows.push(bar);
    }
    return {select,controls,find:id=>page?.messages.find(m=>m.id===id),reset};
}
