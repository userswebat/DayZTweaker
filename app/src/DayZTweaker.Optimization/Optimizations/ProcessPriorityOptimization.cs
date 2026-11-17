using System.Diagnostics;
using Microsoft.Win32;
using DayZTweaker.Core;
using DayZTweaker.Core.Logging;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class ProcessPriorityOptimization : IOptimization
{
    // IFEO: Windows применяет этот приоритет к процессу при КАЖДОМ запуске —
    // запускать игру для применения не нужно.
    private const string IfeoPerfOptions =
        @"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\DayZ_x64.exe\PerfOptions";
    private const string CpuPriorityValue = "CpuPriorityClass";
    private const int AboveNormal = 6; // 1=Idle, 2=Normal, 3=High, 5=BelowNormal, 6=AboveNormal

    private const string SnapKey = "ifeo";
    private const string AutoKey = "auto";

    private readonly ISnapshotStore _snap;
    public OptimizationId Id => OptimizationId.DayZProcessPriority;

    public ProcessPriorityOptimization(ISnapshotStore snap) => _snap = snap;

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) => Task.FromResult(true);

    private static bool IfeoApplied()
    {
        using var key = Registry.LocalMachine.OpenSubKey(IfeoPerfOptions);
        return key?.GetValue(CpuPriorityValue) is { } v && Convert.ToInt32(v) == AboveNormal;
    }

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        if (IfeoApplied()) return Task.FromResult(OptimizationState.Applied);
        foreach (var p in DayZProcess.GetRunning())
        {
            try
            {
                if (p.PriorityClass is ProcessPriorityClass.AboveNormal or ProcessPriorityClass.High)
                    return Task.FromResult(OptimizationState.Applied);
            }
            catch (Exception ex) { Log.Error(ex, "ProcessPriority.GetState"); }
        }
        return Task.FromResult(OptimizationState.NotApplied);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        // 1) Закрепляем приоритет в реестре (IFEO) — применится при каждом запуске DayZ.
        try
        {
            await _snap.SaveIfAbsentAsync(Id, SnapKey,
                RegistryHelper.Capture(Registry.LocalMachine, IfeoPerfOptions, CpuPriorityValue), ct);
            RegistryHelper.Write(Registry.LocalMachine, IfeoPerfOptions, CpuPriorityValue, AboveNormal, RegistryValueKind.DWord);
            await _snap.SaveAsync(Id, AutoKey, true, ct);
        }
        catch (Exception ex)
        {
            Log.Error(ex, "ProcessPriority.ApplyIfeo");
            return new OptimizationResult(false, OptimizationState.NotApplied,
                "Не удалось закрепить приоритет в реестре (нужны права администратора).");
        }

        // 2) Если DayZ уже запущена — применяем сразу.
        int live = 0;
        foreach (var p in DayZProcess.GetRunning())
        {
            try { p.PriorityClass = ProcessPriorityClass.AboveNormal; live++; }
            catch (Exception ex) { Log.Error(ex, "ProcessPriority.ApplyLive"); }
        }

        var msg = live > 0
            ? "Приоритет DayZ повышен до «Выше среднего» и закреплён для будущих запусков."
            : "Приоритет закреплён — DayZ будет запускаться с приоритетом «Выше среднего».";
        return new OptimizationResult(true, OptimizationState.Applied, msg);
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        var snap = await _snap.LoadAsync<RegistryValueSnapshot>(Id, SnapKey, ct);
        if (snap is null)
            return new OptimizationResult(true, OptimizationState.NotApplied, "Нет снимка — параметры процесса не менялись.");
        RegistryHelper.RestoreFrom(snap);
        await _snap.DeleteAsync(Id, SnapKey, ct);
        await _snap.DeleteAsync(Id, AutoKey, ct);

        foreach (var p in DayZProcess.GetRunning())
        {
            try { p.PriorityClass = ProcessPriorityClass.Normal; }
            catch (Exception ex) { Log.Error(ex, "ProcessPriority.Restore"); }
        }
        return new OptimizationResult(true, OptimizationState.NotApplied, "Приоритет DayZ возвращён к обычному.");
    }

    // Вызывается фоновым вотчером в момент старта DayZ.
    public static void ApplyToProcess(Process p)
    {
        try { p.PriorityClass = ProcessPriorityClass.AboveNormal; }
        catch (Exception ex) { Log.Error(ex, "ProcessPriority.Watcher"); }
    }
}
