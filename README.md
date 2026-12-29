# ![Smart Team](public/team-48.png) Smart Team

**繁體中文** · [English](README.en.md)

**讓人和不同平台的智能體在同一個對話裡討論、接力和分工。** Smart Team 支援 ChatGPT、Claude、Gemini、Grok 和 DeepSeek。你可以私聊一位智能體，也可以把幾位加入群聊，讓後發言的成員接續前面的想法。

## 下載與安裝

[最新發布版本](https://github.com/Aenemu/Smart-Team/releases/latest) · 瀏覽器擴充套件 **1.5.18** · Windows 工具 **1.5**

| 檔案 | 使用方式 |
| --- | --- |
| [Smart-Team-Firefox-1.5.18.xpi](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Firefox-1.5.18.xpi) | 一般安裝。開啟 `about:addons`，點齒輪 →「從檔案安裝附加元件」，選擇下載的 XPI。 |
| [Smart-Team-Firefox-1.5.18.zip](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Firefox-1.5.18.zip) | 解壓後到 `about:debugging#/runtime/this-firefox` 暫時載入 manifest.json。此版未簽署，重啟後需重新載入。 |
| [Smart-Team-Chrome-1.5.18.zip](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Chrome-1.5.18.zip) | 解壓後到 `chrome://extensions` 開啟開發人員模式，選「載入未封裝項目」並指定解壓後的資料夾。 |
| [Smart-Team-1.5.exe](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-1.5.exe) | 選用的 Windows x64 工具，以 Rust 開發。用於本機 CLI、任務等待及管理文件副本。 |

更新前請先在「設定 → 備份與還原」下載加密備份，並另存重要任務文件。請保留原瀏覽器設定檔和擴充套件識別碼，避免先移除舊版。

## 開始對話

1. 在同一瀏覽器設定檔登入需要的智能體網站。網頁模式直接使用已登入的對話介面，無須 API 金鑰，仍受各平台的用量和帳戶限制。
2. 在「聯絡人」點選對象開始私聊，或建立群聊，在「成員 → 加入智能體」選擇網站。同一群聊每個網站限一位。
3. 直接傳送給全體，或輸入 `@名字` 指定回覆者。點群聊訊息的頭像可私聊，點名字可點名。
4. 在群聊設定調整回覆順序和循環輪數。成員可搶先、觀望、延後、讓先、讓渡或閉言。輪前詢問和多輪討論會增加網站請求。
5. 點左下角自己的頭像換圖，點名字改名。群暱稱留空時沿用個人名字。

## 任務與文件

啟動 Windows 工具並開啟「本機智能體控制」後，CLI 可指定發布者、分配任務，等待首份成果、指定成員或整輪結束。詳見 [Windows 使用說明](windows/README.md)。

智能體以標記提交的文件正文存為本機 Markdown，群聊只顯示檔案按鈕和公開附言。從成員或聯絡人資料開啟「查看任務文件」可下載及刪除。刪除全部只影響目前對話及對應的 EXE 副本。刪除後保留「文件已刪除」和公開附言。自行下載的檔案與來源網站的對話不受影響。

## 資料與權限

- **群聊內容會傳送到參與的第三方網站。** 點名決定本輪由誰回答，群內訊息可能成為後續對話的上下文。請避免輸入敏感資料。
- 自動傳送會覆蓋內嵌網頁輸入框中的草稿。網站改版、登入狀態和使用額度都可能影響收發。
- 對話與設定使用瀏覽器本機儲存。備份可能含智能體備忘錄和已儲存的金鑰，請妥善保管。頭像、獨立任務文件及未送出的草稿不隨群聊備份移轉。
- 擴充套件會存取五個智能體網站及剪貼簿，並為其內嵌頁面調整框架回應標頭。本機控制預設關閉，啟用後可連線至 127.0.0.1 的 19305 連接埠。詳見 [權限清單](public/manifest.json) 和 [使用說明](public/使用說明.txt)。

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
| 輪前排序與循環 | [replyOrder.js](src/background/replyOrder.js) |
| 閉言、讓渡、備忘錄 | [privateNotes.js](src/background/privateNotes.js) |
| 提示詞、點名和接力 | [exchange.js](src/background/exchange.js)、[promptBuilder.js](src/background/promptBuilder.js) |
| 網站回覆解析 | [網站介面](src/content/sites)、[replyObserver.js](src/content/replyObserver.js) |
| 傳送、防重試 | [webComposer.js](src/content/webComposer.js)、[promptDeliveryRetry.ts](src/background/promptDeliveryRetry.ts) |
| 群聊資料和設定 | [store.js](src/group/store.js)、[types.ts](src/group/types.ts) |

## 來源與限制

[建置清單](entries.json) 控制四個入口的載入順序。每個 TypeScript 檔案有自己的作用域，使用具名匯入。清單中的 inputs 連接外部 JavaScript 函式，exports 將指定函式提供給同一入口的其他程式。內容腳本在瀏覽器內單檔執行。一般開發只需修改 src 或 public，請勿直接修改 dist。

TypeScript 部分從 OpenTeam 1.0.3 移植並保留 Smart Team 的客製行為。其餘 JavaScript 包含 Smart Team 新功能和從舊發行版整理出的程式。部分區域變數仍沿用簡短名稱。這份專案沒有完整還原所有原始 TypeScript 型別、註解或上游的 Vite 工具鏈。

vendor 內保留上游發行版所用的第三方程式庫，分別用於 AI SDK、Markdown 和 X6 圖形編輯。Windows 輔助程式獨立放在 windows 目錄，沒有納入瀏覽器建置流程。


## 授權

Required Notice: Copyright (c) 2026 OpenTeam contributors.

依 [PolyForm Noncommercial License 1.0.0](LICENSE) 提供，僅限授權條款所允許的非商業用途。
