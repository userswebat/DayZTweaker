using DayZTweaker.Core;
using DayZTweaker.Core.Logging;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization;

/// <summary>
/// Фоновый наблюдатель: ловит запуск DayZ и мгновенно применяет включённые
/// «авто»-твики (приоритет, привязка к ядрам, CPU Sets). Пользователю не нужно
/// ничего делать вручную после входа в игру — настройки применяются сами.
/// Работает, пока запущено приложение (с автозапуском — постоянно).
/// </summary>
public sealed class DayZWatcher
{
    private readonly ISnapshotStore _snap;
    private readonly HashSet<int> _handled = new();
    private CancellationTokenSource? _cts;
    private Task? _loop;

    public TimeSpan PollInterval { get; init; } = TimeSpan.FromMilliseconds(1500);

    public DayZWatcher(ISnapshotStore snap) => _snap = snap;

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
    }

    private async Task LoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var running = DayZProcess.GetRunning().ToList();
                var livePids = running.Select(p => p.Id).ToHashSet();
                _handled.RemoveWhere(pid => !livePids.Contains(pid));

                var wantPriority = await _snap.LoadAsync<bool>(OptimizationId.DayZProcessPriority, "auto", ct);
                var wantAffinity = await _snap.LoadAsync<bool>(OptimizationId.AutoCpuAffinity, "auto", ct);
                var wantCpuSets = await _snap.LoadAsync<bool>(OptimizationId.CpuSets, "auto", ct);

                if (wantPriority || wantAffinity || wantCpuSets)
                {
                    foreach (var p in running)
                    {
                        if (!_handled.Add(p.Id)) continue; // этот процесс уже обработан

                        if (wantPriority) ProcessPriorityOptimization.ApplyToProcess(p);
                        if (wantAffinity) AutoCpuAffinityOptimization.ApplyTo(p);
                        if (wantCpuSets) CpuSetsOptimization.ApplyTo(p);

                        Log.Info($"DayZWatcher: авто-твики применены к DayZ (pid {p.Id}; " +
                                 $"приоритет={wantPriority}, привязка={wantAffinity}, cpusets={wantCpuSets}).");
                    }
                }
            }
            catch (Exception ex) { Log.Error(ex, "DayZWatcher.Loop"); }

            try { await Task.Delay(PollInterval, ct); }
            catch (TaskCanceledException) { break; }
        }
    }
}
