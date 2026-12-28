async function mutateStore(e) {
    return updateStoreQueued(async (t,notes)=>{
        const r = await stTransaction(t, e, notes);
        return {
            store: t,
            result: r
        };
    });
}
function getChatRoles(e, t) {
    return t.roleIds.map((r)=>e.rolesById[r]).filter((r)=>!!r);
}
function getChatMessages(e, t) {
    return t.messageIds.map((r)=>e.messagesById[r]).filter((r)=>!!r);
}
function requireStoredChat(e, t) {
    if (typeof t != "string") throw new Error("缺少群聊 ID");
    const r = e.chatsById[t];
    if (!r) throw new Error(`找不到群聊：${t}`);
    return r;
}
function requireRole(e, t, r) {
    if (typeof r != "string") throw new Error("缺少人員 ID");
    const n = e.rolesById[r];
    if (!n || n.chatId !== t) throw new Error(`找不到人員：${r}`);
    return n;
}


async function mutateRoomMetadata(chatId,change){
    return (await patchRoomMetadata(chatId,change)) ?? mutateStore(change);
}
