using DayZTweaker.Core.Optimization;
using Microsoft.Win32;

namespace DayZTweaker.Optimization.Optimizations;

// Changes the startup type only. The running service and its counters are retained.
public sealed class DataUsageDemandOptimization : IOptimization, IOptimizationDiagnostics
{
    private readonly ISnapshotStore _store;
    private readonly Func<int?> _read;
    private readonly Func<int, (int Code, string Out, string Err)> _write;
    public OptimizationId Id => OptimizationId.DataUsageOnDemand;
    public string? Diagnostic { get; private set; }
    public DataUsageDemandOptimization(ISnapshotStore store) : this(store, () =>
    {
        using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\DusmSvc");
        return key?.GetValue("Start") is int value ? value : null;
    }, value => ServiceConfiguration.ChangeStartType("DusmSvc", value)) { }
    internal DataUsageDemandOptimization(ISnapshotStore store, Func<int?> read, Func<int, (int Code, string Out, string Err)> write)
    { _store = store; _read = read; _write = write; }
    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _store.KeysAsync(Id, ct)).Count > 0;

    public async Task<bool> IsSupportedAsync(CancellationToken ct = default) => await GetStateAsync(ct) != OptimizationState.Unsupported;
    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        try
        {
            var value = _read(); Diagnostic = value is null ? "Служба учёта использования данных не установлена." : null;
            return Task.FromResult(value is null ? OptimizationState.Unsupported : value == 3 ? OptimizationState.Applied : OptimizationState.NotApplied);
        }
        catch (Exception ex) { Diagnostic = ex.Message; return Task.FromResult(OptimizationState.Unknown); }
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        try
        {
            ct.ThrowIfCancellationRequested(); var value = _read();
            if (value is null) return new(false, OptimizationState.Unsupported, "Служба DusmSvc отсутствует.");
            await _store.SaveIfAbsentAsync(Id, "startup", value.Value, ct);
            var result = _write(3);
            if (result.Code != 0) return new(false, OptimizationState.Unknown, ProcessRunner.Failure("DusmSvc startup", result));
            var state = await GetStateAsync(ct); return new(state == OptimizationState.Applied, state, Diagnostic);
        }
        catch (Exception ex) when (ex is not OperationCanceledException) { return new(false, OptimizationState.Unknown, ex.Message); }
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        var keys = await _store.KeysAsync(Id, ct);
        if (!keys.Contains("startup")) return new(false, await GetStateAsync(ct), "Нет сохранённого исходного состояния.");
        int value = await _store.LoadAsync<int>(Id, "startup", ct);
        if (value is < 2 or > 4) return new(false, OptimizationState.Unknown, "Некорректный снимок режима запуска.");
        var result = _write(value);
        if (result.Code != 0) return new(false, OptimizationState.Unknown, ProcessRunner.Failure("DusmSvc restore", result));
        if (_read() != value) return new(false, OptimizationState.Unknown, "Режим запуска не восстановлен.");
        await _store.DeleteAsync(Id, "startup", ct);
        return new(true, await GetStateAsync(ct));
    }
}
