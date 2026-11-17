using System.Text.Json;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class DefenderExclusionOptimization : IOptimization, IOptimizationDiagnostics
{
    private const string ProcessExe = "DayZ_x64.exe";
    private const string SnapKey = "path";
    public sealed record DefenderState(string Path, bool HadPath, bool HadProcess);
    private sealed record Preferences(string[]? ExclusionPath, string[]? ExclusionProcess);
    private sealed record ReadResult(Preferences? Value, OptimizationState State, string? Error = null);
    private readonly Func<string?> _gameDir;
    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run;
    public OptimizationId Id => OptimizationId.DefenderExclusion;
    public string? Diagnostic { get; private set; }
    public DefenderExclusionOptimization(Func<string?> gameDir, ISnapshotStore snap, WindowsCommand? run = null)
    { _gameDir = gameDir; _snap = snap; _run = run ?? ProcessRunner.Execute; }
    private ReadResult Read()
    {
        var result = ProcessRunner.PowerShell(_run,
            "Get-MpPreference | Select-Object ExclusionPath,ExclusionProcess | ConvertTo-Json -Compress");
        if (result.Code != 0)
        {
            var status = ProcessRunner.PowerShell(_run,
                "Get-MpComputerStatus | Select-Object AMServiceEnabled,AMRunningMode | ConvertTo-Json -Compress");
            bool stopped = false;
            if (status.Code == 0)
            {
                try
                {
                    using var doc = JsonDocument.Parse(status.Out);
                    var root = doc.RootElement;
                    stopped = root.ValueKind == JsonValueKind.Object &&
                        ((root.TryGetProperty("AMServiceEnabled", out var enabled) && enabled.ValueKind == JsonValueKind.False) ||
                         (root.TryGetProperty("AMRunningMode", out var mode) && mode.ValueKind == JsonValueKind.String &&
                          string.Equals(mode.GetString(), "Not running", StringComparison.OrdinalIgnoreCase)));
                }
                catch (JsonException) { }
            }
            if (stopped)
                return new(null, OptimizationState.Unsupported, "Защитник Windows остановлен. Исключения недоступны.");
            return new(null, OptimizationState.Unknown, ProcessRunner.Failure("Get-MpPreference", result));
        }
        try
        {
            using var doc = JsonDocument.Parse(result.Out);
            // A successful but incomplete response must not become an empty original snapshot.
            var root = doc.RootElement;
            if (root.ValueKind == JsonValueKind.Object && root.TryGetProperty("ExclusionPath", out _) &&
                root.TryGetProperty("ExclusionProcess", out _) && root.Deserialize<Preferences>() is { } prefs)
                return new(prefs, OptimizationState.NotApplied);
        }
        catch (JsonException) { }
        return new(null, OptimizationState.Unknown, "Get-MpPreference: некорректный ответ; не удалось прочитать исключения.");
    }
    private static bool Contains(string[]? values, string text) => values?.Any(v =>
        v is not null && string.Equals(v.TrimEnd('\\', '/'), text.TrimEnd('\\', '/'), StringComparison.OrdinalIgnoreCase)) == true;
    private string? Change(string operation, string option, string value)
    {
        var command = operation + "-MpPreference -" + option;
        var result = ProcessRunner.PowerShell(_run, command + " '" + value.Replace("'", "''") + "'");
        return result.Code == 0 ? null : ProcessRunner.Failure(command, result);
    }
    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public async Task<bool> IsSupportedAsync(CancellationToken ct = default) => await GetStateAsync(ct) != OptimizationState.Unsupported;
    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var dir = _gameDir();
        if (string.IsNullOrWhiteSpace(dir))
        {
            Diagnostic = "Папка игры DayZ не найдена.";
            return Task.FromResult(OptimizationState.Unsupported);
        }
        var read = Read(); Diagnostic = read.Error;
        return Task.FromResult(read.Value is not { } prefs ? read.State :
            Contains(prefs.ExclusionPath, dir) && Contains(prefs.ExclusionProcess, ProcessExe)
                ? OptimizationState.Applied : OptimizationState.NotApplied);
    }
    private async Task<DefenderState?> Original(CancellationToken ct)
    {
        var json = await _snap.LoadAsync<JsonElement>(Id, SnapKey, ct);
        if (json.ValueKind != JsonValueKind.Object || !json.TryGetProperty("HadPath", out _) ||
            !json.TryGetProperty("HadProcess", out _)) return null;
        try { return json.Deserialize<DefenderState>(); } catch (JsonException) { return null; }
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var dir = _gameDir();
        if (string.IsNullOrWhiteSpace(dir))
            return Failure(OptimizationState.Unsupported, "Папка игры DayZ не найдена.");
        var read = Read();
        if (read.Value is not { } prefs) return Failure(read.State, read.Error!);
        if (await _snap.ExistsAsync(Id, SnapKey, ct))
        {
            var old = await Original(ct);
            if (old is null || !string.Equals(old.Path, dir, StringComparison.OrdinalIgnoreCase))
                return new(false, OptimizationState.Unknown, "Сначала восстановите прежнее исключение; снимок сохранён.");
        }
        await _snap.SaveIfAbsentAsync(Id, SnapKey,
            new DefenderState(dir, Contains(prefs.ExclusionPath, dir), Contains(prefs.ExclusionProcess, ProcessExe)), ct);
        string? error = null;
        if (!Contains(prefs.ExclusionPath, dir)) error = Change("Add", "ExclusionPath", dir);
        if (error is null && !Contains(prefs.ExclusionProcess, ProcessExe)) error = Change("Add", "ExclusionProcess", ProcessExe);
        if (error is not null)
            return Failure(OptimizationState.PartiallyApplied, error + "; снимок сохранён.");
        var after = Read();
        if (after.Value is not { } actual || !Contains(actual.ExclusionPath, dir) || !Contains(actual.ExclusionProcess, ProcessExe))
            return Failure(OptimizationState.PartiallyApplied,
                "Исключения применены не полностью; снимок сохранён." + (after.Error is null ? "" : " " + after.Error));
        Diagnostic = null;
        return new(true, OptimizationState.Applied, "Исключения DayZ добавлены.");
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, SnapKey, ct)) return new(true, OptimizationState.NotApplied, "Нет изменений приложения для отката.");
        var old = await Original(ct);
        if (old is null || string.IsNullOrWhiteSpace(old.Path))
            return new(false, OptimizationState.Unknown, "Старый снимок не позволяет отделить исходные исключения; он сохранён.");
        var read = Read();
        if (read.Value is not { } prefs) return Failure(read.State, read.Error + " Снимок сохранён.");
        string? error = null;
        if (!old.HadPath && Contains(prefs.ExclusionPath, old.Path)) error = Change("Remove", "ExclusionPath", old.Path);
        if (error is null && !old.HadProcess && Contains(prefs.ExclusionProcess, ProcessExe))
            error = Change("Remove", "ExclusionProcess", ProcessExe);
        if (error is not null) return Failure(OptimizationState.PartiallyApplied, error + "; снимок сохранён.");
        var after = Read();
        if (after.Value is not { } actual || Contains(actual.ExclusionPath, old.Path) != old.HadPath ||
            Contains(actual.ExclusionProcess, ProcessExe) != old.HadProcess)
            return Failure(OptimizationState.PartiallyApplied, "Исключения не восстановлены полностью; снимок сохранён." +
                (after.Error is null ? "" : " " + after.Error));
        await _snap.DeleteAsync(Id, SnapKey, ct);
        Diagnostic = null;
        return new(true, OptimizationState.NotApplied, "Удалены только добавленные приложением исключения.");
    }
    private OptimizationResult Failure(OptimizationState state, string message)
    {
        Diagnostic = message;
        return new(false, state, message);
    }
}
