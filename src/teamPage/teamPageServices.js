const H0 = createLogger("team-page");
function createErrorPresenter(e) {
    return (t)=>{
        e.classList.remove("toast-success"), e.textContent = t, e.hidden = !1, window.setTimeout(()=>{
            e.hidden = !0;
        }, 5200);
    };
}
function createSuccessPresenter(e) {
    return (t)=>{
        e.classList.add("toast-success"), e.textContent = t, e.hidden = !1, window.setTimeout(()=>{
            e.hidden = !0, e.classList.remove("toast-success");
        }, 2200);
    };
}

