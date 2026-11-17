using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisableUsbSelectiveSuspendOptimization : PowerCfgValueOptimization
{
    private const string SubUsb = "2a737441-1930-4402-8d77-b2bebba308a3";
    private const string SelectiveSuspend = "48e6b7a6-50f5-4782-a5d4-53bb8f07e226";

    public DisableUsbSelectiveSuspendOptimization(ISnapshotStore snap) : base(snap) { }

    public override OptimizationId Id => OptimizationId.DisableUsbSelectiveSuspend;

    protected override string Subgroup => SubUsb;

    protected override IReadOnlyList<(string Setting, uint Desired, string Key)> Settings { get; } =
        new[] { (SelectiveSuspend, 0u, "usbss") };

    protected override string AppliedMessage => "Выборочное отключение USB выключено.";
    protected override string RestoredMessage => "Выборочное отключение USB возвращено к настройке по умолчанию.";
}
