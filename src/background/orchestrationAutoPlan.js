function nE(input) {
    var t, r;
    return [
        "You are the Smart Team AI group-chat workflow planner.",
        localizedPrompts.en.jsonOnly,
        "",
        "Goal: based on the run task and this orchestration instruction, generate or modify an executable, editable AI group-chat workflow.",
        "The run task is the business goal to accomplish when the workflow runs. This orchestration instruction only describes how to generate or modify the workflow. Do not confuse them.",
        "If currentFlow exists, modify it incrementally and preserve people, nodes, and edges that the instruction does not ask you to change.",
        "",
        "Hard constraints:",
        "1. Prefer reusing existingRoles when existingRoles is not empty. When reusing a role, roles[].reuseRoleId must be an id from existingRoles.",
        "2. Only create new people when existing people cannot cover a necessary responsibility.",
        "3. If existingRoles is empty, create 2-5 new people.",
        '4. Each roles[].preferredSite must be "chatgpt", "gemini", "claude", "deepseek", or "grok"; if the user explicitly requests ChatGPT, Gemini, Claude, DeepSeek, or Grok, assign the relevant people to that site.',
        "5. Do not create kind=parallel nodes. Express parallelism by connecting one node to multiple downstream nodes.",
        "6. Multiple upstream nodes connecting to one node means a join; that node waits for all upstream nodes to finish.",
        "7. The same roleKey cannot appear in nodes that may run in parallel. If the same person must do multiple things, make them serial.",
        '8. Use kind "execute" for execution nodes and kind "review" for review nodes.',
        "9. Each node must have exactly one roleKey.",
        "10. Review nodes must include review.criteria, review.maxAttempts, and review.onMaxAttempts.",
        "11. A review fail branch may go back to an upstream revision node; a pass branch may be omitted, which means the workflow ends after passing.",
        "12. Do not generate isolated or unreachable nodes.",
        `13. The workflow cannot exceed ${xo} nodes.`,
        "14. Set maxNodeExecutions based on workflow complexity; default to 30.",
        "15. Auto-generated people may update description and systemPrompt based on this instruction; do not rewrite personas for ordinary reused existing people.",
        `16. ${localizedPrompts.en.personaLanguageInstruction}`,
        "17. Write generated role names, descriptions, systemPrompt, node titles, instructions, and review criteria in English unless the user explicitly asks for another language.",
        "",
        "Available sites:",
        JSON.stringify([
            {
                value: "chatgpt",
                label: "ChatGPT"
            },
            {
                value: "gemini",
                label: "Gemini"
            },
            {
                value: "claude",
                label: "Claude"
            },
            {
                value: "deepseek",
                label: "DeepSeek"
            },
            {
                value: "grok",
                label: "Grok"
            }
        ], null, 2),
        `Default site: ${input.store.settings.defaultChatSite}`,
        "",
        "Return JSON schema:",
        JSON.stringify({
            flowName: "Workflow name",
            maxNodeExecutions: 30,
            roles: [
                {
                    key: "pm",
                    reuseRoleId: "Fill when reusing an existing person; otherwise omit",
                    name: "Product Manager",
                    description: "Person responsibility",
                    systemPrompt: "Persona prompt",
                    preferredSite: "chatgpt"
                }
            ],
            nodes: [
                {
                    id: "n1",
                    kind: "execute",
                    roleKeys: [
                        "pm"
                    ],
                    title: "Requirements breakdown",
                    instruction: "Specific task for this node"
                },
                {
                    id: "review",
                    kind: "review",
                    roleKeys: [
                        "reviewer"
                    ],
                    title: "Final review",
                    instruction: "Decide whether the result is deliverable",
                    review: {
                        criteria: "Review criteria",
                        maxAttempts: 3,
                        onMaxAttempts: "stop"
                    }
                }
            ],
            edges: [
                {
                    from: "n1",
                    to: "review"
                },
                {
                    from: "review",
                    to: "n1",
                    branch: "fail"
                }
            ]
        }, null, 2),
        "",
        "Run task:",
        input.task,
        "",
        "This orchestration instruction:",
        ((t = input.instruction) == null ? void 0 : t.trim()) || input.task,
        "",
        "existingRoles:",
        JSON.stringify(input.existingRoles.map((n)=>Zf(n, input.store)), null, 2),
        "",
        "currentFlow:",
        input.currentFlow ? JSON.stringify(Gf(input.currentFlow), null, 2) : "none",
        "",
        "Auto orchestration history:",
        JSON.stringify(Hf(input.history ?? ((r = input.currentFlow) == null ? void 0 : r.autoPlanHistory) ?? []), null, 2)
    ].join(`
`);
}
function oE(input) {
    const t = normalizeLanguage(input.store.settings.language);
    return [
        qf(input),
        "",
        t === "en" ? "The previous output was invalid. Fix only the JSON. Do not explain." : "上一次輸出無效。請只修復 JSON，不要解釋。",
        `${t === "en" ? "Error" : "錯誤"}：${input.error}`,
        "",
        t === "en" ? "Previous output:" : "上一次輸出：",
        input.invalidOutput.slice(0, 12e3)
    ].join(`
`);
}
function Cc(e, t) {
    const r = JSON.parse(mE(e));
    return normalizeAutoOrchestrationPlan(r, t);
}
function normalizeAutoOrchestrationPlan(value, existingRoleIds) {
    if (!Bn(value)) throw new Error("自動編排返回格式無效");
    const r = normalizeRoles(value.roles, existingRoleIds);
    if (r.length === 0) throw new Error("自動編排需要至少一個人員");
    const n = new Set(r.map((s)=>s.key)), o = normalizeNodes(value.nodes, n), a = normalizeEdges(value.edges, new Set(o.map((s)=>s.id)), o);
    return serializeParallelRoleConflicts({
        flowName: Jr(value.flowName, "自動編排流程"),
        maxNodeExecutions: normalizeMaxNodeExecutions(value.maxNodeExecutions),
        roles: r,
        nodes: o,
        edges: a.length > 0 ? a : sequentialEdges(o)
    });
}
function Zf(role, store) {
    var r;
    return {
        id: role.id,
        name: role.name,
        createdBy: role.createdBy,
        site: role.modelSource === "external" ? ((r = store.settings.externalModelsById[role.externalModelId ?? ""]) == null ? void 0 : r.name) ?? "API" : role.chatSite ?? store.settings.defaultChatSite,
        description: role.description ?? "",
        systemPrompt: (role.systemPrompt ?? "").slice(0, 2e3)
    };
}
function Gf(flow) {
    var t, r, n;
    return {
        id: flow.id,
        name: flow.name,
        task: flow.description ?? "",
        maxNodeExecutions: flow.maxNodeExecutions,
        nodes: ((r = (t = flow.graph) == null ? void 0 : t.stageNodes) != null && r.length ? flow.graph.stageNodes : flow.stages).map((o)=>({
                id: o.id,
                kind: o.kind,
                name: o.name,
                description: o.description ?? "",
                roleIds: o.roleIds,
                review: o.review
            })),
        edges: ((n = flow.graph) == null ? void 0 : n.edges) ?? []
    };
}
function Hf(e) {
    return e.slice(-12).map((t)=>({
            id: t.id,
            role: t.role,
            content: t.content.slice(0, 4e3),
            createdAt: t.createdAt
        }));
}
function normalizeRoles(value, existingRoleIds) {
    if (!Array.isArray(value)) throw new Error("自動編排 roles 必須是數組");
    const r = new Set;
    return value.map((n, o)=>{
        if (!Bn(n)) throw new Error(`roles[${o}] 格式無效`);
        const a = normalizeKey(n.key, `role${o + 1}`);
        if (r.has(a)) throw new Error(`人員 key 重複：${a}`);
        r.add(a);
        const s = da(n.reuseRoleId);
        if (s && !existingRoleIds.has(s)) throw new Error(`reuseRoleId 不存在：${s}`);
        const i = Jr(n.name, s ? a : "");
        if (!i) throw new Error(`roles[${o}] 缺少人員名稱`);
        const c = readRoleChatSite(n);
        return {
            key: a,
            ...s ? {
                reuseRoleId: s
            } : {},
            name: i,
            description: da(n.description),
            systemPrompt: da(n.systemPrompt),
            preferredSite: c ?? tE,
            ...c ? {
                preferredSiteExplicit: !0
            } : {}
        };
    });
}
function normalizeNodes(value, t) {
    if (!Array.isArray(value) || value.length === 0) throw new Error("自動編排 nodes 必須是非空數組");
    if (value.length > xo) throw new Error(`自動編排節點不能超過 ${xo} 個`);
    const r = new Set;
    return value.map((n, o)=>{
        if (!Bn(n)) throw new Error(`nodes[${o}] 格式無效`);
        const a = normalizeKey(n.id, `n${o + 1}`);
        if (r.has(a)) throw new Error(`節點 id 重複：${a}`);
        r.add(a);
        const s = Array.isArray(n.roleKeys) ? n.roleKeys : [];
        if (s.length !== 1) throw new Error(`節點 ${a} 必須且只能有一個 roleKey`);
        const i = normalizeKey(s[0], "");
        if (!t.has(i)) throw new Error(`節點 ${a} 引用了不存在的 roleKey：${i}`);
        const c = n.kind === "review" ? "review" : "execute", l = c === "review" ? normalizeReview(n.review, n.instruction) : void 0;
        return {
            id: a,
            kind: c,
            roleKey: i,
            title: Jr(n.title, c === "review" ? "審核" : "執行"),
            instruction: Jr(n.instruction, ""),
            ...l ? {
                review: l
            } : {}
        };
    });
}
function normalizeReview(value, fallbackCriteria) {
    if (!Bn(value)) throw new Error("審核節點必須包含 review 配置");
    return {
        criteria: Jr(value.criteria, Jr(fallbackCriteria, "判斷結果是否滿足任務目標")),
        maxAttempts: Math.min(50, Math.max(1, Math.trunc(Vf(value.maxAttempts, 3)))),
        onMaxAttempts: value.onMaxAttempts === "continue" ? "continue" : "stop"
    };
}
function normalizeEdges(value, nodeIds, nodes) {
    if (!Array.isArray(value)) return [];
    const n = new Map(nodes.map((s)=>[
            s.id,
            s
        ])), o = new Set, a = [];
    for (const [s, i] of value.entries()){
        if (!Bn(i)) throw new Error(`edges[${s}] 格式無效`);
        const c = normalizeKey(i.from, ""), l = normalizeKey(i.to, "");
        if (!nodeIds.has(c) || !nodeIds.has(l)) throw new Error(`連線引用了不存在的節點：${c} -> ${l}`);
        if (c === l) throw new Error(`連線不能連線自己：${c}`);
        const u = i.branch === "pass" || i.branch === "fail" ? i.branch : void 0, p = n.get(c);
        if (u && (p == null ? void 0 : p.kind) !== "review") throw new Error(`只有審核節點可以使用 ${u} 分支：${c}`);
        const d = `${c}:${u ?? ""}->${l}`;
        o.has(d) || (o.add(d), a.push({
            from: c,
            to: l,
            ...u ? {
                branch: u
            } : {}
        }));
    }
    return a;
}
function serializeParallelRoleConflicts(plan) {
    const t = graphLevels(plan.nodes, plan.edges), r = [];
    for (const n of new Set([
        ...t.values()
    ])){
        const o = plan.nodes.filter((s)=>t.get(s.id) === n), a = new Map;
        for (const s of o)a.set(s.roleKey, [
            ...a.get(s.roleKey) ?? [],
            s
        ]);
        for (const s of a.values())if (!(s.length <= 1)) for(let i = 0; i < s.length - 1; i += 1)r.push({
            from: s[i].id,
            to: s[i + 1].id
        });
    }
    return {
        ...plan,
        edges: uniqueEdges([
            ...plan.edges,
            ...r
        ])
    };
}
function graphLevels(nodes, edges) {
    const r = new Map(nodes.map((s)=>[
            s.id,
            0
        ])), n = new Map, o = new Map(nodes.map((s)=>[
            s.id,
            0
        ]));
    for (const s of edges.filter((i)=>i.branch !== "fail"))n.set(s.from, [
        ...n.get(s.from) ?? [],
        s
    ]), o.set(s.to, (o.get(s.to) ?? 0) + 1);
    const a = nodes.filter((s)=>(o.get(s.id) ?? 0) === 0);
    for(let s = 0; s < a.length; s += 1){
        const i = a[s], c = r.get(i.id) ?? 0;
        for (const l of n.get(i.id) ?? []){
            r.set(l.to, Math.max(r.get(l.to) ?? 0, c + 1)), o.set(l.to, (o.get(l.to) ?? 1) - 1);
            const u = nodes.find((p)=>p.id === l.to);
            u && (o.get(l.to) ?? 0) <= 0 && a.push(u);
        }
    }
    return r;
}
function sequentialEdges(e) {
    return e.slice(1).map((t, r)=>({
            from: e[r].id,
            to: t.id
        }));
}
function uniqueEdges(e) {
    const t = new Set, r = [];
    for (const n of e){
        const o = `${n.from}:${n.branch ?? ""}->${n.to}`;
        t.has(o) || (t.add(o), r.push(n));
    }
    return r;
}
function mE(text) {
    var a, s;
    const t = text.trim();
    if (t.startsWith("{") && t.endsWith("}")) return t;
    const r = (s = (a = t.match(/```(?:json)?\s*([\s\S]*?)```/i)) == null ? void 0 : a[1]) == null ? void 0 : s.trim();
    if (r != null && r.startsWith("{") && r.endsWith("}")) return r;
    const n = t.indexOf("{"), o = t.lastIndexOf("}");
    if (n >= 0 && o > n) return t.slice(n, o + 1);
    throw new Error("自動編排沒有返回 JSON");
}
function normalizeMaxNodeExecutions(e) {
    return Math.min(200, Math.max(1, Math.trunc(Vf(e, rE))));
}
function normalizeKey(e, t) {
    return (typeof e == "string" ? e.trim() : t).replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || t;
}
function Jr(e, t) {
    return typeof e == "string" && e.trim() ? e.trim() : t;
}
function da(e) {
    return typeof e == "string" && e.trim() ? e.trim() : void 0;
}
function Vf(e, t) {
    return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function gE(value) {
    if (typeof value != "string") return;
    const t = value.trim().toLowerCase().replace(/[\s_-]+/g, "");
    if (t.includes("chatgpt") || t === "gpt" || t === "openai") return "chatgpt";
    if (t.includes("claude") || t === "anthropic") return "claude";
    if (t.includes("gemini") || t === "google") return "gemini";
    if (t.includes("deepseek")) return "deepseek";
    if (t.includes("grok") || t.includes("xai")) return "grok";
}
function readRoleChatSite(item) {
    const t = [
        item.preferredSite,
        item.preferred_site,
        item.chatSite,
        item.chat_site,
        item.site,
        item.modelSite,
        item.model_site,
        item.provider,
        item.modelProvider,
        item.站點
    ];
    for (const r of t){
        const n = gE(r);
        if (n) return n;
    }
}
function Bn(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

