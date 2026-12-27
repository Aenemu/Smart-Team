function Pe(e) {
    return e.length;
}
var Pt = 160, Bt = 40, Dt = .2;
async function le(siteAdapter, element, fallbackText, log) {
    let i = siteAdapter.readResponseImages?.(element) ?? [];
    if (!fallbackText.trim()) return {
        text: "",
        ...i.length > 0 ? {
            images: i
        } : {}
    };
    try {
        let o = siteAdapter.readResponseMarkdown?.(element).trim();
        if (o) return {
            text: o,
            contentFormat: "markdown",
            ...i.length > 0 ? {
                images: i
            } : {}
        };
    } catch (o) {
        log.warn("reply-markdown:failed", {
            error: o instanceof Error ? o.message : String(o)
        });
    }
    return {
        text: fallbackText,
        ...i.length > 0 ? {
            images: i
        } : {}
    };
}
async function Be(e, t, n) {
    let r = findResyncReplyCandidate(e, t, n);
    if (!r) throw new Error("當前頁面沒有可同步的回覆內容");
    return le(e, r.element, r.text, n);
}
function findResyncReplyCandidate(siteAdapter, currentContent, log) {
    let r = k(siteAdapter.getResponseContainers()).map((p)=>({
            element: p,
            text: siteAdapter.readResponseText(p).trim(),
            imageCount: siteAdapter.readResponseImages?.(p).length ?? 0
        })).filter((p)=>p.text || p.imageCount > 0);
    if (r.length === 0) return;
    let i = U(currentContent), o = i.length;
    if (!i) {
        let p = r[r.length - 1];
        return log.warn("reply-resync:candidate-selected", {
            strategy: "latest-no-current",
            candidateCount: r.length,
            candidateLengths: r.map((g)=>U(g.text).length),
            selectedLength: U(p.text).length
        }), p;
    }
    let s = [
        ...r
    ].reverse().find((p)=>{
        let g = U(p.text);
        return g.length > o && g.includes(i);
    });
    if (s) return log.warn("reply-resync:candidate-selected", {
        strategy: "longer-match",
        currentLength: o,
        candidateCount: r.length,
        candidateLengths: r.map((p)=>U(p.text).length),
        selectedLength: U(s.text).length
    }), s;
    let d = r[r.length - 1], h = U(d.text).length;
    if (h > o) return log.warn("reply-resync:candidate-selected", {
        strategy: "latest-longer",
        currentLength: o,
        candidateCount: r.length,
        candidateLengths: r.map((p)=>U(p.text).length),
        selectedLength: h
    }), d;
    let b = [
        ...r
    ].reverse().find((p)=>{
        let g = U(p.text);
        return g.includes(i) || i.includes(g);
    }), u = b ?? d;
    return log.warn("reply-resync:candidate-selected", {
        strategy: b ? "same-or-shorter-match" : "latest-fallback",
        currentLength: o,
        candidateCount: r.length,
        candidateLengths: r.map((p)=>U(p.text).length),
        selectedLength: U(u.text).length
    }), u;
}
function isSuspiciousCopiedReply(e, t) {
    let n = normalizeReplyForLengthCheck(e).length, r = normalizeReplyForLengthCheck(t).length;
    return r < Pt ? !1 : n < Bt ? !0 : n / r < Dt;
}
function normalizeReplyForLengthCheck(e) {
    return e.replace(/\s+/g, "");
}
function U(e) {
    return (e ?? "").replace(/\s+/g, "");
}

