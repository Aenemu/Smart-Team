class vn extends Error {
    constructor(t, r, n){
        super(t), this.message = t, this.status = r, this.code = n, this.name = "ExternalModelError";
    }
    get friendlyMessage() {
        return this.status === 401 || this.status === 403 ? "API Key 無效或權限不足，請檢查配置" : this.status === 429 ? "請求過于頻繁，請稍後再試 (Rate Limit)" : this.status === 404 ? "智能體名稱不正確或端點路徑錯誤" : this.status && this.status >= 500 ? "模型伺服器出現內部錯誤，請稍後重試" : this.message.includes("timeout") || this.message.includes("Network") ? "網路連線超時，請檢查 BaseURL 和網路設定" : this.message;
    }
}
function normalizeBaseUrl(e, t) {
    let r = e.trim().replace(/\/+$/, "");
    return t === "openai" && (r.endsWith("/v1") || (r += "/v1")), r;
}
function createExternalModelClient(fetchImpl = fetch) {
    let t = {};
    const r = async (n, o)=>{
        const a = await fetchImpl(n, o);
        return t = {
            url: n instanceof Request ? n.url : String(n),
            status: a.status,
            statusText: a.statusText,
            headers: Object.fromEntries(a.headers.entries())
        }, a;
    };
    return {
        stream (n) {
            return streamExternalModel(n, r);
        },
        async complete (n) {
            const o = new AbortController, a = setTimeout(()=>o.abort(), 3e4);
            try {
                let s = "";
                const i = normalizeBaseUrl(n.model.baseUrl, n.model.format), c = streamExternalModel({
                    ...n,
                    abortSignal: o.signal
                }, r);
                for await (const l of c)s += l;
                if (!s.trim()) throw new vn(`外部智能體返回內容為空 (URL: ${i}, Model: ${n.model.modelName}, Response: ${JSON.stringify(t)})`);
                return {
                    content: s
                };
            } catch (s) {
                throw s.name === "AbortError" ? new vn("請求超時，模型響應時間過長", 408) : s instanceof vn ? s : new vn(s.message || "未知外部智能體錯誤");
            } finally{
                clearTimeout(a);
            }
        }
    };
}
async function* streamExternalModel(input, fetchImpl) {
    var o, a, s;
    let n = 0;
    for(;;)try {
        const i = normalizeBaseUrl(input.model.baseUrl, input.model.format), c = input.model.format === "anthropic" ? df({
            apiKey: input.model.apiKey,
            baseURL: i,
            fetch: fetchImpl
        }) : YT({
            name: `openteam-${input.model.id}`,
            apiKey: input.model.apiKey,
            baseURL: i,
            fetch: fetchImpl
        }), l = lx({
            model: c(input.model.modelName),
            prompt: input.prompt,
            abortSignal: input.abortSignal
        });
        for await (const u of l.textStream)u && (yield u);
        return;
    } catch (i) {
        n++;
        const c = i.status || ((o = i.response) == null ? void 0 : o.status);
        if (!(c === 429 || c >= 500 && c <= 599 || ((a = i.message) == null ? void 0 : a.includes("timeout")) || ((s = i.message) == null ? void 0 : s.includes("Network"))) || n >= 3) throw new vn(i.message || "外部智能體請求失敗", c, i.code);
        const u = Math.pow(2, n) * 500;
        await new Promise((p)=>setTimeout(p, u));
    }
}

