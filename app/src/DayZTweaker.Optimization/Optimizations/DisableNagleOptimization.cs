using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisableNagleOptimization : IOptimization
{
    private const string Base = @"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces";
    private static readonly string[] ValueNames = { "TcpAckFrequency", "TCPNoDelay" };

    private readonly ISnapshotStore _snap;
    public OptimizationId Id => OptimizationId.DisableNagle;

    public DisableNagleOptimization(ISnapshotStore snap) => _snap = snap;

    private static IReadOnlyList<string> Interfaces()
    {
        using var key = Registry.LocalMachine.OpenSubKey(Base);
        return key?.GetSubKeyNames() ?? Array.Empty<string>();
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(Interfaces().Count > 0);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        var ifaces = Interfaces();
        if (ifaces.Count == 0) return Task.FromResult(OptimizationState.Unsupported);

        int applied = 0;
        foreach (var iface in ifaces)
        {
            using var k = Registry.LocalMachine.OpenSubKey($@"{Base}\{iface}");
            if (k?.GetValue("TcpAckFrequency") is { } a && Convert.ToInt32(a) == 1 &&
                k.GetValue("TCPNoDelay") is { } d && Convert.ToInt32(d) == 1)
                applied++;
        }
        return Task.FromResult(applied == 0 ? OptimizationState.NotApplied
            : applied == ifaces.Count ? OptimizationState.Applied
            : OptimizationState.PartiallyApplied);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var ifaces = Interfaces();
        if (ifaces.Count == 0)
            return new OptimizationResult(false, OptimizationState.Unsupported, "Сетевые интерфейсы не найдены.");

        foreach (var iface in ifaces)
            foreach (var name in ValueNames)
            {
                var sub = $@"{Base}\{iface}";
                await _snap.SaveIfAbsentAsync(Id, $"{iface}:{name}",
                    RegistryHelper.Capture(Registry.LocalMachine, sub, name), ct);
                RegistryHelper.Write(Registry.LocalMachine, sub, name, 1, RegistryValueKind.DWord);
            }
        return new OptimizationResult(true, OptimizationState.Applied,
            "Алгоритм Нейгла отключён на всех сетевых интерфейсах.");
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        foreach (var iface in Interfaces())
            foreach (var name in ValueNames)
            {
                var snap = await _snap.LoadAsync<RegistryValueSnapshot>(Id, $"{iface}:{name}", ct);
                if (snap is not null) { RegistryHelper.RestoreFrom(snap); await _snap.DeleteAsync(Id, $"{iface}:{name}", ct); }
            }
        return new OptimizationResult(true, OptimizationState.NotApplied,
            "Настройки Нейгла возвращены к значениям по умолчанию.");
    }
}
