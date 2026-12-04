using DayZTweaker.Core.Localization;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using DayZTweaker.App.Bridge;
using DayZTweaker.Benchmark;
using Microsoft.Web.WebView2.Core;

namespace DayZTweaker.App;

public partial class MainWindow : Window
{
    private const string VirtualHost = "app.local";

    private CoreWebView2? _core;
    private JsBridge? _bridge;

    private readonly FpsBenchmarkService _fps = new();
    private readonly FpsOverlayController _overlay;

    // ── Трей (чистый Win32, без WinForms) ──
    private const int WM_TRAYICON = 0x0400 + 1; // WM_APP + 1
    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_LBUTTONDBLCLK = 0x0203;
    private const int WM_RBUTTONUP = 0x0205;
    private const int WM_NULL = 0x0000;
    private const uint NIM_ADD = 0, NIM_MODIFY = 1, NIM_DELETE = 2;
    private const uint NIF_MESSAGE = 1, NIF_ICON = 2, NIF_TIP = 4, NIF_INFO = 0x10;
    private const uint TPM_RIGHTBUTTON = 0x0002, TPM_RETURNCMD = 0x0100;
    private const int TRAY_ID = 1;

    private IntPtr _hwnd;
    private IntPtr _trayIcon = IntPtr.Zero;
    private bool _trayAdded;
    private bool _exiting;
    private bool _trayHintShown;

    public MainWindow()
    {
        InitializeComponent();
        // Сохранения размера окна нет: каждый запуск считается первым.
        var area = SystemParameters.WorkArea; // DIP рабочей области основного монитора
        var size = DayZTweaker.Core.WindowSizing.Calculate(area.Width, area.Height);
        MinWidth = size.MinWidth; MinHeight = size.MinHeight; Width = size.Width; Height = size.Height;
        _overlay = new FpsOverlayController(_fps, Dispatcher);
        Loaded += OnLoaded;
        StateChanged += (_, _) => PostWindowState();
        Closing += OnClosing;
        Closed += (_, _) => { _overlay.Stop(); _fps.Dispose(); RemoveTrayIcon(); };
    }

    private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    private const int DWMWCP_ROUND = 2;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        try
        {
            _hwnd = new WindowInteropHelper(this).Handle;
            if (_hwnd != IntPtr.Zero)
            {
                int pref = DWMWCP_ROUND;
                _ = DwmSetWindowAttribute(_hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref pref, sizeof(int));
                HwndSource.FromHwnd(_hwnd)?.AddHook(WndProc);
                AddTrayIcon();
            }
        }
        catch { }
    }

    // ─────────── Трей ───────────

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NOTIFYICONDATA
    {
        public int cbSize;
        public IntPtr hWnd;
        public int uID;
        public uint uFlags;
        public int uCallbackMessage;
        public IntPtr hIcon;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string szTip;
        public int dwState;
        public int dwStateMask;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)] public string szInfo;
        public int uTimeoutOrVersion;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string szInfoTitle;
        public int dwInfoFlags;
        public Guid guidItem;
        public IntPtr hBalloonIcon;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern bool Shell_NotifyIcon(uint message, ref NOTIFYICONDATA data);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr ExtractIcon(IntPtr hInst, string exeFileName, int iconIndex);
    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr hIcon);
    [DllImport("user32.dll")]
    private static extern IntPtr CreatePopupMenu();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool AppendMenu(IntPtr hMenu, uint flags, uint id, string item);
    [DllImport("user32.dll")]
    private static extern uint TrackPopupMenuEx(IntPtr hMenu, uint flags, int x, int y, IntPtr hWnd, IntPtr lptpm);
    [DllImport("user32.dll")]
    private static extern bool DestroyMenu(IntPtr hMenu);
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINTW p);

    [StructLayout(LayoutKind.Sequential)]
    private struct POINTW { public int X; public int Y; }

    private NOTIFYICONDATA MakeTrayData(uint flags)
    {
        return new NOTIFYICONDATA
        {
            cbSize = Marshal.SizeOf<NOTIFYICONDATA>(),
            hWnd = _hwnd,
            uID = TRAY_ID,
            uFlags = flags,
            uCallbackMessage = WM_TRAYICON,
            hIcon = _trayIcon,
            szTip = "DayZ Tweaker"
        };
    }

    private void AddTrayIcon()
    {
        try
        {
            var exe = System.Diagnostics.Process.GetCurrentProcess().MainModule?.FileName;
            if (!string.IsNullOrEmpty(exe))
                _trayIcon = ExtractIcon(IntPtr.Zero, exe, 0);

            var data = MakeTrayData(NIF_MESSAGE | NIF_ICON | NIF_TIP);
            _trayAdded = Shell_NotifyIcon(NIM_ADD, ref data);
        }
        catch { }
    }

    private void RemoveTrayIcon()
    {
        try
        {
            if (_trayAdded)
            {
                var data = MakeTrayData(0);
                Shell_NotifyIcon(NIM_DELETE, ref data);
                _trayAdded = false;
            }
            if (_trayIcon != IntPtr.Zero) { DestroyIcon(_trayIcon); _trayIcon = IntPtr.Zero; }
        }
        catch { }
    }

    private void ShowTrayBalloon(string title, string text)
    {
        try
        {
            var data = MakeTrayData(NIF_INFO);
            data.szInfoTitle = title;
            data.szInfo = text;
            data.dwInfoFlags = 1; // NIIF_INFO
            data.uTimeoutOrVersion = 2500;
            Shell_NotifyIcon(NIM_MODIFY, ref data);
        }
        catch { }
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == WM_TRAYICON)
        {
            int evt = lParam.ToInt32() & 0xFFFF;
            if (evt == WM_LBUTTONUP || evt == WM_LBUTTONDBLCLK) ShowFromTray();
            else if (evt == WM_RBUTTONUP) ShowTrayMenu();
            handled = true;
        }
        return IntPtr.Zero;
    }

    private void ShowTrayMenu()
    {
        try
        {
            SetForegroundWindow(_hwnd);
            GetCursorPos(out var pt);
            var hMenu = CreatePopupMenu();
            AppendMenu(hMenu, 0, 1, AppLanguage.Text("tray.open"));
            AppendMenu(hMenu, 0, 2, AppLanguage.Text("tray.exit"));
            uint cmd = TrackPopupMenuEx(hMenu, TPM_RIGHTBUTTON | TPM_RETURNCMD, pt.X, pt.Y, _hwnd, IntPtr.Zero);
            DestroyMenu(hMenu);
            PostMessage(_hwnd, WM_NULL, IntPtr.Zero, IntPtr.Zero);
            if (cmd == 1) ShowFromTray();
            else if (cmd == 2) ExitApp();
        }
        catch { }
    }

    private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        if (_exiting) return;
        e.Cancel = true;            // не закрываем — прячем в трей
        Hide();
        ShowInTaskbar = false;
        if (!_trayHintShown)
        {
            _trayHintShown = true;
            ShowTrayBalloon("DayZ Tweaker", AppLanguage.Text("tray.hidden"));
        }
    }

    private void ShowFromTray() => Dispatcher.Invoke(() =>
    {
        ShowInTaskbar = true;
        Show();
        if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
        Activate();
        Topmost = true; Topmost = false;
    });

    private async void ExitApp()
    {
        if (_exiting) return;
        _exiting = true;
        try { if (_bridge is not null) await _bridge.StopAsync(); }
        catch (Exception ex)
        {
            DayZTweaker.Core.Logging.Log.Error(ex, "ExitApp.SaveSession");
            _exiting = false;
            System.Windows.MessageBox.Show(AppLanguage.Text("error.session"), "DayZ Tweaker");
            return;
        }
        RemoveTrayIcon();
        System.Windows.Application.Current.Shutdown();
    }

    // ─────────── WebView ───────────

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        await Web.EnsureCoreWebView2Async();

        var core = Web.CoreWebView2;
        _core = core;

        core.Settings.AreDefaultContextMenusEnabled = false;
