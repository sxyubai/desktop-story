using System;
using System.Collections.Generic;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("星茫桌面引擎")]
[assembly: AssemblyProduct("星茫桌面引擎")]

static class Program {
    internal static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    internal static readonly string Tools = Path.Combine(Root, @"film\tools");
    internal static readonly string Runtime = Path.Combine(Tools, @"bin\Xingmang");
    internal static bool Check, Source;
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
    static extern bool SetDllDirectory(string path);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    [STAThread]
    static int Main(string[] args) {
        Check = Array.IndexOf(args, "--check") >= 0;
        Source = Array.IndexOf(args, "--source") >= 0;
        AppDomain.CurrentDomain.AssemblyResolve += (sender,e) => {
            string name = new AssemblyName(e.Name).Name;
            if (name != "Microsoft.Web.WebView2.WinForms" && name != "Microsoft.Web.WebView2.Core") return null;
            return Assembly.LoadFrom(Path.Combine(Runtime,name+".dll"));
        };
        SetDllDirectory(Runtime);
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        System.Threading.Mutex mutex = new System.Threading.Mutex(false, "Local\\XingmangDesktopStudio"+(Check?"Check":""));
        try {
            bool first;
            try { first = mutex.WaitOne(0); } catch (System.Threading.AbandonedMutexException) { first = true; }
            if (!first) { if(!Check) MessageBox.Show("星茫桌面引擎已在运行，请切回原窗口。"); return 2; }
            return Run();
        } catch (Exception e) {
            Report(e.ToString()); return 1;
        } finally { mutex.Dispose(); }
    }
    static int Run() {
        using(var shell = new Workspace()) { Application.Run(shell); return shell.Result; }
    }
    internal static void Report(string error) {
        string path = Path.Combine(Root, @"film\out\studio", Check ? "workbench-check.log":"workbench.log");
        try {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            File.AppendAllText(path, error + Environment.NewLine, Encoding.UTF8);
        } catch (IOException) {}
        if (!Check) MessageBox.Show("工作台未能正常运行。\n"+error.Split('\n')[0]+"\n详情见 "+path,"星茫桌面引擎");
    }
}

// Every stage is its own WebView. Chromium therefore captures the stage and nothing else.
class Workspace : Form {
    internal int Result = 1;
    readonly string profile = Path.Combine(Path.GetTempPath(), "Xingmang-"+Guid.NewGuid().ToString("N"));
    readonly Dictionary<string, WebView2> stages = new Dictionary<string,WebView2>();
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    WebView2 panel;
    CoreWebView2Environment env;
    Process engine;
    bool closing, ready;
    Label opening;

