function templateModelLabel(template, store) {
    return template.defaultModelSource === "external" && template.defaultExternalModelId ? dl(store.settings.externalModelsById[template.defaultExternalModelId]) : to(visibleChatSite(template.defaultChatSite ?? store.settings.defaultChatSite));
}
function dl(e) {
    return e ? `API · ${e.name}` : "API · 未配置";
}
function no(e, t) {
    return translateUi(e === "builtin" ? "內置人員" : "自定義人員", t);
}
function templateMetaText(e, t) {
    return [
        no(e.type, t),
        translateOptional(e.category, t),
        e.sourceTemplateName
    ].filter(Boolean).join(" · ");
}
function fl(e, t) {
    return [
        no(e.type, t),
        translateOptional(e.category, t),
        e.sourceTemplateName
    ].filter(Boolean).join(" · ");
}
function categoryOptionsForTemplates(e) {
    return categoryOptions(e.map((t)=>t.category));
}
function hl(e) {
    return categoryOptions(e.map((t)=>t.category));
}
function categoryOptions(e) {
    const t = e.map((n)=>n == null ? void 0 : n.trim()).filter((n)=>!!n);
    return [
        De,
        ...Array.from(new Set(t))
    ];
}
function renderCategoryFilter(element, categories, activeCategory, onSelect, language = "zh-CN") {
    element.replaceChildren(), element.className = "template-category-filter";
    for (const o of categories){
        const a = document.createElement("button");
        a.type = "button", a.className = `template-category-chip${o === activeCategory ? " active" : ""}`, a.dataset.category = o, a.textContent = translateOptional(o, language) ?? o, a.addEventListener("click", ()=>onSelect(o)), element.append(a);
    }
}
function visibleChatSite(e) {
    return e && eo.includes(e) ? e : "gemini";
}
function externalModels(e) {
    return e.settings.externalModelOrder.map((t)=>e.settings.externalModelsById[t]).filter((t)=>!!t);
}
function dt(e) {
    return `site:${e}`;
}
function Bn(e) {
    return `external:${e}`;
}
function externalModelIdFromKey(e) {
    return e.startsWith("external:") && e.slice(9) || void 0;
}
function chatSiteFromModelKey(e) {
    const t = e.startsWith("site:") ? e.slice(5) : e;
    return visibleChatSite(t);
}
function bl(e) {
    const t = e instanceof Error ? e.message : String(e);
    return t === "Unknown OpenTeam message" ? "AI 生成人設需要重新載入 Smart Team 擴展後再使用" : t;
}
const El = 3, lr = [
    {
        id: "sequential-handoff",
        category: "structure",
        name: "順序接力",
        summary: "一個人員完成後交給下一個人員，適合線性推進。",
        structure: "規劃 -> 執行 -> 總結",
        defaultTask: "請幫我把“上線一個團隊知識庫功能”的目標拆解成執行計劃、完成主要方案，並最終總結成可落地的行動清單。",
        capabilities: [
            "sequential"
        ],
        maxNodeExecutions: 20,
        roles: [
            le("planner", "規劃者", "拆解目標和產出執行路徑", "你負責先拆解使用者任務，明確目標、約束、優先級和下一步執行清單。"),
            le("executor", "執行者", "根據規劃完成主體產出", "你負責基於前序規劃完成主體任務，輸出具體、可執行、避免空泛。"),
            le("summarizer", "總結者", "整合前序結果形成結論", "你負責整理所有前序產出，給出清晰結論、關鍵依據和下一步建議。")
        ],
        stages: [
            _e("plan", "roles", "任務拆解", "澄清目標，拆出執行步驟。", [
                "planner"
            ]),
            _e("execute", "roles", "主體執行", "根據拆解結果完成主要產出。", [
                "executor"
            ]),
            _e("summarize", "roles", "總結交付", "整合結果並輸出最終版本。", [
                "summarizer"
            ])
        ],
        edges: [
            ye("plan", "execute"),
            ye("execute", "summarize")
        ]
    },
    {
        id: "parallel-merge",
        category: "structure",
        name: "並行匯總",
        summary: "多個人員同時發散，再由一個人員匯總成單一結論。",
        structure: "並行發散 -> 匯總",
        defaultTask: "請從使用者價值、成本風險、增長傳播三個視角評估“是否要上線團隊共享知識庫”，並匯總成優先級明確的建議。",
        capabilities: [
            "parallel",
            "merge"
        ],
        maxNodeExecutions: 20,
        roles: [
            le("angle_a", "視角A", "從使用者價值角度分析", "你負責從使用者價值、真實痛點和使用場景角度分析任務。"),
            le("angle_b", "視角B", "從成本風險角度分析", "你負責從實現成本、資源投入、風險和邊界條件角度分析任務。"),
            le("angle_c", "視角C", "從增長傳播角度分析", "你負責從增長、傳播、差異化和可感知價值角度分析任務。"),
            le("merger", "匯總者", "把多個視角收斂成結論", "你負責合並多個視角，去重、排序，並給出一份清晰的最終建議。")
        ],
        stages: [
            _e("parallel", "roles", "並行發散", "多個視角同時分析同一個任務。", [
                "angle_a",
                "angle_b",
                "angle_c"
            ]),
            _e("merge", "roles", "匯總收斂", "整合並行結果，形成一份結論。", [
                "merger"
            ])
        ],
        edges: [
            ye("parallel", "merge")
        ]
    },
    {
        id: "review-gate",
        category: "structure",
        name: "審核把關",
        summary: "先執行，再審核；不通過時停止，避免低品質結果繼續流轉。",
        structure: "執行 -> 審核",
        defaultTask: "請完成一份“新使用者引導流程優化建議”，並讓審核員檢查是否結構清晰、細節充分、可以執行。",
        capabilities: [
            "sequential",
            "review"
        ],
        maxNodeExecutions: 20,
        roles: [
            le("worker", "執行者", "完成主體產出", "你負責完成使用者任務的主體產出，注意結構清楚、細節充分、可以被審核。"),
            le("reviewer", "審核員", "按標準判斷是否通過", "你負責嚴格審核前序產出，只基於標準判斷是否通過，並指出具體問題。")
        ],
        stages: [
            _e("work", "roles", "完成產出", "完成第一版可審核結果。", [
                "worker"
            ]),
            Tt("review", "審核把關", "判斷產出是否達到可交付標準。", [
                "reviewer"
            ], "必須滿足使用者任務、結構清晰、關鍵細節充分、結論可執行。滿足則通過；否則不通過並說明缺口。")
        ],
        edges: [
            ye("work", "review")
        ]
    },
    {
        id: "review-loop",
        category: "structure",
        name: "循環審核",
        summary: "審核不通過就回到修改節點，直到通過或達到上限。",
        structure: "產出 -> 修改 -> 審核，不通過回修改",
        defaultTask: "請產出一篇面向新使用者介紹 Smart Team 編排功能的發布文案，審核不通過時根據反饋修改到可以發布。",
        capabilities: [
            "sequential",
            "review",
            "loop"
        ],
        maxNodeExecutions: 30,
        roles: [
            le("writer", "執行者", "產出並根據反饋修改", "你負責產出初稿，並在收到審核反饋後針對問題修改，不要重複已經通過的內容。"),
            le("reviewer", "審核員", "判斷是否需要繼續修改", "你負責檢查產出是否達到標準。請嚴格輸出審核結論和可執行修改意見。")
        ],
        stages: [
            _e("draft", "roles", "產出初稿", "先給出第一版可審核結果。", [
                "writer"
            ]),
            _e("revise", "roles", "修改完善", "根據審核反饋修正問題，輸出改進版本。", [
                "writer"
            ]),
            Tt("review", "審核把關", "判斷當前版本是否可以交付。", [
                "reviewer"
            ], "必須完整回應使用者任務，結構清楚，有足夠細節，並給出可執行結論。滿足則通過；否則不通過，並寫明下一輪必須修改什麼。")
        ],
        edges: [
            ye("draft", "revise"),
            ye("revise", "review"),
            ye("review", "revise", "fail")
        ]
    },
    {
        id: "product-review",
        category: "scenario",
        name: "產品方案評審",
        summary: "產品先拆方案，工程評估成本，審核員決定是否回爐。",
        structure: "產品拆解 -> 工程評估 -> 審核，不通過回產品",
        defaultTask: "請評審“為 Smart Team 增加內置編排範本”的產品方案，輸出使用者價值、實現成本、風險和上線建議。",
        capabilities: [
            "sequential",
            "review",
            "loop"
        ],
        maxNodeExecutions: 30,
        roles: [
            le("pm", "產品經理", "拆解使用者價值和方案邊界", "你是產品經理，負責把任務拆成使用者目標、核心價值、功能範圍、優先級和驗收標準。", [
                "產品"
            ]),
            le("engineer", "工程師", "評估實現路徑和成本風險", "你是工程師，負責評估技術路徑、實現成本、依賴、邊界情況和測試方案。", [
                "技術",
                "開發"
            ]),
            le("reviewer", "方案審核員", "判斷方案是否可推進", "你是方案審核員，負責檢查產品價值、工程成本、風險和上線建議是否完整。", [
                "審核"
            ])
        ],
        stages: [
            _e("product", "roles", "產品拆解", "定義使用者價值、範圍和成功標準。", [
                "pm"
            ]),
            _e("engineering", "roles", "工程評估", "評估實現方案、成本、風險和測試。", [
                "engineer"
            ]),
            Tt("review", "方案審核", "判斷方案是否可以進入執行。", [
                "reviewer"
            ], "必須包含使用者價值、實現成本、主要風險、測試方案和上線建議。缺少任何一項則不通過。")
        ],
        edges: [
            ye("product", "engineering"),
            ye("engineering", "review"),
            ye("review", "product", "fail")
        ]
    },
    {
        id: "content-production",
        category: "scenario",
        name: "內容創作審核",
        summary: "先定選題，再寫正文，編輯審核不通過則回到寫作。",
        structure: "選題 -> 寫作 -> 編輯審核，不通過回寫作",
        defaultTask: "請為 Smart Team 的編排範本功能創作一篇公眾號短文，從選題到正文再到編輯審核，直到可以發布。",
        capabilities: [
            "sequential",
            "review",
            "loop"
        ],
        maxNodeExecutions: 30,
        roles: [
            le("planner", "選題策劃", "確定角度、讀者和結構", "你是選題策劃，負責明確目標讀者、內容角度、標題方向、結構和關鍵資訊。"),
            le("writer", "寫手", "完成正文初稿和修改", "你是寫手，負責寫出自然、具體、能直接發布的正文，並根據編輯意見修改。"),
            le("editor", "編輯", "審核內容品質和發布條件", "你是編輯，負責檢查內容是否貼合讀者、結構是否清晰、細節是否充分、是否能發布。")
        ],
        stages: [
            _e("plan", "roles", "選題策劃", "確定讀者、角度、標題和結構。", [
                "planner"
            ]),
            _e("write", "roles", "正文寫作", "完成可以被編輯審核的正文。", [
                "writer"
            ]),
            Tt("edit", "編輯審核", "判斷內容是否可以發布。", [
                "editor"
            ], "必須符合目標讀者、結構清晰、有足夠細節、語氣自然、可以直接發布。不滿足則不通過並給出修改建議。")
        ],
        edges: [
            ye("plan", "write"),
            ye("write", "edit"),
            ye("edit", "write", "fail")
        ]
    },
    {
        id: "competitor-analysis",
        category: "scenario",
        name: "競品分析報告",
        summary: "多個視角並行分析競品，再匯總成策略建議。",
        structure: "並行分析 -> 報告匯總 -> 品質審核",
        defaultTask: "請分析三款團隊協作或 AI Agent 產品的編排能力，形成包含差異、機會和行動建議的競品分析報告。",
        capabilities: [
            "parallel",
            "merge",
            "review"
        ],
        maxNodeExecutions: 25,
        roles: [
            le("product", "產品分析師", "分析功能和定位差異", "你負責從產品定位、核心功能、使用者路徑和差異化角度分析競品。"),
            le("market", "市場分析師", "分析渠道、定價和傳播", "你負責從定價、渠道、傳播、增長和目標客群角度分析競品。"),
            le("strategy", "策略顧問", "提煉機會點和行動建議", "你負責從機會點、威脅、防守和進攻策略角度分析競品。"),
            le("reporter", "報告撰寫者", "匯總並形成報告", "你負責整合並行分析結果，輸出結構清晰、結論明確的競品分析報告。"),
            le("reviewer", "報告審核員", "審核報告是否完整可信", "你負責檢查報告是否覆蓋競品、差異、機會、風險和行動建議。")
        ],
        stages: [
            _e("parallel", "roles", "並行分析", "產品、市場、策略三個視角同時分析。", [
                "product",
                "market",
                "strategy"
            ]),
            _e("report", "roles", "報告匯總", "整合並行結果，形成報告。", [
                "reporter"
            ]),
            Tt("review", "報告審核", "判斷報告是否完整可信。", [
                "reviewer"
            ], "必須覆蓋競品定位、核心差異、機會點、主要風險和行動建議；結論需要有依據。缺少則不通過。")
        ],
        edges: [
            ye("parallel", "report"),
            ye("report", "review")
        ]
    }
];

