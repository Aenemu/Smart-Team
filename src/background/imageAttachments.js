function createImageAttachmentService(deps) {
    const t = deps.maxImageBytes ?? rC;
    return {
        async captureReplyImages (r) {
            const n = deduplicateImages(r.images), o = [];
            for (const [s, i] of n.entries())o.push(await a(i, s));
            return o;
            async function a(s, i) {
                const c = deps.newId(), l = {
                    id: c,
                    type: "image",
                    ...normalizeImagePresentation(s)
                };
                try {
                    const u = requireSafeChatGptImageUrl(s.sourceUrl), p = await deps.fetchImage(u, {
                        method: "GET",
                        credentials: "include",
                        redirect: "follow",
                        cache: "no-store"
                    });
                    if (!p.ok) throw new Error(`圖片下載失敗（HTTP ${p.status}）`);
                    p.url && lC(p.url);
                    const d = normalizeImageMimeType(p.headers.get("content-type"));
                    if (!d) throw new Error("遠端內容不是圖片");
                    const v = readContentLength(p.headers.get("content-length"));
                    if (v !== void 0 && v > t) throw new Error("圖片超過 25 MB 上限");
                    const w = await p.blob();
                    if (w.size > t) throw new Error("圖片超過 25 MB 上限");
                    const b = w.type === d ? w : w.slice(0, w.size, d), R = `chatgpt-image-${i + 1}.${extensionForMimeType(d)}`, h = {
                        id: c,
                        chatId: r.chatId,
                        messageId: r.messageId,
                        blob: b,
                        mimeType: d,
                        size: b.size,
                        fileName: R,
                        createdAt: deps.now()
                    };
                    return await deps.repository.put(h), {
                        ...l,
                        status: "ready",
                        mimeType: d,
                        size: b.size,
                        fileName: R
                    };
                } catch (u) {
                    return {
                        ...l,
                        status: "error",
                        error: mC(u)
                    };
                }
            }
        },
        deleteByIds (r) {
            return deps.repository.deleteByIds(r);
        }
    };
}
function deduplicateImages(images) {
    const t = new Map;
    for (const r of images){
        const n = r.sourceUrl.trim();
        if (!n) continue;
        const o = t.get(n);
        t.set(n, {
            sourceUrl: n,
            alt: (o == null ? void 0 : o.alt) ?? r.alt,
            width: (o == null ? void 0 : o.width) ?? r.width,
            height: (o == null ? void 0 : o.height) ?? r.height
        });
    }
    return [
        ...t.values()
    ];
}
function requireSafeChatGptImageUrl(e) {
    const t = parseHttpsUrl(e);
    if (!t || !em.has(t.hostname)) throw new Error("不支持的圖片來源");
    return t.href;
}
function lC(e) {
    const t = parseHttpsUrl(e);
    if (!t || !isOpenAiImageHost(t.hostname)) throw new Error("圖片重定向到了不受信任的站點");
    return t.href;
}
function parseHttpsUrl(e) {
    try {
        const t = new URL(e);
        return t.protocol === "https:" ? t : void 0;
    } catch  {
        return;
    }
}
function isOpenAiImageHost(e) {
    return em.has(e) || e === "openai.com" || e === "oaiusercontent.com" || nC.some((t)=>e.endsWith(t));
}
function normalizeImageMimeType(e) {
    var r;
    const t = (r = e == null ? void 0 : e.split(";")[0]) == null ? void 0 : r.trim().toLowerCase();
    return t && oC.has(t) ? t : void 0;
}
function readContentLength(e) {
    if (!e) return;
    const t = Number(e);
    return Number.isFinite(t) && t >= 0 ? t : void 0;
}
function extensionForMimeType(e) {
    return e === "image/jpeg" ? "jpg" : e === "image/webp" ? "webp" : e === "image/gif" ? "gif" : e === "image/avif" ? "avif" : "png";
}
function normalizeImagePresentation(e) {
    var o;
    const t = (o = e.alt) == null ? void 0 : o.trim().slice(0, 500), r = normalizeDimension(e.width), n = normalizeDimension(e.height);
    return {
        ...t ? {
            alt: t
        } : {},
        ...r ? {
            width: r
        } : {},
        ...n ? {
            height: n
        } : {}
    };
}
function normalizeDimension(e) {
    return typeof e == "number" && Number.isInteger(e) && e > 0 && e <= 2e4 ? e : void 0;
}
function mC(e) {
    const t = e instanceof Error ? e.message : String(e);
    return t === "不支持的圖片來源" || t === "遠端內容不是圖片" ? t : t.includes("25 MB") ? "圖片超過 25 MB 上限" : t.includes("HTTP") || t.includes("重定向") ? t : "圖片獲取失敗";
}

