using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Program {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool SetDllDirectory(string path);
 [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
 static string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ResumeAgentUIPrototype","v1");
 static void Extract(string resource,string path){using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))using(var f=File.Create(path))s.CopyTo(f);}
 [STAThread] static void Main(){try{
 SetProcessDpiAwarenessContext(new IntPtr(-4));
 Directory.CreateDirectory(home); foreach(var n in new[]{"Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"}) {var target=Path.Combine(home,n); if(!File.Exists(target)) Extract(n,target);}
 string zip=Path.Combine(home,"web.zip"), web=Path.Combine(home,"web"); if(!Directory.Exists(web)){Extract("web.zip",zip); ZipFile.ExtractToDirectory(zip,web);}
 SetDllDirectory(home); AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{var p=Path.Combine(home,new AssemblyName(e.Name).Name+".dll");return File.Exists(p)?Assembly.LoadFrom(p):null;};
 Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Run(web);
 }catch(Exception e){MessageBox.Show("预览启动失败："+e.Message,"界面预览");}}
 static void Run(string web){Application.Run(new PreviewForm(web));}
}
class PreviewForm:Form {
 WebView2 view=new WebView2(); string web;
 public PreviewForm(string path){web=path; Text="Resume Agent — 界面预览"; Width=1280;Height=850;StartPosition=FormStartPosition.CenterScreen;view.Dock=DockStyle.Fill;Controls.Add(view); Shown+=Init;}
 async void Init(object sender,EventArgs args){try{var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ResumeAgentUIPrototype","browser")); await view.EnsureCoreWebView2Async(env); view.CoreWebView2.SetVirtualHostNameToFolderMapping("resume-preview.local",web,CoreWebView2HostResourceAccessKind.DenyCors);view.CoreWebView2.Navigate("https://resume-preview.local/index.html");}catch(Exception e){MessageBox.Show("WebView2 初始化失败："+e.Message);}}
}

