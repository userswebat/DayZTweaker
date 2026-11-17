using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class HeterogeneousSchedulingOptimization : PowerCfgValueOptimization
{
    private const string SchedPolicy = "7f2f5cfa-f10c-4823-b5e1-e93ae85f46b5";
    private const string ShortSchedPolicy = "93b8b6dc-0698-4d1c-9ee4-0644e900c85d";

    public HeterogeneousSchedulingOptimization(ISnapshotStore snap) : base(snap) { }

    public override OptimizationId Id => OptimizationId.HeterogeneousScheduling;

    protected override IReadOnlyList<(string Setting, uint Desired, string Key)> Settings { get; } = new[]
    {
        (SchedPolicy, 1u, "schedPolicy"),
        (ShortSchedPolicy, 1u, "shortSchedPolicy"),
    };

    public override Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(CpuTopology.IsHeterogeneous() &&
                        PowerCfg.Read(ProcessRunner.Execute, PowerCfg.SubProcessor, SchedPolicy) is not null);

    protected override string AppliedMessage => "Планирование P/E настроено на производительные ядра.";
    protected override string RestoredMessage => "Политика планирования P/E восстановлена.";
}
