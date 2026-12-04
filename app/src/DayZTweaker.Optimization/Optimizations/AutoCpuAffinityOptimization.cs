using System.Diagnostics;
using DayZTweaker.Core;
using DayZTweaker.Core.Logging;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class AutoCpuAffinityOptimization : IOptimization
{
    private const string AutoKey = "auto";

    private readonly ISnapshotStore _snap;
    public OptimizationId Id => OptimizationId.AutoCpuAffinity;

    public AutoCpuAffinityOptimization(ISnapshotStore snap) => _snap = snap;

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(CpuTopology.Recommend().LogicalCount > 0);

    public async Task<OptimizationState> GetStateAsync(CancellationToken ct = default) =>
        await _snap.LoadAsync<bool>(Id, AutoKey, ct)
            ? OptimizationState.Applied
            : OptimizationState.NotApplied;

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var plan = CpuTopology.Recommend();
        await _snap.SaveAsync(Id, AutoKey, true, ct);

        // Если DayZ уже запущена — применяем сразу; иначе это сделает фоновый вотчер при старте.
        int live = 0;
        foreach (var p in DayZProcess.GetRunning())
        {
            try { p.ProcessorAffinity = unchecked((IntPtr)(long)plan.Mask); live++; }
            catch (Exception ex) { Log.Error(ex, "AutoCpuAffinity.ApplyLive"); }
        }

        var msg = live > 0
            ? $"Привязка применена ({plan.Description}) и включена для будущих запусков."
            : $"Привязка включена ({plan.Description}) — применится автоматически при запуске DayZ.";
        return new OptimizationResult(true, OptimizationState.Applied, msg);
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, AutoKey, ct))
            return new OptimizationResult(true, OptimizationState.NotApplied, "Нет изменений приложения для отката.");
        await _snap.DeleteAsync(Id, AutoKey, ct);
        var all = DayZProcess.AllCoresMask();
        foreach (var p in DayZProcess.GetRunning())
        {
            try { p.ProcessorAffinity = all; }
            catch (Exception ex) { Log.Error(ex, "AutoCpuAffinity.Restore"); }
        }
        return new OptimizationResult(true, OptimizationState.NotApplied, "Привязка отключена, сброшена на все ядра.");
    }

    // Вызывается фоновым вотчером в момент старта DayZ.
    public static void ApplyTo(Process p)
    {
        try { p.ProcessorAffinity = unchecked((IntPtr)(long)CpuTopology.Recommend().Mask); }
        catch (Exception ex) { Log.Error(ex, "AutoCpuAffinity.Watcher"); }
    }
}
