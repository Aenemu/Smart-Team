function xl(e) {
    return orchestrationPresets.find((t)=>t.id === e);
}
function le(e, t, n, r, u = []) {
    return {
        key: e,
        name: t,
        description: n,
        systemPrompt: r,
        ...u.length > 0 ? {
            aliases: u
        } : {}
    };
}
function _e(e, t, n, r, u) {
    return {
        id: e,
        kind: t,
        name: n,
        description: r,
        roleKeys: u
    };
}
function Tt(e, t, n, r, u) {
    return {
        id: e,
        kind: "review",
        name: t,
        description: n,
        roleKeys: r,
        review: {
            reviewerRoleKeys: r,
            instructions: u,
            maxAttempts: defaultPresetReviewAttempts,
            onMaxAttempts: "stop"
        }
    };
}
function ye(e, t, n) {
    return {
        from: e,
        to: t,
        ...n ? {
            sourcePort: n
        } : {}
    };
}

