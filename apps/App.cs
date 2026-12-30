using System;
using System.IO;
using System.Text;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("갓생멍")]
[assembly: AssemblyProduct("갓생멍")]
[assembly: AssemblyVersion("1.0.0.0")]
internal static class Program {
    static string title = "갓생멍";
    static string target = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Godsaengmung");
    static string sdk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
        @"Microsoft Office\root\Office16\ADDINS\Microsoft Power Query for Excel Integrated\bin");
    public static bool testing;
    public static string log;
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr LoadLibraryW(string path);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [STAThread] static void Main(string[] args) {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        testing = args.Length==1 && args[0]=="--self-test";
        if(testing) {
            target=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-profile");
            log=Path.Combine(target,"check.txt");
        }
        try {
            Directory.CreateDirectory(target);
            string exe=Path.Combine(target,"Godsaengmung.exe");
            if(testing) File.WriteAllText(log,"starting\n");
            if(!testing && !String.Equals(Application.ExecutablePath,exe,StringComparison.OrdinalIgnoreCase)){
                DialogResult r=MessageBox.Show("현재 사용자 계정에 갓생멍을 설치하고 시작 메뉴에 추가할까요?\n\n예    설치 후 실행\n아니요    설치 없이 실행\n취소    닫기\n\n퀴즈와 기록은 이 PC에 저장돼요.",title, MessageBoxButtons.YesNoCancel,MessageBoxIcon.Question);
                if(r==DialogResult.Cancel)return;
                if(r==DialogResult.Yes) {
                    File.Copy(Application.ExecutablePath,exe,true);
                    dynamic wsh=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                    dynamic shortcut=wsh.CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),title+".lnk"));
                    shortcut.TargetPath=exe;
                    shortcut.WorkingDirectory=target;
                    shortcut.Description="갓생멍 · 매일 1분 컴공 챌린지";
                    shortcut.IconLocation=exe+",0";
                    shortcut.Save();
                    Process.Start(exe);
                    return;
                }
            }
            string page=Path.Combine(target,"index.html");
            using(Stream content=Assembly.GetExecutingAssembly().GetManifestResourceStream("Quiz")){
                using(FileStream f=File.Create(page)) content.CopyTo(f);
            }
            string url=new Uri(page).AbsoluteUri;
            if(File.Exists(Path.Combine(sdk,"Microsoft.Web.WebView2.WinForms.dll")) &&
               File.Exists(Path.Combine(sdk,"Microsoft.Web.WebView2.Core.dll")) &&
               LoadLibraryW(Path.Combine(sdk,"WebView2Loader.dll"))!=IntPtr.Zero) {
                AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
                    string n=new AssemblyName(e.Name).Name;
                    return n=="Microsoft.Web.WebView2.Core" || n=="Microsoft.Web.WebView2.WinForms"
                        ? Assembly.LoadFrom(Path.Combine(sdk,n+".dll")) : null;
                };
                try { RunWindow(url); return; }
                catch(Exception ex){if(testing) throw; Debug.WriteLine(ex);}
            }
            BrowserWindow(url);
        } catch(Exception ex){
            if(testing){File.AppendAllText(log,ex.ToString());Environment.ExitCode=1;}
            else MessageBox.Show("갓생멍을 열 수 없어요.\n"+ex.Message,title);
        }
    }
    static void BrowserWindow(string url){
        if(testing)throw new Exception("Native host not available");
        foreach(string path in new [] {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),@"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Google\Chrome\Application\chrome.exe")
        }) {
            if(!File.Exists(path))continue;
            Process.Start(path,"--app=\""+url+"\" --no-first-run --user-data-dir=\""+Path.Combine(target,"WindowData")+"\" --window-size=1050,840");
            return;
        }
        throw new Exception("Microsoft Edge 또는 Chrome이 필요합니다.");
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void RunWindow(string url){
        Form app = new Form {Text=title, Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            MinimumSize=new Size(360,540), StartPosition=FormStartPosition.CenterScreen,
            Size=new Size(Math.Min(1160, Screen.PrimaryScreen.WorkingArea.Width),Math.Min(900, Screen.PrimaryScreen.WorkingArea.Height))};
        if(testing){app.ShowInTaskbar=false;app.Opacity=0;app.Location=new Point(-4000,-4000);app.StartPosition=FormStartPosition.Manual;}
        WebView2 view = new WebView2 {Dock=DockStyle.Fill,DefaultBackgroundColor=Color.FromArgb(245,248,246)};
        app.Controls.Add(view);
        app.Shown+=async delegate {
            try {
                var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(target,"WebViewData"),null);
                await view.EnsureCoreWebView2Async(env);
                var core=view.CoreWebView2;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.IsStatusBarEnabled=false;
                core.Settings.IsPasswordAutosaveEnabled=false;
                core.Settings.IsGeneralAutofillEnabled=false;
                core.NavigationStarting+=(s,e)=>{if(e.Uri.Split('#')[0]!=url)e.Cancel=true;};
                core.NewWindowRequested+=(s,e)=>{
                    e.Handled=true;
                    if(e.Uri=="https://www.instagram.com/godsaeng.dog.ai/")Process.Start(e.Uri);
                };
                if(testing) core.NavigationCompleted+=async (s,e)=>{
                    try {
                        File.AppendAllText(log,"Navigation: "+e.IsSuccess+" "+e.WebErrorStatus+"\n");
                        if(!e.IsSuccess)throw new Exception("navigation failed");
                        await Task.Delay(500);
                        string result=await core.ExecuteScriptAsync(@"(()=>{if(questions.length!==19||!crypto.subtle||$('account').hidden)return false;
                          $('account').click(); if(!$('accountDialog').open)return false;
                          $('guest').click(); document.querySelector('.opt').click();
                          return !!localStorage.getItem(KEY)&&selection===0&&$('solved').textContent==='1'})()");
                        File.AppendAllText(log,result=="true"?"PASS offline quiz, guest, login UI and persistence":"FAIL "+result);
                        Environment.ExitCode=result=="true"?0:2;
                    }catch(Exception ex){File.AppendAllText(log,ex.ToString());Environment.ExitCode=3;}
                    app.Close();
                };
                core.Navigate(url);
            }catch(Exception ex){
                if(testing){File.AppendAllText(log,ex.ToString());Environment.ExitCode=4;}
                else {try {BrowserWindow(url);}catch(Exception err){MessageBox.Show(err.Message,title);}}
                app.Close();
            }
        };
        Application.Run(app);
    }
}
