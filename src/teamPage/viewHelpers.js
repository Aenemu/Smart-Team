function bn(title, body) {
    const n = document.createElement("div");
    n.className = "empty-state";
    const r = document.createElement("div");
    r.className = "empty-card";
    const u = document.createElement("h3");
    u.textContent = title;
    const o = document.createElement("p");
    return o.className = "muted", o.textContent = body, r.append(u, o), n.append(r), n;
}
function En(e) {
    const t = e || "Smart Team";
    let n = 0;
    for(let r = 0; r < t.length; r += 1)n = (n + t.charCodeAt(r) * (r + 1)) % 6;
    return `role-tone-${n}`;
}
function xn(e) {
    return getAvatarInitial(e);
}
function X0(e, t) {
    const n = e.messageIds[e.messageIds.length - 1], r = n ? t.messagesById[n] : void 0;
    return r ? `${To(r)}：${Q0(r.content, 72)}` : "暫無訊息。可恢復聊天、加入智能體或傳送第一個任務。";
}
function To(e) {
    return e.type === "user" ? e.senderName ?? "我" : e.type === "assistant" ? e.roleName || "AI 人員" : "系統";
}
function Q0(e, t) {
    return e.length > t ? `${e.slice(0, t)}…` : e;
}

