function be(scope, baseContext = {}, options = {}) {
    let r = ()=>options.debugEnabled ?? isDebugLoggingEnabled(), i = (o, s, d = {})=>{
        if (!r()) return;
        let h = {
            ...baseContext,
            ...d
        };
        console[o](`[OpenTeam][${scope}] ${s}`, h);
    };
    return {
        debug: (o, s)=>i("debug", o, s),
        info: (o, s)=>i("info", o, s),
        warn: (o, s)=>i("warn", o, s),
        error: (o, s)=>i("error", o, s),
        child: (o)=>be(scope, {
                ...baseContext,
                ...o
            }, options)
    };
}
function isDebugLoggingEnabled() {
    try {
        let e = globalThis;
        if (e.OPENTEAM_DEBUG === !0 || e.localStorage?.getItem("openteam:debug") === "true" || e.location?.search.includes("openteam_debug=1")) return !0;
    } catch  {}
    return !1;
}

