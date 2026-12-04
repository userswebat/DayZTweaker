using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;

namespace DayZTweaker.App;

public enum OverlayCorner { TopRight, TopLeft, BottomRight, BottomLeft }

public partial class FpsOverlayWindow : Window
{
    private const double MarginDip = 6;
    private const int DesiredGapPx = 2;
    private IntPtr _gameHwnd;
    private DateTime _lastReposition;
    private OverlayCorner _corner = OverlayCorner.TopRight;

    public FpsOverlayWindow()
    {
        InitializeComponent();
        SourceInitialized += OnSourceInitialized;
    }

    public void AttachTo(IntPtr gameHwnd)
    {
        _gameHwnd = gameHwnd;
        if (IsLoaded) Reposition();
    }

    public void SetCorner(OverlayCorner corner)
    {
        _corner = corner;
        if (IsLoaded) Reposition();
    }

    public void RefreshPosition()
    {
        UpdateLayout();
        Reposition();
    }

    public void SetColor(string hex)
    {
        try
        {
            var c = (Color)ColorConverter.ConvertFromString(hex);
            FpsText.Foreground = new SolidColorBrush(c);
        }
        catch { }
    }

    public void SetScale(double scale)
    {
        scale = Math.Clamp(scale, 0.5, 3.0);
        Glass.LayoutTransform = scale == 1.0 ? null : new ScaleTransform(scale, scale);
        if (IsLoaded) { UpdateLayout(); Reposition(); }
    }

    public void SetFps(double fps)
    {
        var text = fps <= 0 ? "--" : ((int)Math.Round(fps)).ToString();
        bool widthChanged = text.Length != FpsText.Text.Length;
        FpsText.Text = text;
        if (!IsVisible) return;

        var now = DateTime.UtcNow;
        if (!widthChanged && now - _lastReposition < TimeSpan.FromSeconds(2)) return;
        _lastReposition = now;
        UpdateLayout();
        Reposition();
    }

    private void OnSourceInitialized(object? sender, EventArgs e)
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        MakeClickThroughToolWindow(hwnd);
        HwndSource.FromHwnd(hwnd)?.AddHook(WndProc);
        Reposition();
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        const int WM_GETMINMAXINFO = 0x0024;
        if (msg == WM_GETMINMAXINFO)
        {
            var mmi = Marshal.PtrToStructure<MINMAXINFO>(lParam);
            mmi.ptMinTrackSize.x = 1;
            mmi.ptMinTrackSize.y = 1;
            Marshal.StructureToPtr(mmi, lParam, false);
        }
        return IntPtr.Zero;
    }

    private void Reposition()
    {
        var self = new WindowInteropHelper(this).Handle;
        if (self == IntPtr.Zero || !GetWindowRect(self, out var me)) return;
        int w = me.Right - me.Left, h = me.Bottom - me.Top;

        int gl, gt, gr, gb;
        if (_gameHwnd != IntPtr.Zero && GetWindowRect(_gameHwnd, out var g))
        {
            gl = g.Left; gt = g.Top; gr = g.Right; gb = g.Bottom;
        }
        else
        {
            gl = 0; gt = 0;
            gr = GetSystemMetrics(SM_CXSCREEN);
            gb = GetSystemMetrics(SM_CYSCREEN);
        }

        bool isRight = _corner is OverlayCorner.TopRight or OverlayCorner.BottomRight;
        bool isBottom = _corner is OverlayCorner.BottomRight or OverlayCorner.BottomLeft;

        uint dpi = GetDpiForWindow(self);
        double scale = dpi == 0 ? 1.0 : dpi / 96.0;
        int m = (int)Math.Round(MarginDip * scale);

        int x = isRight ? gr - DesiredGapPx - w + m : gl + DesiredGapPx - m;
        int y = isBottom ? gb - DesiredGapPx - h + m : gt + DesiredGapPx - m;

        SetWindowPos(self, HWND_TOPMOST, x, y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
    }


    private static void MakeClickThroughToolWindow(IntPtr hwnd)
    {
        var ex = GetWindowLong(hwnd, GWL_EXSTYLE);
        ex |= WS_EX_TRANSPARENT | WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW;
        _ = SetWindowLong(hwnd, GWL_EXSTYLE, ex);
    }

    private const int GWL_EXSTYLE = -20;
    private const int WS_EX_TRANSPARENT = 0x00000020;
    private const int WS_EX_TOOLWINDOW = 0x00000080;
    private const int WS_EX_LAYERED = 0x00080000;
    private const int WS_EX_NOACTIVATE = 0x08000000;

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT { public int Left, Top, Right, Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x, y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MINMAXINFO
    {
        public POINT ptReserved, ptMaxSize, ptMaxPosition, ptMinTrackSize, ptMaxTrackSize;
    }

    [DllImport("user32.dll")]
    private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    private static readonly IntPtr HWND_TOPMOST = new(-1);
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const int SM_CXSCREEN = 0;
    private const int SM_CYSCREEN = 1;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter,
        int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    private static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr hWnd);
}
