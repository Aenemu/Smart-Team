function Ik(input) {
    var n, o;
    const t = normalizeLanguage(input.language), r = (o = (n = input.previousReviewResult) == null ? void 0 : n.nextRoundInstruction) == null ? void 0 : o.trim();
    return gs([
        `${t === "en" ? "Current task:" : "當前任務："}
${input.userTask}`,
        input.currentStage.description ? `${t === "en" ? "Current node task:" : "當前節點任務："}
${input.currentStage.description}` : void 0,
        r ? `${t === "en" ? "Previous review failed with this requirement:" : "上次審核未通過要求："}
${r}` : void 0
    ]);
}
function bk(input) {
    var r, n, o;
    const t = normalizeLanguage(input.language);
    return gs([
        `${t === "en" ? "Current task:" : "當前任務："}
${input.userTask}`,
        input.currentStage.description ? `${t === "en" ? "Current review node task:" : "當前審核節點任務："}
${input.currentStage.description}` : void 0,
        `${t === "en" ? "Review criteria:" : "審核標準："}
${((r = input.reviewCriteria) == null ? void 0 : r.trim()) || ((o = (n = input.currentStage.review) == null ? void 0 : n.instructions) == null ? void 0 : o.trim()) || (t === "en" ? "Decide whether the current result satisfies the task requirements." : "判斷當前結果是否滿足任務要求。")}`,
        If(t)
    ]);
}
function If(e) {
    const t = normalizeLanguage(e);
    return gs([
        localizedPrompts[t].jsonOnly,
        `${t === "en" ? "The JSON format must match:" : "JSON 格式必須匹配："}
${reviewSchema(t)}`,
        t === "en" ? "decision must be pass or fail. Use fail when the review does not pass, and write exactly what to improve in nextRoundInstruction." : "decision 只能是 pass 或 fail。不通過時使用 fail，並在 nextRoundInstruction 寫清楚下一次重試要改什麼。"
    ]);
}
function reviewSchema(language) {
    return JSON.stringify(language === "en" ? {
        decision: "pass | fail",
        reason: "Review explanation",
        failedCriteria: [
            "Criteria that were not met"
        ],
        nextRoundInstruction: "Required when decision is fail; otherwise an empty string"
    } : {
        decision: "pass | fail",
        reason: "審核說明",
        failedCriteria: [
            "未滿足的標準"
        ],
        nextRoundInstruction: "decision 為 fail 時必填，否則為空字符串"
    }, null, 2);
}
function gs(e) {
    return e.filter((t)=>!!(t != null && t.trim())).join(`

`);
}

