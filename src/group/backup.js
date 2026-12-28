// Portable encrypted snapshots. Only extension-owned records enter a backup.
function createBackupService({images, recovery, theme, crypto = globalThis.crypto}) {
    const area = extensionApi.storage.local;
    const notesKey = chatNotesKey;
    const format = "SmartTeam.encrypted.v1";
    const encoder = new TextEncoder();
    const check = (ok, message = "備份內容不完整或格式不相容。") => {
        if (!ok) throw new Error(message);
    };
    const object = value => value && typeof value === "object" && !Array.isArray(value);
    const validId = id => typeof id === "string" && !!id && !Object.hasOwn(Object.prototype, id);
    function encode(bytes) {
        const parts = [];
        for (let offset = 0; offset < bytes.length; offset += 24576) {
            parts.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576))));
        }
        return parts.join("");
    }
    function decode(text) {
        check(typeof text === "string");
        const binary = atob(text);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes;
    }
    async function derive(password, salt) {
        check(typeof password === "string" && password.length >= 10, "備份密碼至少需要 10 個字元。");
        const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
        return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},
            material, {name:"AES-GCM",length:256}, false, ["encrypt","decrypt"]);
    }
    async function seal(data, password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await derive(password, salt);
        const ciphertext = await crypto.subtle.encrypt({name:"AES-GCM",iv}, key, encoder.encode(JSON.stringify(data)));
        return JSON.stringify({format,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(ciphertext))});
    }
    async function open(text, password) {
        let decoded;
        try {
            const envelope = JSON.parse(text);
            check(envelope.format === format);
            const salt = decode(envelope.salt), iv = decode(envelope.iv);
            check(salt.length === 16 && iv.length === 12);
            const key = await derive(password, salt);
            const bytes = await crypto.subtle.decrypt({name:"AES-GCM",iv}, key, decode(envelope.data));
            decoded = JSON.parse(new TextDecoder().decode(bytes), (key,value) => {
                check(!["__proto__","prototype","constructor"].includes(key));
                return value;
            });
        } catch {
            throw new Error("無法解密。請核對備份密碼、檔案版本及檔案完整性。");
        }
        verify(decoded);
        return decoded;
    }
    function checkIdle(store) {
        check(!Object.values(store.chatsById).some(chat => chat.otWave) &&
            !Object.values(store.rolesById).some(role => role.status === "thinking") &&
            !Object.values(store.activeOrchestrationRunIdByChatId).some(Boolean),
            "請先等所有群聊回覆及編排任務結束，再進行備份或還原。");
    }
    function* attachments(store) {
        for (const message of Object.values(store.messagesById)) {
            for (const file of message.attachments ?? []) {
                if (file.status === "ready") yield {message,file};
            }
        }
    }
    function verify(data) {
        const {store,notes,pictures} = data;
        check(data.version === 1 && store.version === I && Number.isFinite(data.createdAt));
        check(object(notes) && object(pictures) && object(store.settings) && object(store.settings.externalModelsById));
        for (const record of Object.values(notes)) {
            check(Number.isSafeInteger(record.version) && typeof record.text === "string");
            check(record.previous === undefined || typeof record.previous === "string");
        }
        const chats = new Set(), roles = new Set(), messages = new Set(), files = new Set();
        check(Array.isArray(store.chatOrder) && object(store.chatsById) && object(store.rolesById) && object(store.messagesById));
        for (const id of store.chatOrder) {
            const chat = store.chatsById[id];
            check(validId(id) && !chats.has(id) && chat?.id === id && typeof chat.name === "string");
            chats.add(id);
            check(Array.isArray(chat.roleIds) && Array.isArray(chat.messageIds));
            for (const rid of chat.roleIds) {
                const role = store.rolesById[rid];
                check(validId(rid) && !roles.has(rid) && role?.id === rid && role.chatId === id && typeof role.name === "string");
                roles.add(rid);
            }
            for (const mid of chat.messageIds) {
                const msg = store.messagesById[mid];
                check(validId(mid) && !messages.has(mid) && msg?.id === mid && msg.chatId === id);
                check(typeof msg.content === "string" && Number.isSafeInteger(msg.seq) && ["user","assistant","system"].includes(msg.type));
                check(msg.attachments === undefined || Array.isArray(msg.attachments));
                messages.add(mid);
            }
        }
        check(chats.size === Object.keys(store.chatsById).length && roles.size === Object.keys(store.rolesById).length &&
            messages.size === Object.keys(store.messagesById).length);
        for (const {file} of attachments(store)) {
            check(validId(file.id) && !files.has(file.id) && file.type === "image");
            check(/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.mimeType) && decode(pictures[file.id]).length === file.size,
                "圖片附件不完整，未變更現有資料。");
            files.add(file.id);
        }
        check(files.size === Object.keys(pictures).length);
        checkIdle(store);
    }
    async function snapshot(indexed = undefined) {
        const state = indexed ?? await indexedSnapshot();
        const meta = state ? null : (await area.get(G))[G];
        const store = state ? state.store : meta ? await loadV2Store(meta, undefined, true) : await loadStore();
        checkIdle(store);
        const notes = state ? state.notes : (await area.get(notesKey))[notesKey] ?? {};
        const pictures = Object.create(null);
        for (const {file} of attachments(store)) {
            const record = await images.get(file.id);
            check(record?.blob && record.blob.size === file.size, "找不到完整圖片，請先重新同步附件。");
            pictures[file.id] = encode(new Uint8Array(await record.blob.arrayBuffer()));
        }
        const data = {version:1,createdAt:Date.now(),store,notes,pictures,theme:theme.get()};
        verify(data);
        return data;
    }
    function summary(data) {
        return {createdAt:data.createdAt,chats:data.store.chatOrder.length,
            messages:Object.keys(data.store.messagesById).length, images:Object.keys(data.pictures).length,
            notes:Object.keys(data.notes).length, models:Object.keys(data.store.settings.externalModelsById).length};
    }
    async function install(data, password) {
        const indexed = await indexedSnapshot();
        const before = await snapshot(indexed);
        // Never overwrite live blobs. Until the single store commit, old references stay valid.
        const oldRecovery = await recovery.get();
        const nextRecovery = await seal(before, password);
        const store = data.store;
        store.settings.agentControlEnabled = false;
        for (const chat of Object.values(store.chatsById)) chat.status = chat.roleIds.length ? "initializing" : "draft";
        for (const role of Object.values(store.rolesById)) {
            role.status = role.modelSource === "external" ? "ready" : "pending";
            for (const field of ["stSession","stPending","lastPromptMessageId","replyAttemptId"]) delete role[field];
        }
        const staged = [];
        let replaced = false;
        try {
            for (const {file,message} of attachments(store)) {
                const blob = new Blob([decode(data.pictures[file.id])], {type:file.mimeType});
                const id = "attachment-" + crypto.randomUUID();
                await images.put({id, chatId:message.chatId, messageId:message.id, blob, mimeType:file.mimeType,
                    size:blob.size, fileName:file.fileName, createdAt:message.createdAt});
                staged.push(id);
                file.id = id;
            }
            const items = buildStorageItems(normalizeStore(store));
            await recovery.put(nextRecovery);
            replaced = true;
            if (indexed) await commitChatRecords(indexed.revision,{...items,[notesKey]:data.notes},[],true);
            else await area.set({...items, [notesKey]:data.notes});
        } catch (error) {
            await images.deleteByIds(staged).catch(() => {});
            if (replaced) {
                try { await recovery.put(oldRecovery ?? null); }
                catch { throw Error("還原未完成。原資料未切換，但還原前副本可能已更新，請使用本次密碼。"); }
            }
            throw error;
        }
        // Clean up after the commit. A cleanup failure never deletes the newly imported images.
        const warnings = [];
        try {
            const keep = new Set(Object.keys(buildStorageItems(store)));
            const obsolete = Object.keys(buildStorageItems(before.store)).filter(key => !keep.has(key));
            if (!indexed && obsolete.length) await area.remove(obsolete);
            const oldFiles = Object.keys(before.pictures);
            if (oldFiles.length) await images.deleteByIds(oldFiles);
        } catch { warnings.push("部分舊資料尚未清理。"); }
        try {
            if (["dark","light","auto"].includes(data.theme)) theme.set(data.theme);
        } catch { warnings.push("未能套用主題。"); }
        return warnings;
    }
    return {
        exportFile: password => withStoreLock(async () => seal(await snapshot(), password)),
        async preview(text, password) {
            const data = await open(text, password);
            let used = false;
            return {summary:summary(data), restore() {
                check(!used, "請重新選擇備份檔。");
                used = true;
                return withStoreLock(() => install(data, password));
            }};
        },
        recoveryFile: () => recovery.get()
    };
}