#if !DEBUG
        core.Settings.AreDevToolsEnabled = false;
#endif

        var wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        core.SetVirtualHostNameToFolderMapping(
            VirtualHost, wwwroot, CoreWebView2HostResourceAccessKind.Allow);

        core.AddHostObjectToScript("bridge", _bridge = new JsBridge(_fps, _overlay));

        _fps.SampleCaptured += OnFpsForWeb;
        Closed += (_, _) => { _fps.SampleCaptured -= OnFpsForWeb; };
        core.AddHostObjectToScript("winctl", new WindowControls(this));

        // Never let the top-level document leave the local app origin. Without this a stray
        // link/redirect could load a remote page that would then have access to the host
        // objects (bridge) — i.e. file deletion, HKLM writes, process launches.
        core.NavigationStarting += (_, args) =>
        {
            if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out var u)
                || !string.Equals(u.Host, VirtualHost, StringComparison.OrdinalIgnoreCase))
            {
                args.Cancel = true;
            }
        };

        core.NewWindowRequested += (_, args) =>
        {
            args.Handled = true;
            var uri = args.Uri;
            if (uri.StartsWith("http://") || uri.StartsWith("https://"))
            {
                try
                {
                    System.Diagnostics.Process.Start(
                        new System.Diagnostics.ProcessStartInfo(uri) { UseShellExecute = true });
                }
                catch { }
            }
        };

        Web.Source = new Uri($"https://{VirtualHost}/index.html");

        core.NavigationCompleted += (_, _) => PostWindowState();
    }

    private void OnFpsForWeb(DayZTweaker.Benchmark.FpsSample s) =>
        Dispatcher.BeginInvoke(() =>
        {
            try { _core?.PostWebMessageAsString($"fps:{(int)Math.Round(s.Fps)}"); }
            catch { }
        });

    private void PostWindowState()
    {
        try
        {
            _core?.PostWebMessageAsString(
                WindowState == WindowState.Maximized ? "winstate:maximized" : "winstate:normal");
        }
        catch { }
    }
}

[ComVisible(true)]
[ClassInterface(ClassInterfaceType.AutoDual)]
public sealed class WindowControls
{
    private const int WM_NCLBUTTONDOWN = 0xA1;
    private const int HTCAPTION = 0x2;

    private readonly Window _w;
    public WindowControls(Window w) => _w = w;

    public void Minimize() =>
        _w.Dispatcher.Invoke(() => _w.WindowState = WindowState.Minimized);

    public void ToggleMaximize() =>
        _w.Dispatcher.Invoke(() => _w.WindowState =
            _w.WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized);

    public void Close() => _w.Dispatcher.Invoke(_w.Close);

    public bool IsMaximized() =>
        _w.Dispatcher.Invoke(() => _w.WindowState == WindowState.Maximized);

    public void Drag() => _w.Dispatcher.Invoke(() =>
    {
        var handle = new WindowInteropHelper(_w).Handle;
        if (handle == IntPtr.Zero) return;
        ReleaseCapture();
        SendMessage(handle, WM_NCLBUTTONDOWN, HTCAPTION, IntPtr.Zero);
    });

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, IntPtr lParam);
}
