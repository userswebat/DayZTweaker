using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

// New policies have explicit applicability checks. Saved originals remain restorable
// after an OS/product change; fallback disable still requires a supported target.
public sealed class GuardedRegistryOptimization : IOptimization, IOptimizationDiagnostics
{
    private readonly RegistryTweakSpec _spec;
    private readonly ISnapshotStore _store;
    private readonly RegistryTweakRestoration _restoration;
    private readonly Func<string?> _unsupported;
    public OptimizationId Id => _spec.Id;
    public string? Diagnostic { get; private set; }
    public GuardedRegistryOptimization(RegistryTweakSpec spec, ISnapshotStore store, Func<string?> unsupported)
    {
        _spec = spec; _store = store; _unsupported = unsupported;
        _restoration = new(spec.Id, store, spec.Entries, IsSupportedAsync);
    }
    public Task<bool> CanRestoreAsync(CancellationToken ct = default) => _restoration.CanRestoreAsync(ct);
    public Task<bool> IsSupportedAsync(CancellationToken ct = default)
    { ct.ThrowIfCancellationRequested(); Diagnostic = _unsupported(); return Task.FromResult(Diagnostic is null); }
    public async Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        try
        {
            if (!await IsSupportedAsync(ct)) return OptimizationState.Unsupported;
            int matching = 0;
            foreach (var entry in _spec.Entries)
            {
                ct.ThrowIfCancellationRequested();
                using var key = entry.Hive.OpenSubKey(entry.SubKey);
                if (key?.GetValue(entry.Name) is { } value && key.GetValueKind(entry.Name) == entry.Kind &&
                    string.Equals(value.ToString(), entry.Value.ToString(), StringComparison.OrdinalIgnoreCase)) matching++;
            }
            return matching == _spec.Entries.Count ? OptimizationState.Applied : matching == 0 ? OptimizationState.NotApplied : OptimizationState.PartiallyApplied;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        { Diagnostic = ex.Message; return OptimizationState.Unknown; }
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        try
        {
            if (!await IsSupportedAsync(ct)) return new(false, OptimizationState.Unsupported, Diagnostic);
            // Capture all values before the first write; retain originals across repeated applies.
            for (int i = 0; i < _spec.Entries.Count; i++)
            {
                ct.ThrowIfCancellationRequested(); var entry = _spec.Entries[i];
                await _store.SaveIfAbsentAsync(Id, "v" + i, RegistryHelper.Capture(entry.Hive, entry.SubKey, entry.Name), ct);
            }
            foreach (var entry in _spec.Entries)
            { ct.ThrowIfCancellationRequested(); RegistryHelper.Write(entry.Hive, entry.SubKey, entry.Name, entry.Value, entry.Kind); }
            var state = await GetStateAsync(ct);
            return new(state == OptimizationState.Applied, state, Diagnostic);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        { Diagnostic = ex.Message; return new(false, OptimizationState.Unknown, Diagnostic); }
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        try
        {
            return await _restoration.RestoreAsync(GetStateAsync, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        { Diagnostic = ex.Message; return new(false, OptimizationState.Unknown, Diagnostic); }
    }
}
