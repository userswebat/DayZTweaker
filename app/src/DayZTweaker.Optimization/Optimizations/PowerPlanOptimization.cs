using System.Text.RegularExpressions;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed partial class PowerPlanOptimization : IOptimization
{
    private const string UltimateGuid = "e9a42b02-d5df-448d-aa00-03f14749eb61";
    private const string HighPerfGuid = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";
    private const string SnapKey = "activeScheme";

    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run;
    public OptimizationId Id => OptimizationId.WindowsPowerPlan;

    public PowerPlanOptimization(ISnapshotStore snap, WindowsCommand? run = null) { _snap = snap; _run = run ?? ProcessRunner.Execute; }

    [GeneratedRegex(@"([0-9a-fA-F\-]{36})")]
    private static partial Regex GuidRx();

    private string? ActiveScheme()
    {
        var (code, outp, _) = _run("powercfg", "/getactivescheme");
        if (code != 0) return null;
        var m = GuidRx().Match(outp);
        return m.Success ? m.Value.ToLowerInvariant() : null;
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(ActiveScheme() is not null);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        var cur = ActiveScheme();
        if (cur is null) return Task.FromResult(OptimizationState.Unsupported);
        bool applied = string.Equals(cur, UltimateGuid, StringComparison.OrdinalIgnoreCase)
                    || string.Equals(cur, HighPerfGuid, StringComparison.OrdinalIgnoreCase);
        return Task.FromResult(applied ? OptimizationState.Applied : OptimizationState.NotApplied);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var prev = ActiveScheme();
        if (prev is null)
            return new OptimizationResult(false, OptimizationState.Unsupported, "Не удалось прочитать план питания.");

        await _snap.SaveIfAbsentAsync(Id, SnapKey, prev, ct);

        _run("powercfg", "/duplicatescheme " + UltimateGuid);
        var (code, _, err) = _run("powercfg", "/setactive " + UltimateGuid);
        if (code == 0 && ActiveScheme() == UltimateGuid)
            return new OptimizationResult(true, OptimizationState.Applied,
                "План «Максимальная производительность» включён.");

        (code, _, err) = _run("powercfg", "/setactive " + HighPerfGuid);
        if (code != 0)
        {
            _run("powercfg", "/duplicatescheme " + HighPerfGuid);
            (code, _, err) = _run("powercfg", "/setactive " + HighPerfGuid);
        }
        if (code != 0 || ActiveScheme() != HighPerfGuid)
            return new OptimizationResult(false, OptimizationState.NotApplied,
                string.IsNullOrWhiteSpace(err) ? "powercfg не смог активировать план." : err.Trim());

        return new OptimizationResult(true, OptimizationState.Applied, "План «Высокая производительность» включён.");
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        var prev = await _snap.LoadAsync<string>(Id, SnapKey, ct);
        if (!Guid.TryParse(prev, out _))
            return new OptimizationResult(false, OptimizationState.Unknown, "Нет снимка плана питания.");

        var (code, _, err) = _run("powercfg", "/setactive " + prev);
        if (code != 0 || !string.Equals(ActiveScheme(), prev, StringComparison.OrdinalIgnoreCase))
            return new OptimizationResult(false, OptimizationState.Applied,
                string.IsNullOrWhiteSpace(err) ? "Не удалось вернуть план." : err.Trim());

        await _snap.DeleteAsync(Id, SnapKey, ct);
        return new OptimizationResult(true, OptimizationState.NotApplied, "Прежний план питания восстановлен.");
    }
}
