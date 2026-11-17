using System.Text.Json;
using DayZTweaker.Core;
using DayZTweaker.Core.Logging;

namespace DayZTweaker.Optimization.Monitoring;

/// <summary>FPS-итог сессии (есть только если во время игры был активен оверлей).</summary>
public sealed record SessionFps(double AvgFps, double OnePercentLow);

public sealed record GameSession(
    DateTime StartUtc,
    DateTime EndUtc,
    double DurationMinutes,
    double? AvgFps,
    double? OnePercentLow,
    double? PeakCpuTempC,
    double? PeakGpuTempC);

/// <summary>
/// Пишет историю игровых сессий DayZ: когда зашёл, сколько длилась, пиковые
/// температуры CPU/GPU и (если был включён FPS-оверлей) средний FPS и 1% low.
/// Опрашивает процесс игры в фоне и хранит записи в %AppData%\DayZTweaker\sessions.json.
/// </summary>
public sealed class SessionTracker : IDisposable
{
    private readonly string _path;
    private readonly Func<bool> _isRunning;
    private readonly Func<DateTime?> _processStartUtc;
    private readonly Func<(double? Cpu, double? Gpu)>? _sampleTemps;
    private readonly Func<SessionFps?>? _sampleFps;
    private readonly object _gate = new();
    private readonly List<GameSession> _sessions;

    private CancellationTokenSource? _cts;
    private Task? _loop;

    private bool _inSession;
    private DateTime _startUtc;
    private double? _peakCpu, _peakGpu;

    public TimeSpan PollInterval { get; init; } = TimeSpan.FromSeconds(2);
    private const int MaxSessions = 100;
    private const double MinSessionMinutes = 1.0; // отбрасываем случайные мгновенные запуски

    public SessionTracker(
        Func<(double? Cpu, double? Gpu)>? sampleTemps = null,
        Func<SessionFps?>? sampleFps = null,
        string? pathOverride = null,
        Func<bool>? isRunning = null, Func<DateTime?>? processStartUtc = null)
    {
        _isRunning = isRunning ?? DayZProcess.AnyRunning;
        _processStartUtc = processStartUtc ?? ProcessStartUtc;
        _sampleTemps = sampleTemps;
        _sampleFps = sampleFps;
        _path = pathOverride ?? AppPaths.Sub("sessions.json");
        _sessions = Load();
    }

    public void Start()
    {
        if (_loop is not null) return;
        _cts = new CancellationTokenSource();
        _loop = Task.Run(() => LoopAsync(_cts.Token));
    }

    public void Stop()
    {
        try { _cts?.Cancel(); } catch { /* ignore */ }
    }

    public async Task StopAsync()
    {
        Stop();
        if (_loop is not null) await _loop.ConfigureAwait(false);
        lock (_gate) Save();
    }

    public IReadOnlyList<GameSession> GetRecent(int count = 50)
    {
        lock (_gate)
            return _sessions.OrderByDescending(s => s.StartUtc).Take(count).ToList();
    }

    private async Task LoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try { Tick(); }
            catch (Exception ex) { Log.Error(ex, "SessionTracker.Tick"); }

            try { await Task.Delay(PollInterval, ct); }
            catch (TaskCanceledException) { break; }
        }

        // Приложение закрывается во время игры — не теряем текущую сессию.
        try { if (_inSession) EndSession(); }
        catch (Exception ex) { Log.Error(ex, "SessionTracker.Flush"); }
    }

    private void Tick()
    {
        var running = _isRunning();

        if (running && !_inSession) BeginSession();
        else if (!running && _inSession) EndSession();
        else if (running && _inSession && _sampleTemps is not null)
        {
            var (cpu, gpu) = _sampleTemps();
            if (cpu is { } c && (_peakCpu is null || c > _peakCpu)) _peakCpu = c;
            if (gpu is { } g && (_peakGpu is null || g > _peakGpu)) _peakGpu = g;
        }
    }

    private void BeginSession()
    {
        _inSession = true;
        _peakCpu = _peakGpu = null;
        _startUtc = _processStartUtc() ?? DateTime.UtcNow;
    }

    private void EndSession()
    {
        _inSession = false;
        var end = DateTime.UtcNow;
        var minutes = Math.Round((end - _startUtc).TotalMinutes, 1);
        if (minutes < MinSessionMinutes) return;

        SessionFps? fps = null;
        try { fps = _sampleFps?.Invoke(); } catch { /* ignore */ }

        var session = new GameSession(_startUtc, end, minutes,
            fps?.AvgFps, fps?.OnePercentLow, _peakCpu, _peakGpu);

        lock (_gate)
        {
            _sessions.Add(session);
            if (_sessions.Count > MaxSessions)
                _sessions.RemoveRange(0, _sessions.Count - MaxSessions);
            Save();
        }
    }

    private static DateTime? ProcessStartUtc()
    {
        foreach (var p in DayZProcess.GetRunning())
        {
            try { return p.StartTime.ToUniversalTime(); } catch { /* ignore */ }
        }
        return null;
    }

    private List<GameSession> Load()
    {
        try
        {
            if (File.Exists(_path))
                return JsonSerializer.Deserialize<List<GameSession>>(File.ReadAllText(_path)) ?? new();
        }
        catch { /* ignore */ }
        return new();
    }

    private void Save()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
        var temp = _path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temp, JsonSerializer.Serialize(_sessions));
            File.Move(temp, _path, true);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    public void Dispose()
    {
        Stop();
        try { _loop?.Wait(TimeSpan.FromSeconds(1)); } catch { /* ignore */ }
    }
}
