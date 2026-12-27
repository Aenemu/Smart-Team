function createLogger(scope, baseContext = {}, options = {}) {
    const o = ()=>options.debugEnabled ?? isDebugLoggingEnabled(), n = (s, c, i = {})=>{
        if (!o()) return;
        const a = {
            ...baseContext,
            ...i
        };
        console[s](`[Smart Team][${scope}] ${c}`, a);
    };
    return {
        debug: (s, c)=>n("debug", s, c),
        info: (s, c)=>n("info", s, c),
        warn: (s, c)=>n("warn", s, c),
        error: (s, c)=>n("error", s, c),
        child: (s)=>createLogger(scope, {
                ...baseContext,
                ...s
            }, options)
    };
}
function isDebugLoggingEnabled() {
    var e, t;
    try {
        const r = globalThis;
        if (r.OPENTEAM_DEBUG === !0 || ((e = r.localStorage) == null ? void 0 : e.getItem("openteam:debug")) === "true" || (t = r.location) != null && t.search.includes("openteam_debug=1")) return !0;
    } catch  {}
    return !1;
}

