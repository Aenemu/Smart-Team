# ![雙人圖示](shared/team-48.png) Smart Team

**採用 [OpenTeam UI](https://github.com/afumu/openteam)。** 本專案是非官方繁體中文衍生版本，基於 [afumu/openteam v1.0.3](https://github.com/afumu/openteam/releases/tag/v1.0.3) 的發行檔修改。支援 Firefox 與 Chrome 桌面版。

與 ChatGPT、Claude、Gemini 和 Grok 等一起聊天。直接傳送給全體，或用 `@名字` 指定成員。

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
- 擴充套件使用網站、剪貼簿及本機儲存等權限，並為四站的內嵌頁面調整框架回應標頭。詳見 [使用說明](shared/使用說明.txt) 及 [設定檔](shared/manifest.json)。
- 本機控制為選用功能，預設關閉。此版本未附本機守護程式。網站改版、登入狀態與使用額度可能影響收發。

## 建置和測試

使用 Node.js 24，無須安裝 npm 相依套件。

```sh
node build.cjs
node verify.mjs
```

輸出在 `dist/Chrome` 和 `dist/Firefox`。請勿直接載入 `shared`。測試使用模擬頁面，不會傳送真實訊息。此專案以編譯產物和本版修改腳本建置，完整上游 TypeScript 原始碼請參閱原專案。

## 授權

Required Notice: Copyright (c) 2026 OpenTeam contributors.

依 [PolyForm Noncommercial License 1.0.0](LICENSE) 提供，僅限授權條款所允許的非商業用途。
