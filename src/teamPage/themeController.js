const Ao = "openteam.theme";
function j0(e) {
    const storage = e.storage ?? safeLocalStorage();
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    const buttons = {
        auto: document.getElementById('theme-auto'),
        light: e.lightButton,
        dark: e.darkButton
    };
    let mode = 'auto', registered = false;
    function render() {
        e.root.dataset.theme = mode === 'auto' ? media?.matches === false ? 'light' : 'dark' : mode;
        for (const [name, button] of Object.entries(buttons)){
            button.setAttribute('aria-pressed', String(mode === name));
        }
    }
    function setTheme(value) {
        mode = Xn(value) ?? 'auto';
        render();
        safeSetStoredTheme(storage, mode);
    }
    function initializeTheme() {
        mode = W0(storage) ?? 'auto';
        render();
    }
    function registerThemeEvents() {
        if (registered) return;
        registered = true;
        for (const [name, button] of Object.entries(buttons)){
            button.addEventListener('click', ()=>setTheme(name));
        }
        media?.addEventListener('change', ()=>{
            if (mode === 'auto') render();
        });
    }
    return {
        getTheme: ()=>e.root.dataset.theme,
        initializeTheme,
        registerThemeEvents,
        setTheme
    };
}
function Xn(value) {
    return [
        'auto',
        'dark',
        'light'
    ].includes(value) ? value : undefined;
}
function W0(e) {
    if (e) try {
        return Xn(e.getItem(Ao));
    } catch  {
        return;
    }
}
function safeSetStoredTheme(e, t) {
    if (e) try {
        e.setItem(Ao, t);
    } catch  {}
}
function safeLocalStorage() {
    try {
        return window.localStorage;
    } catch  {
        return;
    }
}

