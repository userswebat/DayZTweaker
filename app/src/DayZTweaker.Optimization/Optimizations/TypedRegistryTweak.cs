using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed record TypedRegistryValue(
    RegistryKey Hive, string SubKey, string Name, object AppliedValue, RegistryValueKind Kind,
    object? DisabledValue = null, bool HasDisabledValue = false);

public sealed class TypedRegistryTweak : IOptimization
{
    private readonly IReadOnlyList<TypedRegistryValue> _values;
    private readonly ISnapshotStore _snap;
    private readonly RegistryTweakRestoration _restoration;
    public OptimizationId Id { get; }

    public TypedRegistryTweak(OptimizationId id, ISnapshotStore snap, params TypedRegistryValue[] values)
    {
        Id = id; _snap = snap; _values = values;
        _restoration = new(id, snap, values.Select(v => new RegistryTweakEntry(
            v.Hive, v.SubKey, v.Name, v.AppliedValue, v.Kind,
            v.DisabledValue, v.HasDisabledValue)).ToArray());
    }

    public Task<bool> CanRestoreAsync(CancellationToken ct = default) => _restoration.CanRestoreAsync(ct);

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) => Task.FromResult(true);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        int applied = 0;
        foreach (var v in _values)
        {
            using var key = v.Hive.OpenSubKey(v.SubKey);
            var cur = key?.GetValue(v.Name);
            if (cur is not null &&
                string.Equals(cur.ToString(), v.AppliedValue.ToString(), StringComparison.OrdinalIgnoreCase))
                applied++;
        }
        var state = applied == 0 ? OptimizationState.NotApplied
                  : applied == _values.Count ? OptimizationState.Applied
                  : OptimizationState.PartiallyApplied;
        return Task.FromResult(state);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        for (int i = 0; i < _values.Count; i++)
        {
            var v = _values[i];
            await _snap.SaveIfAbsentAsync(Id, SnapKey(i),
                RegistryHelper.Capture(v.Hive, v.SubKey, v.Name), ct);
            RegistryHelper.Write(v.Hive, v.SubKey, v.Name, v.AppliedValue, v.Kind);
        }
        return new OptimizationResult(true, OptimizationState.Applied);
    }

    public Task<OptimizationResult> RestoreAsync(CancellationToken ct = default) =>
        _restoration.RestoreAsync(GetStateAsync, ct);

    private string SnapKey(int i) => $"v{i}";
}
