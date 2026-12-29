# Smart Team 1.5.14 · Windows 本機控制

瀏覽器擴充套件可獨立群聊。若要讓本機智能體查詢群聊或發布任務，在 Windows 11 x64 上使用 Smart-Team-1.5.14.exe。系統匣、命令列、HTTP 和 WebSocket 服務均由 Rust 實作。執行時無須 Node.js、.NET 或外部腳本。

## 使用

1. 在舊版圖示按右鍵，選「停止並退出」。請先等正在處理的任務完成。請只執行來源可信的 EXE，本機編譯版本沒有數位簽章。
2. 雙擊新版 EXE。在瀏覽器開啟 Smart Team，點齒輪開啟「本機智能體控制」。同時只連一個瀏覽器設定檔，新連線會取代舊連線。
3. 雙擊系統匣圖示查看連線狀態。右上角 × 僅關閉狀態視窗。右鍵選單可重新啟動或停止並退出。
4. 換電腦時，瀏覽器仍需安裝擴充套件並登入各網站。EXE 不含聊天記錄或設定，資料請透過擴充套件的備份功能移轉。

服務僅監聽 127.0.0.1，預設連接埠 19305。沿用使用者家目錄的 .openteam/control-token。請勿分享權杖，持有權杖的本機程式可以讀取群聊及傳送訊息。用完請關閉本機控制。舊的 mio-mail 佇列不會自動重送。新版不會自動移除舊版快取。

## PowerShell

從 EXE 所在資料夾執行。透過管線接收 JSON 可以讓 PowerShell 等待圖形應用程式完成。

~~~powershell
$exe = '.\Smart-Team-1.5.14.exe'
& $exe help | Out-String
& $exe daemon status | ConvertFrom-Json
& $exe doctor | ConvertFrom-Json
& $exe chat list | ConvertFrom-Json
& $exe chat get --chat 群聊ID | ConvertFrom-Json
~~~

發送前請核對群聊和成員 ID。以下範例會實際發送，請先替換所有代稱。省略 --publisher-id 時沿用擴充套件的預設身分。可將 --target all 改為 --target role:成員ID 或 --target name:成員名稱。

~~~powershell
& $exe task post --chat 群聊ID --publisher-id 發布者ID --target all --content '測試' --request-id demo-001 | ConvertFrom-Json
& $exe task read --chat 群聊ID --message 訊息ID | ConvertFrom-Json
~~~

同群重試同一任務時沿用 --request-id，新任務請換新識別碼。逾時時請先核對原群聊，避免重複發送。控制命令與任務識別碼分開處理，遲到的回覆不會交給下一個命令。

## 開發

使用 Rust stable（x86_64-pc-windows-msvc）、Visual Studio C++ 建置工具及 Windows SDK。從 windows 目錄執行 .\build.ps1。Cargo.lock 鎖定依賴，建置指令會靜態連結 C 執行環境。也可使用 --headless 啟動無系統匣的背景服務。

以下整合測試使用 Node.js 24 作為模擬擴充套件，測試用暫存目錄及隨機本機連接埠與正式環境隔離。

~~~powershell
node check-rust.mjs .\Smart-Team-1.5.14.exe
node check-rust.mjs .\Smart-Team-1.5.14.exe --tray
~~~

沿用 OpenTeam 控制協定。Required Notice: Copyright (c) 2026 OpenTeam contributors.
依 PolyForm Noncommercial License 1.0.0 提供。來源 https://github.com/afumu/openteam


## 任務回報與存檔

搭配瀏覽器擴充套件 1.4.3。發任務時加 --wait 就能直接取得 data.reports，內含每份文件的 roleName、text、localPath。預設直接傳回任務 ID，背景服務另行等候回覆。若看到 timedOut，請用 task read 或 task wait 查詢同一任務，不要重送。每次等候最多 4 分鐘，背景自動收集最多 15 次。若關閉 EXE 或連線中斷，重連後可以用 task read 補存。

~~~powershell
& $exe task post --chat 群聊ID --publisher-id 發布者ID --content '請整理本週內容，使用任務回報標記。' --request-id weekly-01 --wait | ConvertFrom-Json
~~~

新文件採用 Markdown (.md)，舊版 TXT 仍可使用。檔案以 UTF-8 純文字保存到 %USERPROFILE%\.openteam\Reports，按文件 ID 命名。同一份再次讀取不會覆蓋本機修改。若沒有檔案，請檢查 reports 的 error、saveError 或 daemon logs。這些文件 為明文，請自行管理保留期限。只有發起控制命令的程式或持有控制權杖的本機程式可透過控制介面讀取。外部對話視窗仍可看到該智能體自行生成的文字。EXE 不會自動把文件送入另一個 ChatGPT 對話。

## 等待和續等

一般 --wait 仍等全員結束，單次預設四分鐘。新增的等待選項可直接用於 task post 或 task wait，不必再加 --wait。--until 只決定等誰交件，--target 才決定任務送給誰。

- --until first 取得第一份未讀文件 後返回。若同一時間有多份，使用 data.cursor 接著取下一份。
- --until name:Claude 或 --until role:成員ID 只等該成員的任務文件。發送前會核對成員，重名請改用 ID。
- --follow 每份交件輸出一行 JSON，自動續等至任務結束。搭配 task post 時第一行含任務 ID。可搭配指定成員。
- --forever 取消 CLI 的總等待時限。--follow 已預設無總時限，其他新增模式預設四分鐘。--timeout 毫秒 可設總時限，不能和 --forever 同用。
- --after 只用於 task wait，傳入上次 data.cursor。它記錄已讀文件，兩人同時交件或先開始後交件也能分開取回。不要自行修改進度字串。
- data.waitState 為 report 表示收到文件，timeout 表示尚未等到，complete 表示完成，no-report 表示整輪結束仍無符合的文件，interrupted 表示任務被中斷。成員一般發言不算任務文件。data.complete 為 true 時，這次等待範圍內已無後續文件。
- 切換瀏覽器或連線中斷會停止等待。確認連回原群後，用回傳的 resume 或手上最後一次進度執行 task wait，切勿再發 task post。CLI 程序若已退出，無法自行喚醒 Codex。背景存檔仍依原來的時間上限運作。

~~~powershell
$exe = '.\Smart-Team-1.5.14.exe'
$first = & $exe task post --chat 群聊ID --publisher-id 發布者ID --content '請分別交一份 Markdown 報告' --until first --forever | ConvertFrom-Json
$first.data.reports
if ($first.data.cursor -and !$first.data.complete) {
    & $exe task wait --chat 群聊ID --message $first.data.messageId --after $first.data.cursor --follow | ForEach-Object { $_ | ConvertFrom-Json }
}
~~~
