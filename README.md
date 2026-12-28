# ![雙人圖示](public/team-48.png) Smart Team

**採用 [OpenTeam UI](https://github.com/afumu/openteam)。** 本專案是非官方繁體中文衍生版本，基於 [afumu/openteam v1.0.3](https://github.com/afumu/openteam/releases/tag/v1.0.3) 的 TypeScript 原始碼和 Smart Team 1.2.9 客製程式開發。支援 Firefox 與 Chrome 桌面版。

## 專案目標

Smart Team 希望讓人與不同平台的智能體，像群聊裡的夥伴一樣自然交流。你可以和 ChatGPT、Claude、Gemini、Grok 等一起聊天，讓它們接續彼此的想法、提出不同觀點，或分工完成一項任務，省去在各個對話視窗之間來回轉貼的麻煩。

## 無需 API，直接使用現有帳戶
Smart Team 透過瀏覽器與各智能體的官方網頁互動，沿用你已登入的帳戶及現有訂閱權益。
- 無需 API Key，省去繁瑣的開發者配置。
- 無額外 API 費用，可使用免費或已訂閱的帳戶。
- 保留原有對話，可隨時回到官方網頁繼續交流。
- 本機運行，無需部署額外的中轉伺服器。
各平台的使用額度、功能及限制仍取決於原有帳戶。訊息會傳送至參與群聊的第三方 AI 服務。

## 群聊使用方式

直接傳送訊息給全體，或用 `@名字` 指定成員回覆。

從 1.1.2 起，新群聊預設開啟「隨機順序回覆」和「補充回合」，既有群聊保留原設定。每位成員各自抽號，同號一起回答。首輪結束後，每位完成回覆的成員各有 50% 機率參與一次補充回合。可在左側群聊旁的「⋯」→「群聊設定」分別關閉。

## 安裝

在 [Releases](../../releases) 下載對應瀏覽器的安裝包。Smart Team 沿用 OpenTeam 的擴充套件識別碼，更新前請先備份群聊。

1. 解壓對應瀏覽器的 ZIP，或按下方步驟建置。
2. Firefox 在 `about:debugging#/runtime/this-firefox` 選「載入暫時附加元件」，開啟 Firefox 資料夾的 `manifest.json`。此版本未簽署，重啟 Firefox 後需重新載入。
3. Chrome 在 `chrome://extensions` 開啟開發人員模式，選「載入未封裝項目」，選取 Chrome 資料夾。
4. 登入需要的網站，開啟 Smart Team 並建立群聊，從「成員」加入智能體。建議先用一個網站測試收發。

## Windows 本機控制（選用）

一般群聊只需擴充套件。若要用 CLI，請下載完整包，安裝 Node.js 24 後執行 Windows 資料夾內的 Smart-Team-Tray.exe，在擴充套件設定開啟「本機智能體控制」。詳見 [Windows 使用說明](windows/README.md)。

## 資料與權限

- 群內訊息可能傳到多個外部服務。點名只決定誰回答，先前的群內訊息可能成為之後的上下文。
- **自動傳送會覆蓋內嵌網頁輸入框的草稿。** 請先保存想保留的內容。補充回合會增加網站請求。
- 擴充套件使用網站、剪貼簿及本機儲存等權限，並為四站的內嵌頁面調整框架回應標頭。詳見 [使用說明](public/使用說明.txt) 及 [設定檔](public/manifest.json)。
- 本機控制為選用功能，預設關閉。此版本未附本機守護程式。網站改版、登入狀態與使用額度可能影響收發。

## 建置和測試

使用 Node.js 24，無須安裝 npm 相依套件。

```sh
node build.cjs
node verify.mjs
```

輸出在 `dist/Chrome` 和 `dist/Firefox`。修改完成後重新建置，再從對應目錄載入擴充套件。測試使用模擬資料，不會傳送真實訊息。使用 Node.js 24 的內建 TypeScript 轉譯器時，可能顯示 ExperimentalWarning。

## 原始碼導覽

| 想修改的功能 | 優先查看 |
|---|---|
| 輸入框、Enter 和 @ 選單 | [composerView.ts](src/teamPage/composerView.ts) |
| 點名和廣播規則 | [mentionParser.ts](src/group/mentionParser.ts) |
| 成員原始視窗與焦點 | [iframeHost.ts](src/teamPage/iframeHost.ts)、[composerFocus.js](src/teamPage/composerFocus.js) |
| 群聊介面、捲動位置 | [messagesView.js](src/teamPage/messagesView.js)、[team.html](public/team.html)、[team.css](public/team.css) |
| 隨機順序與補充 | [replyOrder.js](src/background/replyOrder.js) |
| 閉言、讓渡、備忘錄 | [privateNotes.js](src/background/privateNotes.js) |
| 提示詞、點名和接力 | [exchange.js](src/background/exchange.js)、[promptBuilder.js](src/background/promptBuilder.js) |
| 網站回覆解析 | [網站介面](src/content/sites)、[replyObserver.js](src/content/replyObserver.js) |
| 傳送、防重試 | [webComposer.js](src/content/webComposer.js)、[promptDeliveryRetry.ts](src/background/promptDeliveryRetry.ts) |
| 群聊資料和設定 | [store.js](src/group/store.js)、[types.ts](src/group/types.ts) |

## 來源與限制

[建置清單](entries.json) 控制四個入口的載入順序。每個 TypeScript 檔案有自己的作用域，使用具名匯入。清單中的 inputs 連接外部 JavaScript 函式，exports 將指定函式提供給同一入口的其他程式。內容腳本在瀏覽器內單檔執行。一般開發只需修改 src 或 public，請勿直接修改 dist。

TypeScript 部分從 OpenTeam 1.0.3 移植並保留 Smart Team 的客製行為。其餘 JavaScript 包含 Smart Team 新功能和從舊發行版整理出的程式。部分區域變數仍沿用簡短名稱。這份專案沒有完整還原所有原始 TypeScript 型別、註解或上游的 Vite 工具鏈。

vendor 內保留上游發行版所用的第三方程式庫，分別用於 AI SDK、Markdown 和 X6 圖形編輯。專案不再讀取舊版 OpenTeam 的應用程式封裝或套用壓縮碼補丁。Windows 輔助程式獨立放在 windows 目錄，沒有納入瀏覽器建置流程。


## 授權

Required Notice: Copyright (c) 2026 OpenTeam contributors.

依 [PolyForm Noncommercial License 1.0.0](LICENSE) 提供，僅限授權條款所允許的非商業用途。
