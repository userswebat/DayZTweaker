using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DisableHibernationOptimization : IOptimization
{
    private const string SnapKey = "hibernationEnabled";
    private readonly ISnapshotStore _snap;
    private readonly Func<bool> _read;
    private readonly Action<bool> _write;

    public OptimizationId Id => OptimizationId.DisableHibernation;

    public DisableHibernationOptimization(ISnapshotStore snap)
        : this(snap, PowerManager.HibernationEnabled, PowerManager.SetHibernation) { }

    internal DisableHibernationOptimization(ISnapshotStore snap, Func<bool> read, Action<bool> write)
    {
        _snap = snap;
        _read = read;
        _write = write;
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(OperatingSystem.IsWindows());

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(_read() ? OptimizationState.NotApplied : OptimizationState.Applied);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        await _snap.SaveIfAbsentAsync(Id, SnapKey, _read(), ct);
        ct.ThrowIfCancellationRequested();
        try
        {
            _write(false);
            var state = await GetStateAsync(ct);
            return state == OptimizationState.Applied
                ? new(true, state, "Гибернация отключена. Требуется перезагрузка.")
                : new(false, state, "Не удалось отключить гибернацию; снимок сохранён.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return new(false, await GetStateAsync(ct), "Не удалось отключить гибернацию: " + ex.Message);
        }
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var original = await _snap.LoadAsync<bool?>(Id, SnapKey, ct);
        if (original is null)
            return new(false, OptimizationState.Unknown, "Нет снимка состояния гибернации.");

        ct.ThrowIfCancellationRequested();
        try
        {
            _write(original.Value);
            var state = await GetStateAsync(ct);
            var expected = original.Value ? OptimizationState.NotApplied : OptimizationState.Applied;
            if (state != expected)
                return new(false, state, "Не удалось восстановить состояние гибернации; снимок сохранён.");

            await _snap.DeleteAsync(Id, SnapKey, ct);
            return new(true, state, original.Value
                ? "Гибернация включена, как до применения твика. Требуется перезагрузка."
                : "Гибернация отключена, как до применения твика. Требуется перезагрузка.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return new(false, await GetStateAsync(ct), "Не удалось восстановить состояние гибернации: " + ex.Message);
        }
    }
}
