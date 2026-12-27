function qa(e) {
    function t() {
        e.openExternalModelsEl.addEventListener("click", l), e.closeExternalModelsEl.addEventListener("click", g), e.resetExternalModelFormEl.addEventListener("click", s), e.externalModelFormEl.addEventListener("submit", (b)=>{
            b.preventDefault(), u().catch((d)=>e.showError(d instanceof Error ? d.message : String(d)));
        });
    }
    function n() {
        e.externalModelsListEl.replaceChildren();
        const b = E();
        if (b.length === 0) {
            const d = document.createElement("div");
            d.className = "empty-card", d.textContent = p("暫無外部智能體"), e.externalModelsListEl.append(d);
            return;
        }
        for (const d of b)e.externalModelsListEl.append(r(d));
    }
    function r(b) {
        const d = document.createElement("section");
        d.className = "template-card";
        const y = document.createElement("div");
        y.className = "template-card-body";
        const S = document.createElement("div");
        S.className = "role-name", S.textContent = b.name;
        const k = document.createElement("div");
        k.className = "template-description", k.textContent = `${b.format === "anthropic" ? "Anthropic" : "OpenAI"} · ${b.modelName}`;
        const f = document.createElement("div");
        f.className = "template-description", f.textContent = b.baseUrl, y.append(S, k, f);
        const h = document.createElement("div");
        h.className = "template-card-actions";
        const w = document.createElement("button");
        w.type = "button", w.className = "btn btn-ghost", w.textContent = p("編輯"), w.addEventListener("click", ()=>i(b));
        const T = document.createElement("button");
        T.type = "button", T.className = "btn btn-ghost", T.textContent = p("測試"), T.addEventListener("click", ()=>a(b, T));
        const R = document.createElement("button");
        return R.type = "button", R.className = "btn btn-danger", R.textContent = p("刪除"), R.addEventListener("click", ()=>o(b)), h.append(T, w, R), d.append(y, h), d;
    }
    async function u() {
        const b = e.externalModelIdEl.value.trim(), d = {
            name: e.externalModelNameEl.value.trim(),
            format: x(),
            baseUrl: e.externalModelBaseUrlEl.value.trim(),
            apiKey: e.externalModelApiKeyEl.value.trim(),
            modelName: e.externalModelModelNameEl.value.trim()
        };
        await e.runCommand(b ? "EXTERNAL_MODEL_UPDATE" : "EXTERNAL_MODEL_CREATE", b ? {
            modelId: b,
            ...d
        } : d), s(), n();
    }
    function o(b) {
        const d = C() === "en" ? `Delete external agent "${b.name}"?` : `確定刪除外部智能體「${b.name}」嗎？`;
        window.confirm(d) && e.runCommand("EXTERNAL_MODEL_DELETE", {
            modelId: b.id
        }).then(()=>{
            s(), n();
        }).catch((y)=>e.showError(y instanceof Error ? y.message : String(y)));
    }
    async function a(b, d) {
        const y = d.textContent ?? p("測試");
        d.disabled = !0, d.textContent = p("測試中");
        try {
            await e.testExternalModel(b.id), d.textContent = p("測試通過");
        } catch (S) {
            d.textContent = y;
            const k = (S == null ? void 0 : S.friendlyMessage) ?? (S instanceof Error ? S.message : String(S));
            e.showError(k);
        } finally{
            window.setTimeout(()=>{
                d.disabled = !1, d.textContent = y;
            }, 1200);
        }
    }
    function i(b) {
        e.externalModelIdEl.value = b.id, e.externalModelNameEl.value = b.name, e.externalModelFormatEl.value = b.format, e.externalModelBaseUrlEl.value = b.baseUrl, e.externalModelApiKeyEl.value = b.apiKey, e.externalModelModelNameEl.value = b.modelName;
    }
    function s() {
        e.externalModelIdEl.value = "", e.externalModelNameEl.value = "", e.externalModelFormatEl.value = "openai", e.externalModelBaseUrlEl.value = "", e.externalModelApiKeyEl.value = "", e.externalModelModelNameEl.value = "";
    }
    function l() {
        e.settingsMenuEl.hidden = !0, e.settingsButtonEl.setAttribute("aria-expanded", "false"), e.externalModelsModalEl.hidden = !1, s(), n(), e.externalModelNameEl.focus();
    }
    function g() {
        e.externalModelsModalEl.hidden = !0;
    }
    function E() {
        const b = e.getStore();
        return b.settings.externalModelOrder.map((d)=>b.settings.externalModelsById[d]).filter((d)=>!!d);
    }
    function x() {
        return e.externalModelFormatEl.value === "anthropic" ? "anthropic" : "openai";
    }
    function C() {
        return normalizeLanguage(e.getStore().settings.language);
    }
    function p(b) {
        return translateUi(b, C());
    }
    return {
        openExternalModels: l,
        closeExternalModels: g,
        registerExternalModelsEvents: t,
        renderExternalModels: n
    };
}

