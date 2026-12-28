async function Ch() {
    await gh(), await Jn.start(), window.addEventListener("pagehide", ()=>Jn.dispose(), {
        once: !0
    }), xh(), $o.registerThemeEvents(), $m(), yn.registerEvents(), Eh(), ph(), oh(), Sn(), await _n(true);
}
Ch().catch((e)=>ge(e instanceof Error ? e.message : String(e)));

