using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public abstract class PowerCfgValueOptimization : IOptimization
{
    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run;

    protected abstract IReadOnlyList<(string Setting, uint Desired, string Key)> Settings { get; }
    protected abstract string AppliedMessage { get; }
    protected abstract string RestoredMessage { get; }

    protected virtual string Subgroup => PowerCfg.SubProcessor;

    public abstract OptimizationId Id { get; }

    protected PowerCfgValueOptimization(ISnapshotStore snap, WindowsCommand? run = null) { _snap = snap; _run = run ?? ProcessRunner.Execute; }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public virtual Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(PowerCfg.Read(_run, Subgroup, Settings[0].Setting) is not null);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        var values = Settings.Select(s => (State: PowerCfg.Read(_run, Subgroup, s.Setting), s.Desired)).ToArray();
        if (values.All(v => v.State is null)) return Task.FromResult(OptimizationState.Unsupported);
        return Task.FromResult(values.All(v => v.State is { } s && s.Ac == v.Desired && s.Dc == v.Desired)
            ? OptimizationState.Applied : OptimizationState.NotApplied);
    }
    private async Task<PowerSettingSnapshot?> Original(string key, CancellationToken ct)
    {
        var json = await _snap.LoadAsync<System.Text.Json.JsonElement>(Id, key, ct);
        if (json.ValueKind != System.Text.Json.JsonValueKind.Object ||
            !json.TryGetProperty("Ac", out _) || !json.TryGetProperty("Dc", out _)) return null;
        var value = System.Text.Json.JsonSerializer.Deserialize<PowerSettingSnapshot>(json);
        return value is not null && Guid.TryParse(value.SchemeGuid, out _) ? value : null;
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        foreach (var (setting, desired, key) in Settings)
        {
            var current = PowerCfg.Read(_run, Subgroup, setting);
            if (current is null) return new(false, OptimizationState.Unknown, "Не удалось прочитать AC/DC и схему питания.");
            if (await _snap.ExistsAsync(Id, key, ct) && await Original(key, ct) is null)
                return new(false, OptimizationState.Unknown, "Старый снимок не содержит схему и DC. Он сохранён для ручного восстановления.");
            await _snap.SaveIfAbsentAsync(Id, key, current, ct);
            var original = (await Original(key, ct))!;
            if (!string.Equals(current.SchemeGuid, original.SchemeGuid, StringComparison.OrdinalIgnoreCase))
                return new(false, OptimizationState.Unknown, "Сначала восстановите исходную схему питания.");
            if (!PowerCfg.Write(_run, Subgroup, setting, new(current.SchemeGuid, desired, desired)))
                return new(false, OptimizationState.PartiallyApplied, "Не все параметры питания изменены; снимок сохранён.");
        }
        return new(true, OptimizationState.Applied, AppliedMessage);
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        foreach (var (setting, _, key) in Settings)
        {
            if (!await _snap.ExistsAsync(Id, key, ct)) continue;
            var original = await Original(key, ct);
            if (original is null) return new(false, OptimizationState.Unknown, "Снимок не содержит схему и DC; автоматический откат невозможен.");
            if (!PowerCfg.Write(_run, Subgroup, setting, original))
                return new(false, OptimizationState.PartiallyApplied, "Не удалось восстановить AC/DC; снимок сохранён.");
            await _snap.DeleteAsync(Id, key, ct);
        }
        return new(true, OptimizationState.NotApplied, RestoredMessage);
    }
}
