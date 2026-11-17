using Microsoft.Diagnostics.Tracing;
using Microsoft.Diagnostics.Tracing.Session;

namespace DayZTweaker.Benchmark;

public sealed record FpsSample(DateTime TimestampUtc, double Fps, double FrameTimeMs);

public sealed record BenchmarkSummary(
    double AvgFps,
    double MinFps,
    double OnePercentLow,
    double PointOnePercentLow,
    int SampleCount,
    TimeSpan Duration,
    int StutterCount,
    double StutterThresholdMs);

public sealed class FpsBenchmarkService : IDisposable
{
    private static readonly Guid DxgiProvider = new("CA11C036-0102-4A2D-A6AD-F03CFED5D3C9");
    private const string SessionName = "DayZTweakerFpsSession";

    private static readonly TimeSpan EmitInterval = TimeSpan.FromMilliseconds(250);

    private readonly List<FpsSample> _samples = new();
    private readonly object _gate = new();

    private TraceEventSession? _session;
    private Thread? _pump;
    private int _pid;

    private DateTime _lastPresent;
    private DateTime _lastEmit;
    private int _emitFrames;
    private double _emitFrameMsSum;

    public bool IsRunning { get; private set; }

    /// <summary>
    /// Кадры дольше этого порога считаются «стоттерами» (рывками). По умолчанию
    /// 50 мс — заметный провал плавности (эквивалент ниже ~20 FPS на одном кадре).
    /// </summary>
    public double StutterThresholdMs { get; set; } = 50.0;

    public event Action<FpsSample>? SampleCaptured;

    public Task StartAsync(int targetProcessId, CancellationToken ct = default)
    {
        if (IsRunning) return Task.CompletedTask;

        lock (_gate)
        {
            _samples.Clear();
            _pid = targetProcessId;
            _lastPresent = default;
            _lastEmit = default;
            _emitFrames = 0;
            _emitFrameMsSum = 0;
        }

        _session = new TraceEventSession(SessionName) { StopOnDispose = true };
        _session.EnableProvider(DxgiProvider);

        _pump = new Thread(PumpEvents) { IsBackground = true, Name = "fps-etw" };
        _pump.Start();

        IsRunning = true;
        return Task.CompletedTask;
    }

    private void PumpEvents()
    {
        try
        {
            var source = _session!.Source;
            source.Dynamic.All += OnEtwEvent;
            source.Process();
        }
        catch
        {
        }
    }

    private void OnEtwEvent(TraceEvent e)
    {
        if (e.ProcessID != _pid) return;

        if (e.Opcode == TraceEventOpcode.Stop) return;
        if (e.EventName.IndexOf("Present", StringComparison.OrdinalIgnoreCase) < 0) return;

        var ts = e.TimeStamp;

        double frameMs;
        bool emit = false;
        double emitFps = 0;
        DateTime emitTs = default;

        lock (_gate)
        {
            if (_lastPresent == default)
            {
                _lastPresent = ts;
                _lastEmit = ts;
                return;
            }

            frameMs = (ts - _lastPresent).TotalMilliseconds;
            _lastPresent = ts;

            if (frameMs is < 0.3 or > 1000) return;

            _samples.Add(new FpsSample(ts.ToUniversalTime(), 1000.0 / frameMs, frameMs));

            if (_samples.Count > 120_000)
                _samples.RemoveRange(0, 20_000);

            _emitFrames++;
            _emitFrameMsSum += frameMs;

            if (ts - _lastEmit >= EmitInterval && _emitFrames > 0)
            {
                var avgFrameMs = _emitFrameMsSum / _emitFrames;
                emitFps = 1000.0 / avgFrameMs;
                emitTs = ts.ToUniversalTime();
                emit = true;

                _lastEmit = ts;
                _emitFrames = 0;
                _emitFrameMsSum = 0;
            }
        }

        if (emit)
            SampleCaptured?.Invoke(new FpsSample(emitTs, emitFps, 1000.0 / emitFps));
    }

    public Task StopAsync()
    {
        IsRunning = false;

        var session = _session;
        _session = null;
        try { session?.Dispose(); } catch { }

        try { _pump?.Join(TimeSpan.FromSeconds(2)); } catch { }
        _pump = null;

        return Task.CompletedTask;
    }

    public BenchmarkSummary Summarize()
    {
        FpsSample[] snapshot;
        lock (_gate) snapshot = _samples.ToArray();

        var threshold = StutterThresholdMs;
        if (snapshot.Length == 0)
            return new BenchmarkSummary(0, 0, 0, 0, 0, TimeSpan.Zero, 0, threshold);

        var fps = snapshot.Select(s => s.Fps).OrderBy(x => x).ToArray();
        double Pct(double p) => fps[(int)Math.Clamp(p * fps.Length, 0, fps.Length - 1)];

        var stutters = snapshot.Count(s => s.FrameTimeMs > threshold);

        return new BenchmarkSummary(
            AvgFps: fps.Average(),
            MinFps: fps[0],
            OnePercentLow: Pct(0.01),
            PointOnePercentLow: Pct(0.001),
            SampleCount: fps.Length,
            Duration: snapshot[^1].TimestampUtc - snapshot[0].TimestampUtc,
            StutterCount: stutters,
            StutterThresholdMs: threshold);
    }

    public void Dispose() => StopAsync().GetAwaiter().GetResult();
}
