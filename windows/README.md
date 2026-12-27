# Smart Team 1.1.2 · Windows 本機控制

一般聊天只需瀏覽器擴充套件。這個選用的通知區工具讓本機 CLI 連接擴充套件，不需要掛著命令列視窗。採用 OpenTeam CLI 與 daemon，沿用其指令及通訊協定。

## 初次啟動

1. 在 Windows 11 x64 安裝 [Node.js 24 x64](https://nodejs.org/) 到預設位置（Program Files 下的 nodejs）。先退出佔用 19305 的舊服務。
2. 完整解壓縮到自己的資料夾，保留 EXE 和三個 .mjs 在同一層。EXE 未簽章，請確認來源，勿執行來路不明的副本。
3. 雙擊 Smart-Team-Tray.exe。在瀏覽器開啟 Smart Team，點齒輪開啟「本機智能體控制」。一次只連一個瀏覽器。
4. 雙擊通知區的藍色雙人圖示，確認顯示「已連線」。若仍在等待，保持群聊頁開啟，確認設定後右鍵選「重新啟動」。
5. 在這個資料夾開啟 PowerShell，執行下列指令檢查狀態及列出群聊。

~~~powershell
node .\openteamcli.mjs doctor
node .\openteamcli.mjs chat list
~~~

右鍵選「停止並退出」可結束服務。此工具不會設定開機自啟。服務監聽 127.0.0.1 的 19305 連接埠，會使用家目錄中的 .openteam/control-token。請勿分享權杖。能使用該權杖的本機程式可以讀取群聊及發送訊息，只在信任的電腦上開啟控制，用完請關閉。

## 從原始碼編譯

在原始碼 windows 資料夾開啟 PowerShell，使用 .NET Framework 4.x 編譯器。

~~~powershell
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /r:System.Windows.Forms.dll /r:System.Drawing.dll /win32icon:Smart-Team.ico /out:Smart-Team-Tray.exe SmartTeamTray.cs
~~~

Required Notice: Copyright (c) 2026 OpenTeam contributors.
依 PolyForm Noncommercial License 1.0.0 提供。來源 https://github.com/afumu/openteam
