function _a(store, chat, exportedAt = new Date) {
    const r = chat.roleIds.map((a)=>store.rolesById[a]).filter((a)=>!!a), u = chat.messageIds.map((a)=>store.messagesById[a]).filter((a)=>!!a).sort((a, i)=>a.seq - i.seq || a.createdAt - i.createdAt), o = [
        `# ${chat.name}`,
        "",
        `- 匯出時間：${formatExportDateTime(exportedAt)}`,
        `- 當前成員：${r.map((a)=>a.name).join("、") || "無"}`,
        `- 訊息數量：${u.length}`,
        "",
        "## 聊天記錄",
        ""
    ];
    for (const a of u)o.push(`### ${messageSenderLabel(store, a)}`), o.push(""), o.push(`> ${formatExportDateTime(new Date(a.createdAt))}`), o.push(""), o.push(a.content || "(空訊息)"), o.push("");
    return o.join(`
`).trimEnd() + `
`;
}
function Sa(e, t = new Date) {
    return `openteam-${e.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "group-chat"}-${Aa(t)}.md`;
}
function messageSenderLabel(store, message) {
    var n;
    return message.type === "user" ? message.senderName ?? "我" : message.type === "system" ? "系統" : message.roleName ? message.roleName : message.roleId ? ((n = store.rolesById[message.roleId]) == null ? void 0 : n.name) ?? "AI 人員" : "AI 人員";
}
function formatExportDateTime(e) {
    const t = e.getFullYear(), n = He(e.getMonth() + 1), r = He(e.getDate()), u = He(e.getHours()), o = He(e.getMinutes()), a = He(e.getSeconds());
    return `${t}-${n}-${r} ${u}:${o}:${a}`;
}
function Aa(e) {
    const t = e.getFullYear(), n = He(e.getMonth() + 1), r = He(e.getDate()), u = He(e.getHours()), o = He(e.getMinutes()), a = He(e.getSeconds());
    return `${t}${n}${r}-${u}${o}${a}`;
}
function He(e) {
    return String(e).padStart(2, "0");
}

