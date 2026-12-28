// One transaction covers the catalog, room documents, 100-message chunks and private notes.
const chatNotesKey = "smartTeam.privateNotes.v1";
const chatMarker = "smartTeam.indexed.v1";
const revisionKey = "revision";
let chatConnection;
function openChatDatabase() {
    if (!chatConnection) chatConnection = new Promise((resolve,reject) => {
        const request = indexedDB.open("smartTeam.chats", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("records");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            db.onclose = () => { chatConnection = undefined; clearHistoryCache(); };
            db.onversionchange = () => { db.close(); chatConnection = undefined; clearHistoryCache(); };
            resolve(db);
        };
    }).catch(error => { chatConnection = undefined; throw error; });
    return chatConnection;
}
// Retry only read-only transactions. A write may already have committed.
async function readWithReconnect(work) {
    const db = await openChatDatabase();
    try { return await work(db); }
    catch (error) {
        if (!["InvalidStateError","AbortError"].includes(error.name)) throw error;
        db.close();
        chatConnection = undefined;
        clearHistoryCache();
        return work(await openChatDatabase());
    }
}
function readChatRecords() {
    return readWithReconnect(db=>new Promise((resolve,reject) => {
        const tx = db.transaction("records","readonly");
        const table = tx.objectStore("records");
        const keys = table.getAllKeys(), values = table.getAll();
        tx.onabort = () => reject(tx.error || Error("無法讀取本機群聊。"));
        tx.oncomplete = () => resolve(Object.fromEntries(keys.result.map((k,i)=>[k,values.result[i]])));
    }));
}
async function commitChatRecords(revision, changes, removed = [], replace = false) {
    const db = await openChatDatabase();
    return new Promise((resolve,reject) => {
        const tx = db.transaction("records","readwrite");
        const table = tx.objectStore("records");
        const current = table.get(revisionKey);
        let failure;
        tx.onabort = () => reject(failure || tx.error || Error("未能儲存群聊。"));
        tx.oncomplete = () => { clearHistoryCache(); resolve(); };
        current.onsuccess = () => {
            try {
                if (current.result !== revision) throw Error("另一個分頁已更新資料，請重新載入後再試。");
                if (replace) table.clear();
                for (const key of removed) table.delete(key);
                for (const [key,value] of Object.entries(changes)) table.put(value,key);
                table.put((revision ?? 0) + 1, revisionKey);
            } catch (error) { failure = error; tx.abort(); }
        };
    });
}
function legacyChatKey(key) {
    return key === N || key === G || key === chatNotesKey || key.startsWith(Ve) || key.startsWith(qe);
}
async function decodeChatRecords(records, before) {
    if (!records[G] || records[G].version > I || !Number.isSafeInteger(records[revisionKey]) || !p(records[chatNotesKey]))
        throw Error("本機資料不完整，已停止寫入。");
    return loadV2Store(records[G],before,true,records);
}
async function migrateChatRecords() {
    const area = extensionApi.storage.local;
    const records = await readChatRecords();
    const marker = (await area.get(chatMarker))[chatMarker];
    if (marker) {
        if (!records[G]) throw Error("找不到已遷移的群聊資料庫，請先檢查瀏覽器設定檔。");
        return records;
    }
    const old = await area.get(null);
    const keys = Object.keys(old).filter(legacyChatKey);
    let items;
    if (Object.hasOwn(old,G)) {
        if (!old[G] || old[G].version > I) throw Error("不支援此群聊資料版本。");
        await loadV2Store(old[G],undefined,true,old);
        items = Object.fromEntries(keys.filter(k=>k!==N).map(k=>[k,old[k]]));
    } else {
        if (keys.some(k=>k.startsWith(Ve)||k.startsWith(qe)) ||
            (Object.hasOwn(old,N) && (!p(old[N]) || !Array.isArray(old[N].chatOrder))))
            throw Error("缺少舊群聊索引，已保留原始資料。");
        items = buildStorageItems(normalizeStore(old[N]));
    }
    items[chatNotesKey] = old[chatNotesKey] ?? {};
    // An interruption between commit and marker leaves a complete, retryable copy.
    if (!Object.keys(records).length) await commitChatRecords(undefined,items);
    const saved = await readChatRecords();
    await decodeChatRecords(saved);
    if (saved[revisionKey] !== 1 || Object.keys(saved).length !== Object.keys(items).length + 1 ||
        Object.keys(items).some(k=>JSON.stringify(items[k])!==JSON.stringify(saved[k])))
        throw Error("遷移核對失敗，已保留舊資料。");
    await area.set({[chatMarker]:true});
    if (keys.length) await area.remove(keys).catch(()=>{});
    return saved;
}
async function indexedSnapshot(before) {
    if (!globalThis.indexedDB) {
        if (extensionApi.runtime?.id || (await extensionApi.storage.local.get(chatMarker))[chatMarker])
            throw Error("瀏覽器無法使用 IndexedDB，已停止寫入。");
        return null;
    }
    let records = await readChatRecords();
    if (!records[G] || (records[revisionKey] === 1 && !(await extensionApi.storage.local.get(chatMarker))[chatMarker])) {
        const locks = globalThis.navigator?.locks;
        records = locks ? await locks.request("smart-team.migration.v1",migrateChatRecords) : await migrateChatRecords();
    }
    const store = await decodeChatRecords(records,before);
    return {store,notes:records[chatNotesKey],revision:records[revisionKey]};
}
