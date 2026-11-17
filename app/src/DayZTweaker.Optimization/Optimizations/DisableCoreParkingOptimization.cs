using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisableCoreParkingOptimization : PowerCfgValueOptimization
{
    private const string CpMinCores = "0cc5b647-c1df-4637-891a-dec35c318583";

    public DisableCoreParkingOptimization(ISnapshotStore snap) : base(snap) { }

    public override OptimizationId Id => OptimizationId.DisableCoreParking;

    protected override IReadOnlyList<(string Setting, uint Desired, string Key)> Settings { get; } =
        new[] { (CpMinCores, 100u, "cpMinCores") };

    protected override string AppliedMessage => "Парковка ядер отключена (минимум активных ядер = 100%).";
    protected override string RestoredMessage => "Парковка ядер возвращена к настройке по умолчанию.";
}
