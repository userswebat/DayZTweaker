using System.Diagnostics;
using System.Runtime.InteropServices;
using DayZTweaker.Core;
using DayZTweaker.Core.Logging;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class CpuSetsOptimization : IOptimization
{
    private const string AutoKey = "auto";

    private readonly ISnapshotStore _snap;
    public OptimizationId Id => OptimizationId.CpuSets;

    public CpuSetsOptimization(ISnapshotStore snap) => _snap = snap;

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetProcessDefaultCpuSets(IntPtr process, uint[]? cpuSetIds, uint count);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetProcessDefaultCpuSets(
        IntPtr process, uint[]? cpuSetIds, uint count, out uint requiredCount);

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(CpuTopology.RecommendedCpuSetIds().Length > 0);

    public async Task<OptimizationState> GetStateAsync(CancellationToken ct = default) =>
        await _snap.LoadAsync<bool>(Id, AutoKey, ct)
            ? OptimizationState.Applied
            : OptimizationState.NotApplied;

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var ids = CpuTopology.RecommendedCpuSetIds();
        if (ids.Length == 0)
            return new OptimizationResult(false, OptimizationState.Unsupported,
                "ОС не предоставила сведения о CPU Sets.");

        await _snap.SaveAsync(Id, AutoKey, true, ct);

        // Если DayZ уже запущена — применяем сразу; иначе это сделает фоновый вотчер при старте.
        int live = 0;
        foreach (var p in DayZProcess.GetRunning())
        {
            try { if (SetProcessDefaultCpuSets(p.Handle, ids, (uint)ids.Length)) live++; }
            catch (Exception ex) { Log.Error(ex, "CpuSets.ApplyLive"); }
        }

        var msg = live > 0
            ? $"CPU Set-подсказка задана ({ids.Length} ядер) и включена для будущих запусков."
            : $"CPU Set-подсказка включена ({ids.Length} ядер) — применится автоматически при запуске DayZ.";
        return new OptimizationResult(true, OptimizationState.Applied, msg);
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, AutoKey, ct))
            return new OptimizationResult(true, OptimizationState.NotApplied, "Нет изменений приложения для отката.");
        await _snap.DeleteAsync(Id, AutoKey, ct);
        foreach (var p in DayZProcess.GetRunning())
        {
            try { SetProcessDefaultCpuSets(p.Handle, null, 0); }
            catch (Exception ex) { Log.Error(ex, "CpuSets.Restore"); }
        }
        return new OptimizationResult(true, OptimizationState.NotApplied, "CPU Set-подсказка снята.");
    }

    // Вызывается фоновым вотчером в момент старта DayZ.
    public static void ApplyTo(Process p)
    {
        try
        {
            var ids = CpuTopology.RecommendedCpuSetIds();
            if (ids.Length > 0) SetProcessDefaultCpuSets(p.Handle, ids, (uint)ids.Length);
        }
        catch (Exception ex) { Log.Error(ex, "CpuSets.Watcher"); }
    }
}
