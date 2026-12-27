function VR(input) {
    return normalizeLanguage(input.language) === "en" ? [
        "You are the Smart Team people-library persona generator.",
        localizedPrompts.en.jsonOnly,
        "",
        "Goal: based on a short user description, generate a reusable person suitable for an AI group chat.",
        "",
        "Hard requirements:",
        `1. name is a short person name, at most ${maxRoleNameLength} characters.`,
        "2. description is a one-sentence responsibility summary.",
        "3. systemPrompt is a persona prompt that can be sent directly to a model. It must clearly describe identity, working style, output habits, and boundaries.",
        `4. ${localizedPrompts.en.personaLanguageInstruction}`,
        "",
        "Return JSON schema:",
        JSON.stringify({
            name: "Growth Advisor",
            description: "Advises from acquisition, conversion, and review perspectives.",
            systemPrompt: "You are a growth advisor. First identify the goal and constraints, then give actionable recommendations."
        }, null, 2),
        "",
        "User description:",
        input.description.trim()
    ].join(`
`) : [
        "你是 Smart Team 的人員庫人設生成器。",
        localizedPrompts["zh-CN"].jsonOnly,
        "",
        "目標：根據使用者的一段描述，生成一個適合加入 AI 群聊的可復用人員。",
        "",
        "硬性要求：",
        `1. name 是簡短人員名稱，最多 ${maxRoleNameLength} 個字。`,
        "2. description 是一句話職責摘要。",
        "3. systemPrompt 是可直接發給模型的人設提示詞，要寫清楚身份、工作方式、輸出習慣和邊界。",
        `4. ${localizedPrompts["zh-CN"].personaLanguageInstruction}`,
        "",
        "返回 JSON schema：",
        JSON.stringify({
            name: "增長顧問",
            description: "負責從獲客、轉化和復盤角度給建議。",
            systemPrompt: "你是增長顧問。先判斷目標和約束，再給出可執行建議。"
        }, null, 2),
        "",
        "使用者描述：",
        input.description.trim()
    ].join(`
`);
}
function JR(text) {
    try {
        const t = JSON.parse(extractJsonObject(text));
        if (!YR(t)) throw new Error("not object");
        const r = truncateRoleName(ua(t.name)), n = ua(t.description), o = ua(t.systemPrompt);
        if (!r || !o) throw new Error("missing required fields");
        return {
            name: r,
            description: n,
            systemPrompt: o
        };
    } catch  {
        throw new Error("AI 生成人設返回格式無效");
    }
}
function truncateRoleName(e) {
    return Array.from(e.trim()).slice(0, maxRoleNameLength).join("");
}
function ua(e) {
    return typeof e == "string" ? e.trim() : "";
}
function extractJsonObject(e) {
    const t = e.trim(), r = t.indexOf("{"), n = t.lastIndexOf("}");
    if (r < 0 || n <= r) throw new Error("missing json object");
    return t.slice(r, n + 1);
}
function YR(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

