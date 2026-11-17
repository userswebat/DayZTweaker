using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization;

public sealed class OptimizationRegistry
{
    private readonly Dictionary<OptimizationId, IOptimization> _map = new();
    private readonly ISnapshotStore _snapshots;

    public OptimizationRegistry(ISnapshotStore snapshots, Func<string?>? gameDir = null)
    {
        _snapshots = snapshots;
        Register(new DisableHagsOptimization(snapshots));

        foreach (var spec in RegistryTweakCatalog.All)
            Register(RegistryTweakCatalog.Build(spec, snapshots));

        foreach (var item in AdditionalTweakCatalog.All)
            Register(new GuardedRegistryOptimization(item.Spec, snapshots, () => AdditionalTweakCatalog.Unsupported(item)));
        Register(new DataUsageDemandOptimization(snapshots));

        Register(new PowerPlanOptimization(snapshots));
        Register(new DisableHibernationOptimization(snapshots));

        Register(new ProcessPriorityOptimization(snapshots));

        Register(new ServiceStartupOptimization(OptimizationId.DisableSysMain, snapshots, "SysMain"));

        Register(new CleanStartupOptimization(snapshots));

        Register(new AutoPagefileOptimization(snapshots));

        Register(new MemoryCompressionOptimization(snapshots));

        // Набор заведомо неиспользуемых в играх служб (отсутствующие просто пропускаются).
        Register(new ServiceStartupOptimization(OptimizationId.DisableUnusedServices, snapshots,
            "Fax", "RemoteRegistry", "RetailDemo", "MapsBroker"));

        Register(new AutoCpuAffinityOptimization(snapshots));

        Register(new CpuSetsOptimization(snapshots));

        Register(new DisableCoreParkingOptimization(snapshots));

        Register(new HeterogeneousSchedulingOptimization(snapshots));

        Register(new DisablePcieLpmOptimization(snapshots));

        Register(new DisableUsbSelectiveSuspendOptimization(snapshots));

        Register(new ServiceStartupOptimization(OptimizationId.DisableDrtp, snapshots, "DiagTrack", "DoSvc"));

        Register(new DisableNagleOptimization(snapshots));

        if (gameDir is not null)
            Register(new DefenderExclusionOptimization(gameDir, snapshots));

        Register(new SteamLaunchOptionsOptimization(snapshots));

        // --- Сеть: оптимизация стека TCP/IP ---
        Register(new TcpOptimization(snapshots));

        // --- Службы (отключаются и восстанавливаются через снимок состояния) ---
        Register(new ServiceStartupOptimization(OptimizationId.DisableXboxServices, snapshots,
            "XblAuthManager", "XblGameSave", "XboxNetApiSvc", "XboxGipSvc"));
        Register(new ServiceStartupOptimization(OptimizationId.DisableWindowsSearch, snapshots, "WSearch"));
        Register(new ServiceStartupOptimization(OptimizationId.DisableSensorServices, snapshots,
            "SensorService", "SensrSvc", "SensorDataService"));
        Register(new ServiceStartupOptimization(OptimizationId.DisableBiometrics, snapshots, "WbioSrvc"));
    }

    public async Task<IReadOnlyList<(OptimizationId Id, bool Ok, string? Message)>> RestoreAllAsync(
        CancellationToken ct = default)
    {
        var results = new List<(OptimizationId, bool, string?)>();
        foreach (var opt in _map.Values.OrderBy(o => o.Id == OptimizationId.WindowsPowerPlan ? 1 : 0))
        {
            ct.ThrowIfCancellationRequested();
            if ((await _snapshots.KeysAsync(opt.Id, ct)).Count == 0) continue;
            try { var r = await opt.RestoreAsync(ct); results.Add((opt.Id, r.Success, r.Message)); }
            catch (Exception ex) { results.Add((opt.Id, false, ex.Message)); }
        }
        return results;
    }

    private void Register(IOptimization opt) => _map[opt.Id] = opt;

    public IReadOnlyCollection<IOptimization> All => _map.Values;

    public IOptimization? Get(OptimizationId id) =>
        _map.TryGetValue(id, out var o) ? o : null;

    public async Task<bool> HasSnapshotAsync(OptimizationId id, CancellationToken ct = default) =>
        (await _snapshots.KeysAsync(id, ct)).Count > 0;
}
