// UI snapshots never travel back to persistence. Background writes use complete documents.
const recentChunks = new Map();
let cacheRevision, cacheTimer;
function clearHistoryCache() {
    recentChunks.clear();
    if (cacheTimer) clearTimeout(cacheTimer);
    cacheTimer = undefined;
}
function retainChunk(key, value, revision) {
    if (cacheRevision !== revision || !value) return;
    recentChunks.delete(key);
    recentChunks.set(key,value);
    while (recentChunks.size > 8) recentChunks.delete(recentChunks.keys().next().value);
    if (!cacheTimer) {
        cacheTimer = setTimeout(clearHistoryCache,60000);
        cacheTimer?.unref?.();
    }
}
// Run dependent reads inside IDB success callbacks so Firefox keeps the transaction active.
function readSelection(select) {
    return readWithReconnect(db=>new Promise((resolve,reject)=>{
        const tx = db.transaction("records","readonly");
        const table = tx.objectStore("records");
        let result, failure;
        tx.onabort = ()=>reject(failure || tx.error || Error("讀取群聊失敗。"));
        tx.oncomplete = ()=>resolve(result);
        function get(key, callback) {
            const request = table.get(key);
            request.onsuccess = ()=>{
                try { callback(request.result); }
                catch (error) { failure = error; tx.abort(); }
            };
        }
        get(revisionKey,revision=>{
            if (revision == null) return;
            if (!Number.isSafeInteger(revision)) throw Error("資料庫版本異常。");
            if (cacheRevision !== revision) { clearHistoryCache(); cacheRevision = revision; }
            function chunk(key,callback) {
                const deliver = value=>{
                    retainChunk(key,value,revision);
                    callback(structuredClone(value));
                };
                if (recentChunks.has(key)) deliver(recentChunks.get(key));
                else get(key,deliver);
            }
            get(G,meta=>{
                if (!meta || meta.version > I || !Array.isArray(meta.chatOrder)) throw Error("無法讀取群聊索引。");
                result = select({meta,revision,get,chunk});
            });
        });
    }));
}
async function selectHistory(select) {
    if (!globalThis.indexedDB) return null;
    let state = await readSelection(select);
    if (!state || (state.revision === 1 && !(await extensionApi.storage.local.get(chatMarker))[chatMarker])) {
        await indexedSnapshot();
        state = await readSelection(select);
        if (!state) throw Error("群聊資料庫尚未就緒。");
    }
    return state;
}
function validateRoom(doc,id) {
    if (!doc || doc.chat?.id !== id || !Array.isArray(doc.chat.messageIds) ||
        doc.chat.messageIds.length !== doc.messageCount || !Array.isArray(doc.messageChunkIds) ||
        doc.messageChunkIds.length !== Math.ceil(doc.messageCount/ne))
        throw Error("群聊索引不完整，請檢查備份。");
}
function requestRange(doc, start, end, chunk, receive) {
    const id = doc.chat.id;
    for (let index=Math.floor(start/ne); index<Math.ceil(end/ne); index++) {
        const part = doc.messageChunkIds[index], key = ce(id,part);
        chunk(key,record=>{
            if (!record || record.chatId !== id || record.chunkId !== part || !Array.isArray(record.messages) ||
                record.messages.length !== Math.min(ne,doc.messageCount-index*ne) ||
                record.messages.some((msg,i)=>msg?.id !== doc.chat.messageIds[index*ne+i] || msg.chatId !== id))
                throw Error("訊息區塊不完整，已停止讀取。");
            const offset = index*ne;
            receive(key,record,Math.max(start,offset)-start,record.messages.slice(Math.max(0,start-offset),end-offset));
        });
    }
}
function recentStoreView(store) {
    if (!store?.chatsById || store.historyCounts) return store;
    const view = {...store,chatsById:{},messagesById:{},historyCounts:{}};
    for (const chat of Object.values(store.chatsById)) {
        const ids = chat.messageIds.slice(chat.id===store.currentChatId || !store.currentChatId ? -ne : -1);
        view.historyCounts[chat.id] = chat.messageIds.length;
        view.chatsById[chat.id] = {...chat,messageIds:ids};
        for (const id of ids) view.messagesById[id] = store.messagesById[id];
    }
    return view;
}
async function readRecentRooms(selected) {
    return selectHistory(({meta,revision,get,chunk})=>{
        const active = selected || meta.currentChatId;
        const state = {revision,records:{[G]:meta},counts:{}};
        for (const id of meta.chatOrder) get(tt(id),doc=>{
            validateRoom(doc,id);
            const count = doc.messageCount;
            let start = Math.max(0,count-(!active || id===active ? ne : 1));
            // Keep an in-flight prompt with its replies even when another chat is selected.
            const prompts=[doc.chat.otWave?.messageId,...Object.values(doc.rolesById)
                .filter(role=>role.lastPromptMessageId && role.status!=='stopped')
                .map(role=>role.lastPromptMessageId)];
            for(const prompt of prompts){
                if(!prompt)continue;
                const pos=doc.chat.messageIds.lastIndexOf(prompt);
                if(pos>=0)start=Math.min(start,pos);
            }
            state.counts[id] = count;
            if (id===selected) state.original = doc;
            state.records[tt(id)] = {...doc,messageCount:count-start,messageChunkIds:doc.messageChunkIds.slice(Math.floor(start/ne))};
            requestRange(doc,start,count,chunk,(key,record,offset,messages)=>{
                state.records[key] = {...record,messages};
            });
        });
        return state;
    });
}
async function decodeRecent(state) {
    const store = await loadV2Store(state.records[G],undefined,true,state.records);
    store.historyCounts = state.counts;
    return store;
}
async function loadRecentStore() {
    const state = await readRecentRooms();
    if (!state) return loadStore();
    const store = await decodeRecent(state);
    // Scheduling must never mistake an off-page prompt for a deleted message.
    if (Object.values(store.chatsById).some(c=>c.otWave && !store.messagesById[c.otWave.messageId]) ||
        Object.values(store.rolesById).some(r=>r.status==="thinking" && r.lastPromptMessageId && !store.messagesById[r.lastPromptMessageId]))
        return loadStore();
    return store;
}
async function loadControlSettings() {
    const state = await selectHistory(({meta,revision})=>({revision,settings:normalizeSettings(meta.settings)}));
    return state || loadStore();
}
async function switchStoredChat(id, markRead, now) {
    if (!globalThis.indexedDB) return null;
    return withStoreLock(async ()=>{
        const state = await readRecentRooms(id);
        if (!state?.original) throw Error("找不到群聊。");
        const view = await decodeRecent(state);
        const doc = state.original, meta = state.records[G];
        meta.currentChatId = view.currentChatId = id;
        markRead(view,doc.chat);
        meta.viewState = view.viewState;
        doc.chat.updatedAt = view.chatsById[id].updatedAt = now();
        await commitChatRecords(state.revision,{[G]:meta,[tt(id)]:doc});
        return view;
    });
}
async function readHistoryPage(id, anchor, direction) {
    const state = await selectHistory(({revision,get,chunk})=>{
        const page = {revision,messages:[]};
        get(tt(id),doc=>{
            validateRoom(doc,id);
            const position = doc.chat.messageIds.indexOf(anchor);
            if (position<0) throw Error("原訊息已移除，請回到最新訊息。");
            const start = direction==="older" ? Math.max(0,position-ne) : position+1;
            const end = direction==="older" ? position : Math.min(doc.messageCount,start+ne);
            page.start = start;
            page.end = end;
            page.total = doc.messageCount;
            requestRange(doc,start,end,chunk,(_key,_doc,offset,items)=>{
                items.forEach((m,i)=>page.messages[offset+i]=m);
            });
        });
        return page;
    });
    if (!state) throw Error("無法開啟歷史訊息。");
    return state;
}
// Only touch the sender's room and the chunk containing the acknowledged prompt.
async function patchPromptAck(chatId,roleId,messageId,change) {
    if (!globalThis.indexedDB) return null;
    return withStoreLock(async ()=>{
        const state = await selectHistory(({revision,get,chunk})=>{
            const patch={revision};
            get(tt(chatId),doc=>{
                validateRoom(doc,chatId);
                const index=doc.chat.messageIds.indexOf(messageId);
                if(index<0) return;
                requestRange(doc,index,index+1,chunk,(key,record,offset,items)=>{
                    const role=doc.rolesById[roleId];
                    if(role && change(doc.chat,role,items[0])) patch.items={[tt(chatId)]:doc,[key]:record};
                });
            });
            return patch;
        });
        if (state.items) await commitChatRecords(state.revision,state.items);
        return {store:await loadRecentStore(),ignored:!state.items};
    });
}

