const defaultNodeExecutions = 50, maxNodeExecutions = 200, defaultReviewAttempts = 3, defaultMaxRounds = 1, maxRounds = 50, protocolVersion = 1, defaultControlPort = 19305;
const controlActions = [
    "store.get",
    "chat.list",
    "chat.get",
    "chat.create",
    "chat.activate",
    "chat.initialize",
    "roles.batchAdd",
    "task.post",
    "task.wait",
    "task.read",
    "run.createAndPost"
];
function controlSuccess(e, t) {
    return {
        id: e,
        ok: !0,
        ...t === void 0 ? {} : {
            data: t
        }
    };
}
function controlFailure(e, t, r, o = {}) {
    return {
        id: e,
        ok: !1,
        error: {
            code: t,
            message: r,
            ...o
        }
    };
}
function isControlRecord(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

