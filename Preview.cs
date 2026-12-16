using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;
class Preview {
 [STAThread] static void Main() {
  string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"web"));
  string edge=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),@"Microsoft\Edge\Application\msedge.exe");
  if(!File.Exists(Path.Combine(root,"index.html")) || !File.Exists(edge)){MessageBox.Show("缺少预览文件或 Microsoft Edge。","界面预览");return;}
  var socket=new TcpListener(IPAddress.Loopback,0); socket.Start(); int port=((IPEndPoint)socket.LocalEndpoint).Port; socket.Stop();
  var listener=new HttpListener(); listener.Prefixes.Add("http://127.0.0.1:"+port+"/"); listener.Start();
  string url="http://127.0.0.1:"+port+"/";
  var thread=new Thread(()=>{while(listener.IsListening){ try {var ctx=listener.GetContext(); ThreadPool.QueueUserWorkItem(_=>Serve(ctx,root));}catch{break;} }}); thread.IsBackground=true; thread.Start();
  string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ResumeAgentPreview");
  Process.Start(new ProcessStartInfo(edge,"--app="+url+" --user-data-dir=\""+profile+"\"") {UseShellExecute=false});
  Application.Run(new PreviewContext(listener));
 }
 static void Serve(HttpListenerContext c,string root){try{string rel=Uri.UnescapeDataString(c.Request.Url.AbsolutePath).TrimStart('/').Replace('/',Path.DirectorySeparatorChar); if(rel=="")rel="index.html"; string p=Path.GetFullPath(Path.Combine(root,rel)); if(!p.StartsWith(root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!File.Exists(p)){c.Response.StatusCode=404;}else{string ext=Path.GetExtension(p).ToLowerInvariant(); c.Response.ContentType=ext==".html"?"text/html; charset=utf-8":ext==".js"?"text/javascript; charset=utf-8":ext==".css"?"text/css; charset=utf-8":ext==".svg"?"image/svg+xml":ext==".png"?"image/png":ext==".woff2"?"font/woff2":"application/octet-stream"; var b=File.ReadAllBytes(p); c.Response.OutputStream.Write(b,0,b.Length);}}catch{}finally{c.Response.Close();}}
}
class PreviewContext:ApplicationContext { NotifyIcon icon; HttpListener server; public PreviewContext(HttpListener s){server=s; icon=new NotifyIcon(); icon.Icon=System.Drawing.SystemIcons.Application; icon.Text="简历界面预览（右键退出）"; var menu=new ContextMenu(); menu.MenuItems.Add("退出预览",(a,b)=>ExitThread()); icon.ContextMenu=menu; icon.Visible=true;} protected override void ExitThreadCore(){icon.Visible=false;icon.Dispose();server.Stop();base.ExitThreadCore();}}
