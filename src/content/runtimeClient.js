var y = be("content");
async function Ge(e, t = y) {
    return new Promise((n, r)=>{
        t.debug("runtime-send:start", {
            type: e.type
        }), chrome.runtime.sendMessage(e, (i)=>{
            let o = chrome.runtime.lastError;
            if (o) {
                t.warn("runtime-send:failed", {
                    type: e.type,
                    error: o.message
                }), r(new Error(o.message));
                return;
            }
            t.debug("runtime-send:response", {
                type: e.type,
                response: i
            }), n(i);
        });
    });
}

