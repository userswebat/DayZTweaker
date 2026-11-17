using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Threading;
using DayZTweaker.Benchmark;
using DayZTweaker.Core;

namespace DayZTweaker.App;

public sealed class FpsOverlayController
{
    private readonly FpsBenchmarkService _fps;
    private readonly Dispatcher _ui;
    private FpsOverlayWindow? _window;
    private DispatcherTimer? _focusTimer;
    private bool _subscribed;
    private int _pid;

    private OverlayCorner _corner = OverlayCorner.TopRight;
    private string _color = "#FFFFFF";
    private double _scale = 1.0;

    public FpsOverlayController(FpsBenchmarkService fps, Dispatcher ui)
    {
        _fps = fps;
        _ui = ui;
    }

    public bool IsActive { get; private set; }

    public void Start(int pid, IntPtr gameHwnd)
    {
        _pid = pid;
        _ui.Invoke(() =>
        {
            _window ??= new FpsOverlayWindow();
            _window.AttachTo(gameHwnd);
            _window.SetCorner(_corner);
            _window.SetColor(_color);
            _window.SetScale(_scale);
            _window.SetFps(0);
            _window.Show();
            _window.RefreshPosition();

            _focusTimer ??= new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(400) };
            _focusTimer.Tick -= OnFocusTick;
            _focusTimer.Tick += OnFocusTick;
            _focusTimer.Start();
            OnFocusTick(null, EventArgs.Empty);
        });

        if (!_subscribed)
        {
            _fps.SampleCaptured += OnSample;
            _subscribed = true;
        }

        _fps.StartAsync(pid);
        IsActive = true;
    }

    public void Stop()
    {
        if (_subscribed)
        {
            _fps.SampleCaptured -= OnSample;
            _subscribed = false;
        }

        _fps.StopAsync();
        IsActive = false;

        _ui.Invoke(() =>
        {
            _focusTimer?.Stop();
            _window?.Hide();
        });
    }

    public void SetCorner(OverlayCorner corner)
    {
        _corner = corner;
        _ui.Invoke(() => _window?.SetCorner(corner));
    }

    public void SetColor(string hex)
    {
        _color = hex;
        _ui.Invoke(() => _window?.SetColor(hex));
    }

    public void SetScale(double scale)
    {
        _scale = scale;
        _ui.Invoke(() => _window?.SetScale(scale));
    }

    private void OnFocusTick(object? sender, EventArgs e)
    {
        if (_window is null) return;
        bool gameFocused = ForegroundPid() == _pid;
        var target = gameFocused ? System.Windows.Visibility.Visible
                                 : System.Windows.Visibility.Hidden;
        if (_window.Visibility == target) return;
        _window.Visibility = target;
        if (target == System.Windows.Visibility.Visible) _window.RefreshPosition();
    }

    private void OnSample(FpsSample s) =>
        _ui.BeginInvoke(() => _window?.SetFps(s.Fps));

    private static int ForegroundPid()
    {
        var hwnd = GetForegroundWindow();
        if (hwnd == IntPtr.Zero) return 0;
        _ = GetWindowThreadProcessId(hwnd, out var pid);
        return (int)pid;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    public static (int Pid, IntPtr Hwnd)? FindDayZ()
    {
        foreach (var name in DayZProcess.Names)
        {
            foreach (var p in Process.GetProcessesByName(name))
            {
                try
                {
                    if (p.HasExited) continue;
                    return (p.Id, p.MainWindowHandle);
                }
                catch { }
            }
        }
        return null;
    }
}