// Read a single task and its later replies. Never use this partial view for writes.
async function loadTaskView(chatId,messageId,lastRevision){
    const view=await selectHistory(({meta,get,chunk,revision})=>{
        const state={revision,settings:normalizeSettings(meta.settings),chatsById:{},rolesById:{},messagesById:{}};
        if(!state.settings.agentControlEnabled || revision===lastRevision)return state;
        if(!meta.chatOrder.includes(chatId))throw Error('找不到群聊。');
        get(tt(chatId),doc=>{
            validateRoom(doc,chatId);
            const start=messageId?doc.chat.messageIds.indexOf(messageId):doc.messageCount;
            if(start<0)throw Error('找不到任務訊息。');
            state.chatsById[chatId]={...doc.chat,messageIds:doc.chat.messageIds.slice(start)};
            state.rolesById=doc.rolesById;
            if(start<doc.messageCount)requestRange(doc,start,doc.messageCount,chunk,(_key,_record,_offset,items)=>{
                for(const item of items)if(item.id===messageId||item.type==='user'||item.sourceMessageId===messageId||!item.sourceMessageId)state.messagesById[item.id]=item;
            });
        });
        return state;
    });
    return view||loadStore();
}
// Status and conversation events only touch the role document. Revision check stays in the same write transaction.
async function patchRoomMetadata(chatId,change){
    if(!globalThis.indexedDB)return null;
    return withStoreLock(async()=>{
        const state=await selectHistory(({meta,get,revision})=>{
            const patch={revision};
            get(tt(chatId),doc=>{
                validateRoom(doc,chatId);
                const before=JSON.stringify(doc);
                patch.result=change({chatsById:{[chatId]:doc.chat},rolesById:doc.rolesById,settings:meta.settings});
                if(before!==JSON.stringify(doc))patch.items={[tt(chatId)]:doc};
            });
            return patch;
        });
        if(state.items)await commitChatRecords(state.revision,state.items);
        return {store:await loadRecentStore(),result:state.result};
    });
}