    public Workspace() {
        Text = "星茫桌面引擎";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.FromArgb(18,20,25);
        MinimumSize = new Size(950,600);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1366,768);
        if (Program.Check) {
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-24000, -24000);
            ShowInTaskbar = false;
        } else WindowState = FormWindowState.Maximized;
        opening = new Label { Dock=DockStyle.Fill, Text="星茫   /   正在打开工作台 …",
            ForeColor=Color.FromArgb(213,222,250), Font=new Font("Microsoft YaHei UI",14),
            TextAlign=ContentAlignment.MiddleCenter };
        Controls.Add(opening);
        Shown += Start;
        FormClosing += (s,e)=>{
            if (closing || engine==null || engine.HasExited || e.CloseReason==CloseReason.WindowsShutDown) return;
            e.Cancel=true;
            if (ready) panel.CoreWebView2.PostWebMessageAsString("exit");
            else Text = "星茫桌面引擎 · 请等待启动完成";
        };
    }
    async Task<WebView2> NewView(bool main) {
        var view = new WebView2 { DefaultBackgroundColor=BackColor, AllowExternalDrop=false, TabStop=false };
        if(main) view.Dock=DockStyle.Fill;
        else view.Bounds = new Rectangle(-1600,0,1280,720);
        Controls.Add(view);
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        var settings = core.Settings;
        settings.AreDevToolsEnabled = settings.AreDefaultContextMenusEnabled = settings.IsStatusBarEnabled = false;
        settings.IsZoomControlEnabled = settings.AreBrowserAcceleratorKeysEnabled = false;
        settings.AreHostObjectsAllowed = settings.IsPinchZoomEnabled = false;
        core.NewWindowRequested += (s,e)=>e.Handled=true;
        core.PermissionRequested += (s,e)=>e.State=CoreWebView2PermissionState.Deny;
        core.DownloadStarting += (s,e)=>e.Cancel=true;
        core.NavigationStarting += (s,e)=>{
            var url = new Uri(e.Uri);
            if(url.Scheme!="about" && (url.Scheme!="https" || !url.Host.EndsWith(".xgram.invalid")))e.Cancel=true;
        };
        return view;
    }
    async void Start(object sender, EventArgs args) {
        try {
            // Publish the resources only to this instance. The profile is
            // discarded on exit and the editable files are never overwritten.
            if (!Program.Source) {
                var assembly = Assembly.GetExecutingAssembly();
                var folder = Directory.CreateDirectory(Path.Combine(profile, "views"));
                foreach (string name in assembly.GetManifestResourceNames()) {
                    if (!name.StartsWith("view.", StringComparison.Ordinal)) continue;
                    using (var src = assembly.GetManifestResourceStream(name))
                    using (var dst = File.Create(Path.Combine(folder.FullName, name.Substring(5))))
                        src.CopyTo(dst);
                }
            }
            var options = new CoreWebView2EnvironmentOptions(
              "--remote-debugging-port=0 --remote-debugging-address=127.0.0.1 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --autoplay-policy=no-user-gesture-required",
              "zh-CN");
            env = await CoreWebView2Environment.CreateAsync(null,profile,options);
            panel = await NewView(true);
            panel.CoreWebView2.WebMessageReceived += Receive;
            string exe = Path.Combine(Program.Runtime,@"engine\engine.exe");
            string argv = "";
            if (Program.Source || !File.Exists(exe)) {
                exe = "python.exe";
                argv = "-B -X utf8 \""+Path.Combine(Program.Tools,"workbench.py")+"\"";
            }
            var info = new ProcessStartInfo(exe,argv) { UseShellExecute=false, CreateNoWindow=true,
                RedirectStandardError=true, RedirectStandardOutput=true, StandardErrorEncoding=Encoding.UTF8,
                StandardOutputEncoding=Encoding.UTF8, WorkingDirectory=Program.Root };
            info.EnvironmentVariables["XINGMANG_PROFILE"]=profile;
            info.EnvironmentVariables["XINGMANG_CHECK"]=Program.Check?"1":"0";
            info.EnvironmentVariables["PYTHONIOENCODING"]="utf-8";
            info.EnvironmentVariables["PYTHONUNBUFFERED"]="1";
            var log = new StringBuilder();
            engine = new Process { StartInfo=info, EnableRaisingEvents=true };
            DataReceivedEventHandler collect = (o,e)=>{ if(e.Data!=null)lock(log)log.AppendLine(e.Data); };
            engine.OutputDataReceived+=collect;
            engine.ErrorDataReceived+=collect;
            engine.Exited += (o,e)=> BeginInvoke((Action)(()=>{
                engine.WaitForExit(); Result=engine.ExitCode;
                if(Result!=0)Program.Report("引擎进程退出 ("+Result+")\n"+log);
                else if(Program.Check)Program.Report(log.ToString());
                closing=true; Close();
            }));
            engine.Start(); engine.BeginErrorReadLine();engine.BeginOutputReadLine();
        } catch(Exception ex) { Program.Report(ex.ToString()); closing=true; Close(); }
    }
    void Fit(WebView2 view, int x, int y, int w, int h, int width, int height, double dpi) {
        double scale = Math.Min((double)w/width,(double)h/height);
        // Quantize common 16:9 viewports to an exact number of pixels on the monitor.
        if (width*9==height*16) scale=Math.Floor(scale*width/16)*16/width;
        int sw = (int)Math.Round(width*scale), sh = (int)Math.Round(height*scale);
        view.Bounds = new Rectangle(x+(w-sw)/2, y+(h-sh)/2, sw, sh);
        view.ZoomFactor = Math.Max(0.25, Math.Min(5, scale/dpi));
    }
    async Task CaptureViews(string file) {
        using(var bitmap=new Bitmap(ClientSize.Width,ClientSize.Height))
        using(var graphics=Graphics.FromImage(bitmap)){
            var controls=new List<WebView2>{panel};
            controls.AddRange(stages.Values);
            foreach(var view in controls){
                if(view.Left<0)continue;
                using(var bytes=new MemoryStream()){
                    await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,bytes);
                    bytes.Position=0;
                    using(var image=Image.FromStream(bytes)) graphics.DrawImageUnscaled(image,view.Left,view.Top);
                }
            }
            bitmap.Save(Path.Combine(Program.Root,@"film\out\studio\workbench-check",file+".png"),System.Drawing.Imaging.ImageFormat.Png);
        }
        panel.CoreWebView2.PostWebMessageAsString("captured:"+file);
    }
    async void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if (e.Source!="https://cast.xgram.invalid/")return;
        try {
            var msg=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            string op=(string)msg["op"], id=(string)msg["id"];
            WebView2 view;
            if(op=="ready"){
                ready=true; opening.Dispose(); panel.BringToFront(); panel.Focus();
            } else if (op=="create") {
                view=await NewView(false);
                stages.Add(id,view);
                Fit(view,-5000,0,(int)msg["w"],(int)msg["h"],(int)msg["w"],(int)msg["h"],Convert.ToDouble(msg["dpi"]));
                panel.CoreWebView2.PostWebMessageAsString("created:"+id);
            } else if(op=="show") {
                foreach(var pair in stages) if(pair.Key!=id)pair.Value.Left=-10000;
                if(stages.TryGetValue(id,out view)){
                    Fit(view,(int)msg["x"],(int)msg["y"],(int)msg["w"],(int)msg["h"],
                        (int)msg["width"],(int)msg["height"],Convert.ToDouble(msg["dpi"]));
                    view.BringToFront();
                    if((bool)msg["focus"])view.Focus();
                }
            } else if(op=="remove" && stages.TryGetValue(id,out view)){
                stages.Remove(id); view.Dispose();
            } else if(Program.Check && op=="capture" && System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-z-]+$")){
                await CaptureViews(id);
            } else if(Program.Check && op=="size"){
                ClientSize = new Size((int)msg["w"],(int)msg["h"]);
            } else if(Program.Check && op=="checkExit"){
                Close();
            }
        } catch(Exception ex) { Program.Report(ex.ToString()); }
    }
    protected override void OnFormClosed(FormClosedEventArgs e) {
        foreach(var view in stages.Values)view.Dispose();
        if(panel!=null)panel.Dispose();
        if(engine!=null)engine.Dispose();
        base.OnFormClosed(e);
        // This directory belongs exclusively to this run. Role data never lives under it.
        if (Path.GetDirectoryName(profile).TrimEnd('\\')==Path.GetTempPath().TrimEnd('\\') &&
            Path.GetFileName(profile).StartsWith("Xingmang-")) {
            for(int i=0;i<15 && Directory.Exists(profile);i++){
                try { Directory.Delete(profile,true); }
                catch(IOException){ System.Threading.Thread.Sleep(100); }
                catch(UnauthorizedAccessException){ break; }
            }
        }
    }
}
