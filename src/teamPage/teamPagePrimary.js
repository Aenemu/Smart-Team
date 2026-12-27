const $0 = "openteam:team-page:primary", G0 = 2e3;
function z0(deps) {
    var C;
    const t = (C = deps.navigator) == null ? void 0 : C.locks, n = deps.retryDelayMs ?? G0, r = deps.window ?? (typeof window > "u" ? void 0 : window);
    let u = !1, o = !1, a = !1, i, s;
    function l(p) {
        o && u === p || (o = !0, u = p, deps.onPrimaryChange(u));
    }
    function g() {
        s !== void 0 && (r == null || r.clearTimeout(s), s = void 0);
    }
    function E() {
        a || u || s !== void 0 || !(t != null && t.request) || !r || (s = r.setTimeout(()=>{
            s = void 0, x();
        }, n));
    }
    async function x() {
        return a ? u : t != null && t.request ? new Promise((p)=>{
            t.request($0, {
                ifAvailable: !0
            }, (b)=>{
                if (!b) {
                    l(!1), E(), p(!1);
                    return;
                }
                return g(), l(!0), p(!0), new Promise((d)=>{
                    i = d;
                });
            }).catch((b)=>{
                var d;
                (d = deps.log) == null || d.warn("team-page-primary:lock-failed", {
                    error: b instanceof Error ? b.message : String(b)
                }), l(!0), p(!0);
            });
        }) : (l(!0), !0);
    }
    return {
        start: x,
        isPrimary: ()=>u,
        dispose: ()=>{
            a = !0, g(), i == null || i(), i = void 0, l(!1);
        }
    };
}

