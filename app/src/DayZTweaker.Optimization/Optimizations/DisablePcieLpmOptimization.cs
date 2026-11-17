using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisablePcieLpmOptimization : PowerCfgValueOptimization
{
    private const string SubPciExpress = "501a4d13-42af-4429-9fd1-a8218c268e20";
    private const string Aspm = "ee12f906-d277-404b-b6da-e5fa1a576df5";

    public DisablePcieLpmOptimization(ISnapshotStore snap) : base(snap) { }

    public override OptimizationId Id => OptimizationId.DisablePcieLpm;

    protected override string Subgroup => SubPciExpress;

    protected override IReadOnlyList<(string Setting, uint Desired, string Key)> Settings { get; } =
        new[] { (Aspm, 0u, "aspm") };

    protected override string AppliedMessage => "Энергосбережение PCIe (ASPM) отключено.";
    protected override string RestoredMessage => "Энергосбережение PCIe возвращено к настройке по умолчанию.";
}
