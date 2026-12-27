const An = new WeakMap, Mr = new WeakMap, Ja = [
    "aria-label",
    "title",
    "placeholder",
    "data-tooltip"
], Su = [
    "script",
    "style",
    "textarea",
    "input",
    '[contenteditable="true"]',
    ".ProseMirror",
    ".notes-editor",
    ".message-body",
    ".message-name-text",
    ".message-mention",
    ".message-time-divider",
    ".reference-box"
].join(", ");
function createLanguageSettingsController(deps) {
    let t = !1, n;
    function r() {
        const a = n ?? normalizeLanguage(deps.getLanguage());
        deps.englishButton.setAttribute("aria-pressed", String(a === "en")), deps.chineseButton.setAttribute("aria-pressed", String(a === "zh-CN")), applyTeamLanguage(a);
    }
    function u() {
        t || (t = !0, deps.englishButton.addEventListener("click", ()=>o("en")), deps.chineseButton.addEventListener("click", ()=>o("zh-CN")));
    }
    function o(a) {
        (n ?? normalizeLanguage(deps.getLanguage())) !== a && (n = a, r(), deps.runCommand("GROUP_SETTINGS_UPDATE", {
            language: a
        }).then(()=>{
            n === a && (n = void 0), r();
        }).catch((i)=>{
            n === a && (n = void 0), r(), deps.showError(i instanceof Error ? i.message : String(i));
        }));
    }
    return {
        registerEvents: u,
        render: r
    };
}
function applyTeamLanguage(e, root = document) {
    const n = normalizeLanguage(e), r = root instanceof Document ? root : root.ownerDocument ?? document;
    r.documentElement.lang = n === "en" ? "en" : "zh-Hant", r.documentElement.dataset.language = n;
    const u = root instanceof Document ? root.body : root;
    u && (translateTextNodes(u, n, r), translateAttributes(u, n));
}
function translateTextNodes(root, language, doc) {
    const r = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode (o) {
            var i;
            if (!((i = o.textContent) != null && i.trim())) return NodeFilter.FILTER_REJECT;
            const a = o.parentElement;
            return !a || a.closest(Su) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
    }), u = [];
    for(; r.nextNode();)u.push(r.currentNode);
    for (const o of u){
        const a = An.get(o) ?? o.textContent ?? "";
        An.has(o) || An.set(o, a), o.textContent = translateTextNode(a, language);
    }
}
function translateAttributes(root, language) {
    const n = root instanceof Element ? [
        root,
        ...root.querySelectorAll("*")
    ] : [
        ...root.querySelectorAll("*")
    ];
    for (const r of n)if (!(r.closest(Su) && !r.matches("input, textarea"))) for (const u of Ja){
        const o = r.getAttribute(u);
        if (!o) continue;
        const a = localizedAttributes(r), i = a.get(u) ?? o;
        a.set(u, i), r.setAttribute(u, translateUi(i, language));
    }
}
function localizedAttributes(e) {
    const t = Mr.get(e);
    if (t) return t;
    const n = new Map;
    return Mr.set(e, n), n;
}
function translateTextNode(source, language) {
    var o, a;
    if (language === "zh-CN") return source;
    const n = ((o = source.match(/^\s*/)) == null ? void 0 : o[0]) ?? "", r = ((a = source.match(/\s*$/)) == null ? void 0 : a[0]) ?? "", u = source.trim();
    return u ? `${n}${translateUi(u, language)}${r}` : source;
}

