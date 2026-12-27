function createExternalModelHandlers(deps) {
    return [
        {
            type: "EXTERNAL_MODEL_CREATE",
            handler: async (a)=>{
                const s = deps.now(), i = readExternalModelInput(a, deps.newId("external-model"), s, s), { store: c } = await mutateStore((l)=>{
                    l.settings.externalModelsById[i.id] = i, l.settings.externalModelOrder.includes(i.id) || l.settings.externalModelOrder.push(i.id);
                });
                return await deps.broadcastStoreUpdated(c), {
                    ok: !0,
                    model: i,
                    store: c
                };
            }
        },
        {
            type: "EXTERNAL_MODEL_UPDATE",
            handler: async (a)=>{
                const s = gr(a.modelId, "缺少外部智能體 ID"), i = deps.now(), { store: c, result: l } = await mutateStore((u)=>{
                    const p = u.settings.externalModelsById[s];
                    if (!p) throw new Error(`找不到外部智能體：${s}`);
                    const d = readExternalModelInput(a, s, p.createdAt, i);
                    return u.settings.externalModelsById[s] = d, u.settings.externalModelOrder.includes(s) || u.settings.externalModelOrder.push(s), d;
                });
                return await deps.broadcastStoreUpdated(c), {
                    ok: !0,
                    model: l,
                    store: c
                };
            }
        },
        {
            type: "EXTERNAL_MODEL_DELETE",
            handler: async (a)=>{
                const s = gr(a.modelId, "缺少外部智能體 ID"), { store: i } = await mutateStore((c)=>{
                    if (Object.values(c.rolesById).some((l)=>l.modelSource === "external" && l.externalModelId === s)) throw new Error("外部智能體正在被人員使用，不能刪除");
                    delete c.settings.externalModelsById[s], c.settings.externalModelOrder = c.settings.externalModelOrder.filter((l)=>l !== s);
                });
                return await deps.broadcastStoreUpdated(i), {
                    ok: !0,
                    store: i
                };
            }
        },
        {
            type: "EXTERNAL_MODEL_TEST",
            handler: async (a)=>{
                if (!deps.externalModelClient) throw new Error("外部智能體測試客戶端不可用");
                const s = gr(a.modelId, "缺少外部智能體 ID"), c = (await loadStore()).settings.externalModelsById[s];
                if (!c) throw new Error(`找不到外部智能體：${s}`);
                return {
                    ok: !0,
                    content: (await deps.externalModelClient.complete({
                        model: c,
                        prompt: "你是 Smart Team 的外部智能體連通性測試。請只回覆 OK。"
                    })).content
                };
            }
        }
    ];
}
function readExternalModelInput(message, t, r, n) {
    return {
        id: t,
        name: gr(message.name, "外部智能體名稱不能為空"),
        format: ZR(message.format),
        baseUrl: gr(message.baseUrl, "API 位址不能為空").replace(/\/+$/, ""),
        apiKey: gr(message.apiKey, "API Key 不能為空"),
        modelName: gr(message.modelName, "智能體名稱不能為空"),
        createdAt: r,
        updatedAt: n
    };
}
function ZR(e) {
    if (e === "openai" || e === "anthropic") return e;
    throw new Error("外部智能體格式必須是 OpenAI 或 Anthropic");
}
function gr(e, t) {
    const r = typeof e == "string" ? e.trim() : "";
    if (!r) throw new Error(t);
    return r;
}

