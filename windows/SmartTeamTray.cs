using System;
using System.Windows.Forms;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Threading;
[assembly:System.Reflection.AssemblyVersion("1.3.1.0")]
[assembly:System.Reflection.AssemblyProduct("Smart Team")]
class SmartTeamTray : ApplicationContext {
 const string title="Smart Team";
 static readonly string root=AppDomain.CurrentDomain.BaseDirectory;
 static readonly string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
 NotifyIcon icon=new NotifyIcon();
 System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 Process proc;
 volatile string status;
 ToolStripMenuItem info;
 void Stop(){
  if(proc==null)return;
  if(!proc.HasExited){
   try{proc.StandardInput.Close();}catch(IOException){}
   if(!proc.WaitForExit(3000) && !proc.HasExited)proc.Kill();
  }
  proc.Dispose();proc=null;
 }
 void Start(){
  if(!File.Exists(node))throw new Exception("請先從 nodejs.org 安裝 Node.js 24 x64 至預設位置。");
  foreach(var name in new[]{"tray.mjs","openteam-daemon.mjs"})
    if(!File.Exists(Path.Combine(root,name)))throw new Exception("缺少 "+name+"，請完整解壓縮。");
  status="正在啟動";
  var start=new ProcessStartInfo(node,"tray.mjs"){
   WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true
  };
  proc=Process.Start(start);
  proc.OutputDataReceived+=(sender,e)=>{
   if(sender!=proc)return;
   if(e.Data=="ready")status="已連線";
   if(e.Data=="waiting")status="等待擴充套件連線";
  };
  proc.BeginOutputReadLine();
 }
 void Check(object sender,EventArgs args){
  if(proc!=null && proc.HasExited){
   int code=proc.ExitCode; Stop();
   status=code==23?"19305 使用中，請關閉舊服務後重新啟動":code==0?"服務已停止":"啟動失敗，請檢查 Node.js 及同目錄檔案";
   icon.ShowBalloonTip(4500,title,status,ToolTipIcon.Warning);
  }
  info.Text=status;
  icon.Text=title+" · "+status.Substring(0,Math.Min(45,status.Length));
 }
 void Show(object o,EventArgs a){Check(o,a);MessageBox.Show(status+"\r\n127.0.0.1:19305",title);}
 void Restart(object o,EventArgs a){try{Stop();Start();}catch(Exception e){status=e.Message;} Check(o,a);}
 SmartTeamTray(){
  var menu=new ContextMenuStrip();
  menu.Font=SystemFonts.MenuFont;
  menu.ShowImageMargin=false;
  menu.ShowCheckMargin=false;
  menu.RenderMode=ToolStripRenderMode.System;
  info=new ToolStripMenuItem();info.Enabled=true;info.Click+=Show;menu.Items.Add(info);
  menu.Items.Add("查看狀態",null,Show);
  menu.Items.Add("重新啟動",null,Restart);
  menu.Items.Add("停止並退出",null,delegate{ExitThread();});
  foreach(ToolStripItem item in menu.Items)item.Padding=new Padding(6,4,6,4);
  icon.ContextMenuStrip=menu;
  icon.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);icon.DoubleClick+=Show;
  Start();icon.Visible=true;Check(null,null);
  timer.Interval=1500;timer.Tick+=Check;timer.Start();
 }
 protected override void ExitThreadCore(){
  timer.Stop();icon.Visible=false;icon.ContextMenuStrip.Dispose();icon.Dispose();Stop();base.ExitThreadCore();
 }
 [STAThread] static int Main(){
  bool first;
  using(var guard=new Mutex(true,@"Local\SmartTeamPublicTray",out first)){
   if(!first){MessageBox.Show("Smart Team 已在通知區執行。",title);return 0;}
   try{Application.EnableVisualStyles();Application.Run(new SmartTeamTray());}
   catch(Exception e){MessageBox.Show(e.Message,title);return 1;}
  }
  return 0;
 }
}
