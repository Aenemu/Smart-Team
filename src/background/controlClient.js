function createControlClient(deps) {
    let t, r, n, o, a = 0, s = !1, i = {
        state: "disabled",
        port: defaultControlPort
    };
    ve("info", "createControlClient:created", {
        profileId: safeCall(deps.getProfileId),
        extensionVersion: safeCall(deps.getExtensionVersion)
    });
    async function c() {
        ve("info", "sync:start", {
            hasSocket: !!t,
            activeUrl: r,
            socketReadyState: t == null ? void 0 : t.readyState,
            shouldReconnect: s
        });
        const _ = await deps.loadStore(), k = controlDaemonPort(_);
        if (ve("info", "sync:store-loaded", {
            agentControlEnabled: _.settings.agentControlEnabled,
            agentControlPort: _.settings.agentControlPort,
            defaultChatSite: _.settings.defaultChatSite
        }), !_.settings.agentControlEnabled) {
            s = !1, R(), h(), m({
                state: "disabled",
                port: k
            }), ve("info", "sync:disabled", {
                reason: "store.settings.agentControlEnabled is false"
            });
            return;
        }
        s = !0;
        const x = XE(k, deps.getProfileId());
        if (m({
            state: "connecting",
            port: k,
            url: x
        }), ve("info", "sync:enabled", {
            url: x
        }), t && r === x && (t.readyState === WebSocket.CONNECTING || t.readyState === WebSocket.OPEN)) {
            ve("info", "sync:reuse-existing-socket", {
                url: x,
                readyState: t.readyState
            }), m(t.readyState === WebSocket.OPEN ? {
                state: "connected",
                port: k,
                url: x
            } : {
                state: "connecting",
                port: k,
                url: x
            });
            return;
        }
        h(), await p(x);
    }
    function l() {
        ve("warn", "stop", {
            activeUrl: r,
            readyState: t == null ? void 0 : t.readyState
        }), s = !1, a = 0, R(), h(), m({
            state: "disabled",
            port: i.port
        });
    }
    function u() {
        return i;
    }
    function p(_) {
        if ((n == null ? void 0 : n.url) === _) return ve("info", "connect:already-in-flight", {
            activeUrl: r
        }), n.promise;
        const k = d(_).finally(()=>{
            (n == null ? void 0 : n.promise) === k && (n = void 0);
        });
        return n = {
            url: _,
            promise: k
        }, k;
    }
    async function d(_) {
        r = _;
        ve("info", "connect:attempt", {
            url: _
        });
        try {
            t = new WebSocket(_);
        } catch (x) {
            ve("warn", "connect:constructor-failed", {
                url: _,
                error: x instanceof Error ? x.message : String(x)
            }), deps.log.warn("control-client:constructor-failed", {
                url: _,
                error: x instanceof Error ? x.message : String(x)
            }), m({
                state: "disconnected",
                port: portFromControlUrl(_),
                url: _,
                lastError: x instanceof Error ? x.message : String(x)
            }), b();
            return;
        }
        deps.log.info("control-client:connect", {
            url: _
        }), ve("info", "connect:socket-created", {
            url: _,
            readyState: t.readyState
        }), t.onopen = ()=>{
            deps.log.info("control-client:connected", {
                url: _
            }), a = 0, ve("info", "socket:open", {
                url: _,
                readyState: t == null ? void 0 : t.readyState
            }), m({
                state: "connected",
                port: portFromControlUrl(_),
                url: _
            }), y({
                type: "hello",
                reportWait: 1,
                extensionVersion: deps.getExtensionVersion(),
                protocolVersion: protocolVersion,
                profileId: deps.getProfileId(),
                capabilities: [
                    ...controlActions
                ]
            });
        }, t.onmessage = (x)=>{
            ve("info", "socket:message", {
                url: _,
                dataType: typeof x.data,
                dataLength: typeof x.data == "string" ? x.data.length : void 0
            }), w(x.data).catch((T)=>{
                ve("warn", "socket:message-failed", {
                    url: _,
                    error: T instanceof Error ? T.message : String(T)
                }), deps.log.warn("control-client:message-failed", {
                    error: T instanceof Error ? T.message : String(T)
                });
            });
        }, t.onerror = (x)=>{
            ve("warn", "socket:error", {
                url: _,
                readyState: t == null ? void 0 : t.readyState,
                eventType: x.type
            }), deps.log.warn("control-client:error", {
                url: _
            }), m({
                state: "disconnected",
                port: portFromControlUrl(_),
                url: _,
                lastError: "OpenTeam CLI daemon connection failed."
            });
        }, t.onclose = (x)=>{
            for(const finish of fileRequests.values())finish();
            ve("warn", "socket:close", {
                url: _,
                code: x.code,
                reason: x.reason,
                wasClean: x.wasClean,
                shouldReconnect: s
            }), deps.log.warn("control-client:closed", {
                url: _
            }), t = void 0, s && (m({
                state: "disconnected",
                port: portFromControlUrl(_),
                url: _,
                lastError: "OpenTeam CLI daemon connection closed."
            }), b());
        };
    }
    const fileRequests=new Map();
    function reportFiles(op,names){
        if(!t||t.readyState!==WebSocket.OPEN)throw Error('請啟動新版 Smart Team EXE 並開啟本機智能體控制。');
        const id=crypto.randomUUID();
        return new Promise((resolve,reject)=>{
            const timer=deps.setTimer(()=>{fileRequests.delete(id);reject(Error('EXE 未回應，請確認已使用 1.5.14 或更新版本。'))},15000);
            fileRequests.set(id,result=>{
                deps.clearTimer(timer);fileRequests.delete(id);
                if(result?.ok)resolve(result);
                else reject(Error('EXE 無法處理文件，請確認檔案未被占用，然後重試。'));
            });
            try{y({type:'reportFiles',op,names,id})}catch{fileRequests.get(id)()}
        });
    }
    async function w(_) {
        if(fileRequests.size&&typeof _==='string'){
            const packet=JSON.parse(_);
            if(packet?.type==='reportFilesResult'){fileRequests.get(packet.id)?.(packet.result);return}
        }
        var T;
        const k = parseDaemonMessage(_);
        if (!k) {
            ve("warn", "daemon-message:ignored", {
                dataType: typeof _
            });
            return;
        }
        ve("info", "daemon-message:command", {
            id: k.command.id,
            action: k.command.action,
            timeoutMs: k.command.timeoutMs
        });
        const x = await deps.executeCommand(k.command);
        ve(x.ok ? "info" : "warn", "daemon-message:result", {
            id: x.id,
            ok: x.ok,
            errorCode: (T = x.error) == null ? void 0 : T.code
        }), y({
            type: "result",
            result: x
        });
    }
    function b() {
        if (o !== void 0) {
            ve("info", "reconnect:already-scheduled");
            return;
        }
        const _ = Math.min(JE * 2 ** a, WE);
        a += 1, ve("warn", "reconnect:scheduled", {
            delayMs: _,
            activeUrl: r,
            reconnectAttempts: a
        }), o = deps.setTimer(()=>{
            o = void 0, ve("info", "reconnect:tick", {
                activeUrl: r
            }), c().catch((k)=>deps.log.warn("control-client:reconnect-failed", {
                    error: k instanceof Error ? k.message : String(k)
                }));
        }, _);
    }
    function R() {
        o !== void 0 && (deps.clearTimer(o), o = void 0, ve("info", "reconnect:cleared"));
    }
    function h() {
        for(const finish of fileRequests.values())finish();
        const _ = t;
        t = void 0, _ && (ve("warn", "socket:close-requested", {
            activeUrl: r,
            readyState: _.readyState
        }), _.onclose = null, _.close());
    }
    function y(_) {
        if (!t || t.readyState !== WebSocket.OPEN) {
            ve("warn", "socket:send-skipped", {
                messageType: _.type,
                hasSocket: !!t,
                readyState: t == null ? void 0 : t.readyState
            });
            return;
        }
        ve("info", "socket:send", {
            messageType: _.type,
            resultId: _.type === "result" ? _.result.id : void 0,
            ok: _.type === "result" ? _.result.ok : void 0
        }), t.send(JSON.stringify(_));
    }
    function m(_) {
        var k;
        sameStatus(i, _) || (i = _, ve(i.state === "disconnected" ? "warn" : "info", "status:update", {
            ...i
        }), Promise.resolve((k = deps.onStatusChange) == null ? void 0 : k.call(deps, i)).catch((x)=>{
            deps.log.warn("control-client:status-broadcast-failed", {
                error: x instanceof Error ? x.message : String(x)
            });
        }));
    }
    return {
        reportFiles,
        sync: c,
        stop: l,
        status: u
    };
}
function controlDaemonPort(e) {
    return typeof e.settings.agentControlPort == "number" && Number.isFinite(e.settings.agentControlPort) ? e.settings.agentControlPort : defaultControlPort;
}
function XE(e, t) {
    return `ws://127.0.0.1:${e}/ext?profileId=${encodeURIComponent(t)}`;
}
function portFromControlUrl(e) {
    const t = Number(new URL(e).port);
    return Number.isInteger(t) ? t : defaultControlPort;
}
function parseDaemonMessage(data) {
    const t = typeof data == "string" ? JSON.parse(data) : data;
    if (!isControlRecord(t) || t.type !== "command" || !isControlRecord(t.command)) return;
    const r = typeof t.command.id == "string" ? t.command.id : "", n = typeof t.command.action == "string" ? t.command.action : "";
    return !r || !n ? {
        type: "command",
        command: {
            id: r || "invalid-command",
            action: "invalid"
        }
    } : {
        type: "command",
        command: {
            id: r,
            action: n,
            payload: t.command.payload,
            timeoutMs: typeof t.command.timeoutMs == "number" ? t.command.timeoutMs : void 0,
            profileId: typeof t.command.profileId == "string" ? t.command.profileId : void 0
        }
    };
}
function ve(e, t, r = {}) {
    const n = {
        at: new Date().toISOString(),
        ...r
    };
    console[e](`[Smart Team][control] ${t}`, n);
}
function safeCall(e) {
    try {
        return e();
    } catch (t) {
        return `unavailable:${t instanceof Error ? t.message : String(t)}`;
    }
}
function sameStatus(e, t) {
    return e.state === t.state && e.port === t.port && e.url === t.url && e.lastError === t.lastError;
}
const rC = 25 * 1024 * 1024, em = new Set([
    "chatgpt.com",
    "chat.openai.com"
]), nC = [
    ".chatgpt.com",
    ".openai.com",
    ".oaiusercontent.com"
], oC = new Set([
    "image/avif",
    "image/gif",
    "image/jpeg",
    "image/png",
    "image/webp"
]);

