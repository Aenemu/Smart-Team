// Track the first visible message, plus its neighbour if the first is removed.
function createMessageViewport(list) {
    const bottomMargin = 48;
    let currentChat, saved;
    const nearBottom = () => list.scrollHeight - list.clientHeight - list.scrollTop <= bottomMargin;

    function capture(follow) {
        const top = list.scrollTop;
        const anchors = [];
        if (!follow && top > 0) {
            const edge = list.getBoundingClientRect().top;
            const rows = list.children;
            let lo = 0, hi = rows.length;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (rows[mid].getBoundingClientRect().bottom <= edge) lo = mid + 1;
                else hi = mid;
            }
            for (let i = lo; i < rows.length && anchors.length < 2; i++) {
                const node = rows[i];
                const id = node.dataset.messageId;
                if (id) anchors.push({id, node, offset:node.getBoundingClientRect().top - edge});
            }
        }
        return {top, follow, anchors};
    }

    function restore(position) {
        const {top, follow, anchors} = position;
        if (follow) {
            if (list.scrollHeight - list.clientHeight > list.scrollTop) list.scrollTop = list.scrollHeight;
        } else {
            const anchor = anchors.find(item => item.node.parentNode === list);
            const target = anchor ? list.scrollTop + anchor.node.getBoundingClientRect().top -
                list.getBoundingClientRect().top - anchor.offset : top;
            if (Math.abs(target - list.scrollTop) >= 0.5) list.scrollTop = target;
        }
        saved = capture(follow);
    }

    function onLayoutChange() {
        if (!saved || !list.clientHeight) return;
        // A user scroll may precede its asynchronous scroll event.
        if (Math.abs(saved.top - list.scrollTop) > 1 && !nearBottom()) {
            saved = capture(false);
            return;
        }
        restore(saved);
    }
    list.addEventListener('scroll', () => {
        if (list.clientHeight) saved = capture(nearBottom());
    }, {passive:true});
    list.addEventListener('load', event => {
        if (event.target.tagName === 'IMG') onLayoutChange();
    }, true);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onLayoutChange).observe(list);

    function begin(chatId, preserve) {
        const follow = currentChat !== chatId || (!preserve && nearBottom());
        return {chatId, position:capture(follow), rows:[]};
    }

    function commit({chatId, position, rows}) {
        const wanted = new Set(rows);
        let cursor = list.firstElementChild;
        for (const row of rows) {
            // Removing a gap is cheaper than moving every surviving sibling past it.
            while (cursor && !wanted.has(cursor) && row.parentNode === list) {
                const next = cursor.nextElementSibling;
                list.removeChild(cursor);
                cursor = next;
            }
            if (cursor !== row) {
                if (cursor && !wanted.has(cursor) && row.parentNode !== list) list.replaceChild(row, cursor);
                else list.insertBefore(row, cursor);
            }
            for (const anchor of position.anchors) {
                if (row.dataset.messageId === anchor.id) anchor.node = row;
            }
            cursor = row.nextElementSibling;
        }
        while (cursor) {
            const next = cursor.nextElementSibling;
            list.removeChild(cursor);
            cursor = next;
        }
        currentChat = chatId;
        restore(position);
    }
    return {begin, commit};
}

// Retain no detached history. Every mounted message already has a DOM node.
function pruneMessageCache(cache, messages) {
    const live = new Set(messages.map(message => message.id));
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
}

function reuseTimeDivider(previous, item) {
    const node = previous.get(item.id) ?? document.createElement("div");
    node.className = "message-time-divider";
    if (node.textContent !== item.label) node.textContent = item.label;
    return node;
}
