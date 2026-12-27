function createFloatingWindowControls(deps) {
    function o() {
        const C = deps.appShellEl.getBoundingClientRect();
        return deps.appShellEl.style.left = `${C.left}px`, deps.appShellEl.style.top = `${C.top}px`, deps.appShellEl.style.transform = "none", C;
    }
    function a(C, p) {
        const b = deps.appShellEl.getBoundingClientRect(), d = Math.max(8, window.innerWidth - Math.min(b.width, window.innerWidth - 8 * 2) - 8), y = Math.max(8, window.innerHeight - Math.min(b.height, window.innerHeight - 8 * 2) - 8);
        deps.appShellEl.style.left = `${Math.min(Math.max(8, C), d)}px`, deps.appShellEl.style.top = `${Math.min(Math.max(8, p), y)}px`, deps.appShellEl.style.transform = "none";
    }
    function i(C, p) {
        const b = Math.max(760, window.innerWidth - 16), d = Math.max(520, window.innerHeight - 8 * 2);
        deps.appShellEl.style.width = `${Math.min(Math.max(760, C), b)}px`, deps.appShellEl.style.height = `${Math.min(Math.max(520, p), d)}px`, window.requestAnimationFrame(s);
    }
    function s() {
        if (deps.appShellEl.classList.contains("fullscreen") || deps.appShellEl.style.transform !== "none") return;
        const C = deps.appShellEl.getBoundingClientRect();
        a(C.left, C.top);
    }
    function l(C) {
        C && g(!1), !C && deps.appShellEl.style.transform !== "none" && o(), deps.appShellEl.classList.toggle("minimized", C), deps.windowLauncherEl.hidden = !C, deps.toggleWindowSizeEl.textContent = C ? "□" : "−", deps.toggleWindowSizeEl.setAttribute("aria-expanded", String(!C)), C || window.requestAnimationFrame(s);
    }
    function g(C) {
        C && (deps.appShellEl.style.left = "", deps.appShellEl.style.top = "", deps.appShellEl.style.transform = "", deps.appShellEl.classList.remove("minimized"), deps.windowLauncherEl.hidden = !0, deps.toggleWindowSizeEl.textContent = "−", deps.toggleWindowSizeEl.setAttribute("aria-expanded", "true")), deps.appShellEl.classList.toggle("fullscreen", C), deps.toggleFullscreenEl.textContent = C ? "⤡" : "⛶", deps.toggleFullscreenEl.setAttribute("aria-pressed", String(C)), deps.toggleFullscreenEl.setAttribute("aria-label", C ? "退出全螢幕" : "全螢幕視窗"), deps.toggleFullscreenEl.title = C ? "退出全螢幕" : "全螢幕視窗";
    }
    function E() {
        var T, R, N, G, U;
        let C = 0, p = 0, b, d = 0, y = 0, S = 0, k = 0, f;
        deps.appShellEl.addEventListener("pointerdown", (O)=>{
            if (O.button !== 0 || deps.appShellEl.classList.contains("fullscreen") || !x(O)) return;
            const Y = o();
            C = O.clientX - Y.left, p = O.clientY - Y.top, b = O.pointerId, deps.appShellEl.classList.add("dragging"), deps.appShellEl.setPointerCapture(O.pointerId), O.preventDefault();
        }), deps.appShellEl.addEventListener("pointermove", (O)=>{
            b === O.pointerId && a(O.clientX - C, O.clientY - p);
        });
        function h(O) {
            b === O.pointerId && (b = void 0, deps.appShellEl.classList.remove("dragging"), deps.appShellEl.hasPointerCapture(O.pointerId) && deps.appShellEl.releasePointerCapture(O.pointerId));
        }
        deps.appShellEl.addEventListener("pointerup", h), deps.appShellEl.addEventListener("pointercancel", h), (T = deps.windowResizeHandleEl) == null || T.addEventListener("pointerdown", (O)=>{
            var te;
            if (O.button !== 0 || deps.appShellEl.classList.contains("fullscreen") || deps.appShellEl.classList.contains("minimized")) return;
            const Y = o();
            d = O.clientX, y = O.clientY, S = Y.width, k = Y.height, f = O.pointerId, deps.appShellEl.classList.add("resizing"), (te = deps.windowResizeHandleEl) == null || te.setPointerCapture(O.pointerId), O.preventDefault(), O.stopPropagation();
        }), (R = deps.windowResizeHandleEl) == null || R.addEventListener("pointermove", (O)=>{
            f === O.pointerId && i(S + O.clientX - d, k + O.clientY - y);
        });
        function w(O) {
            var Y;
            f === O.pointerId && (f = void 0, deps.appShellEl.classList.remove("resizing"), (Y = deps.windowResizeHandleEl) != null && Y.hasPointerCapture(O.pointerId) && deps.windowResizeHandleEl.releasePointerCapture(O.pointerId));
        }
        (N = deps.windowResizeHandleEl) == null || N.addEventListener("pointerup", w), (G = deps.windowResizeHandleEl) == null || G.addEventListener("pointercancel", w), (U = deps.closeWindowEl) == null || U.addEventListener("click", ()=>l(!0)), deps.toggleWindowSizeEl.addEventListener("click", ()=>l(!deps.appShellEl.classList.contains("minimized"))), deps.toggleFullscreenEl.addEventListener("click", ()=>g(!deps.appShellEl.classList.contains("fullscreen"))), g(deps.appShellEl.classList.contains("fullscreen")), deps.windowLauncherEl.addEventListener("click", ()=>l(!1)), window.addEventListener("resize", s);
    }
    function x(C) {
        const p = C.target;
        if (p != null && p.closest('button, input, textarea, select, a, [role="button"], .settings-menu, .modal')) return !1;
        const b = deps.appShellEl.getBoundingClientRect();
        return C.clientY - b.top <= 52;
    }
    return {
        registerFloatingWindowControls: E,
        setWindowMinimized: l
    };
}

