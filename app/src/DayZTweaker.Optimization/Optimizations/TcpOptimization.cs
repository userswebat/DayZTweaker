using System.Text.Json;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class TcpOptimization : IOptimization
{
    public sealed record TcpState(string AutoTuningLevelLocal, string CongestionProvider);
    private const string SnapKey = "tcpGlobal";
    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run;
    public OptimizationId Id => OptimizationId.TcpOptimization;
    public TcpOptimization(ISnapshotStore snap, WindowsCommand? run = null) { _snap = snap; _run = run ?? ProcessRunner.Execute; }
    private static bool Valid(TcpState? state) => state?.AutoTuningLevelLocal is not null && state.CongestionProvider is not null &&
        new[] { "disabled", "highlyrestricted", "restricted", "normal", "experimental" }.Contains(state.AutoTuningLevelLocal.ToLowerInvariant()) &&
        new[] { "default", "ctcp", "dctcp", "cubic", "newreno" }.Contains(state.CongestionProvider.ToLowerInvariant());
    private TcpState? Read()
    {
        var (code, text, _) = ProcessRunner.PowerShell(_run,
            "Get-NetTCPSetting -SettingName Internet | Select-Object @{n='AutoTuningLevelLocal';e={[string]$_.AutoTuningLevelLocal}},@{n='CongestionProvider';e={[string]$_.CongestionProvider}} | ConvertTo-Json -Compress");
        if (code != 0) return null;
        try
        {
            var state = JsonSerializer.Deserialize<TcpState>(text);
            return Valid(state) ? new(state!.AutoTuningLevelLocal.ToLowerInvariant(), state.CongestionProvider.ToLowerInvariant()) : null;
        }
        catch (JsonException) { return null; }
    }
    private bool Write(TcpState state)
    {
        if (!Valid(state)) return false;
        var (first, _, _) = _run("netsh", "int tcp set global autotuninglevel=" + state.AutoTuningLevelLocal);
        var (second, _, _) = _run("netsh", "int tcp set supplemental template=internet congestionprovider=" + state.CongestionProvider);
        return first == 0 && second == 0 && Read() == state;
    }
    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) => Task.FromResult(Read() is not null);
    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        var state = Read();
        return Task.FromResult(state is null ? OptimizationState.Unknown :
            state == new TcpState("disabled", "ctcp") ? OptimizationState.Applied : OptimizationState.NotApplied);
    }
    private async Task<TcpState?> Original(CancellationToken ct)
    {
        var json = await _snap.LoadAsync<JsonElement>(Id, SnapKey, ct);
        if (json.ValueKind != JsonValueKind.Object) return null;
        var state = json.Deserialize<TcpState>();
        return Valid(state) ? state : null;
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var current = Read();
        if (current is null) return new(false, OptimizationState.Unsupported, "Не удалось прочитать параметры TCP.");
        if (await _snap.ExistsAsync(Id, SnapKey, ct) && await Original(ct) is null)
            return new(false, OptimizationState.Unknown, "Старый снимок TCP сохранён; автоматическое восстановление его формата не поддерживается.");
        await _snap.SaveIfAbsentAsync(Id, SnapKey, current, ct);
        return Write(new("disabled", "ctcp"))
            ? new(true, OptimizationState.Applied, "Параметры TCP применены и проверены.")
            : new(false, OptimizationState.PartiallyApplied, "Не все параметры TCP применены; исходный снимок сохранён.");
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, SnapKey, ct)) return new(true, OptimizationState.NotApplied, "TCP не менялся приложением.");
        var original = await Original(ct);
        if (original is null) return new(false, OptimizationState.Unknown, "Неполный старый снимок TCP: автоматический откат остановлен, снимок сохранён.");
        if (!Write(original)) return new(false, OptimizationState.PartiallyApplied, "TCP не восстановлен полностью; снимок сохранён.");
        await _snap.DeleteAsync(Id, SnapKey, ct);
        return new(true, OptimizationState.NotApplied, "Исходные параметры TCP восстановлены.");
    }
}
