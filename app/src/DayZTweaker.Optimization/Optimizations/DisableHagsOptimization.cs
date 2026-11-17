using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisableHagsOptimization : IOptimization
{
    private const string SubKey = @"SYSTEM\CurrentControlSet\Control\GraphicsDrivers";
    private const string ValueName = "HwSchMode";
    private const string SnapKey = "HwSchMode";

    private readonly ISnapshotStore _snapshots;
    public OptimizationId Id => OptimizationId.DisableHags;

    public DisableHagsOptimization(ISnapshotStore snapshots) => _snapshots = snapshots;

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snapshots.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default)
    {
        using var key = Registry.LocalMachine.OpenSubKey(SubKey);
        return Task.FromResult(key?.GetValue(ValueName) is not null);
    }

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        using var key = Registry.LocalMachine.OpenSubKey(SubKey);
        var v = key?.GetValue(ValueName);
        if (v is null) return Task.FromResult(OptimizationState.Unsupported);
        return Task.FromResult(Convert.ToInt32(v) == 1
            ? OptimizationState.Applied
            : OptimizationState.NotApplied);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var snap = RegistryHelper.Capture(Registry.LocalMachine, SubKey, ValueName);
        await _snapshots.SaveIfAbsentAsync(Id, SnapKey, snap, ct);

        RegistryHelper.Write(Registry.LocalMachine, SubKey, ValueName, 1, RegistryValueKind.DWord);
        return new OptimizationResult(true, OptimizationState.Applied,
            "Аппаратное планирование GPU (HAGS) отключено. Требуется перезагрузка.");
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        var snap = await _snapshots.LoadAsync<RegistryValueSnapshot>(Id, SnapKey, ct);
        if (snap is null)
            return new OptimizationResult(false, OptimizationState.Unknown,
                "Нет снимка для восстановления.");

        RegistryHelper.RestoreFrom(snap);
        await _snapshots.DeleteAsync(Id, SnapKey, ct);
        return new OptimizationResult(true, OptimizationState.NotApplied,
            "Аппаратное планирование GPU (HAGS) восстановлено. Требуется перезагрузка.");
    }
}
