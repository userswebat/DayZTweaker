using System.Text.RegularExpressions;
using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class ServiceStartupOptimization : IOptimization, IOptimizationDiagnostics
{
    public sealed record ServiceState(int StartValue, bool WasRunning);
    private sealed record Probe(int? State, bool Missing = false, string? Error = null);
    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run = ProcessRunner.Execute;
    private readonly Func<string, int, (int Code, string Out, string Err)> _configure =
        (service, start) => ServiceConfiguration.ChangeStartType(service, start);
    private readonly Func<string, int?> _readStart = StartValue;
    private readonly IReadOnlyList<string> _services;
    public OptimizationId Id { get; }
    public string? Diagnostic { get; private set; }
    public ServiceStartupOptimization(OptimizationId id, ISnapshotStore snap, params string[] services)
    { Id = id; _snap = snap; _services = services; }
    internal ServiceStartupOptimization(OptimizationId id, ISnapshotStore snap, WindowsCommand run,
        Func<string, int?> readStart, params string[] services) : this(id, snap, services)
    {
        _run = run; _readStart = readStart;
        _configure = (service, start) => run("sc", $"config {service} start= {StartupArgument(start)}");
    }
    private static string? StartupArgument(int start) => start switch
    { 0 => "boot", 1 => "system", 2 => "auto", 3 => "demand", 4 => "disabled", _ => null };
    private static string SnapKey(string service) => "state:" + service;
    private static int? StartValue(string service)
    {
        using var k = Registry.LocalMachine.OpenSubKey($@"SYSTEM\CurrentControlSet\Services\{service}");
        return k?.GetValue("Start") is { } v ? Convert.ToInt32(v) : null;
    }
    private Probe Query(string service)
    {
        var result = _run("sc", "query " + service);
        if (result.Code == 1060) return new(null, Missing: true);
        if (result.Code != 0) return new(null, Error: ProcessRunner.Failure("sc query " + service, result));
        // State is a numeric SCM value. Neither the label nor the state name must be English.
        var matches = Regex.Matches(result.Out, @"(?m)^[^\S\r\n]*[^:\r\n]+:[^\S\r\n]*([1-7])[^\S\r\n]+[\p{L}_]+[^\S\r\n]*\r?$");
        if (matches.Count == 1) return new(int.Parse(matches[0].Groups[1].Value));
        // Short symbolic output is accepted for isolated command adapters.
        return result.Out.Trim().ToUpperInvariant() switch
        {
            "STOPPED" => new(1), "RUNNING" => new(4),
            _ => new(null, Error: "Не удалось распознать состояние службы " + service + ": " + result.Out.Trim())
        };
    }
    private async Task<Probe> WaitStable(string service, int? desired, CancellationToken ct)
    {
        Probe last = new(null);
        const int attempts = 21;
        for (int i = 0; i < attempts; i++)
        {
            ct.ThrowIfCancellationRequested(); last = Query(service);
            if (last.Missing || last.Error is not null) return last;
            if (desired is null ? last.State is 1 or 4 : last.State == desired) return last;
            if (i < attempts - 1) await Task.Delay(250, ct);
        }
        return last with { Error = "Служба " + service + ": состояние ещё не стабилизировалось (" + last.State + ")." };
    }
    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public async Task<bool> IsSupportedAsync(CancellationToken ct = default) => await GetStateAsync(ct) != OptimizationState.Unsupported;
    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        int present = 0, disabled = 0; var errors = new List<string>();
        foreach (var service in _services)
        {
            ct.ThrowIfCancellationRequested(); var probe = Query(service); if (probe.Missing) continue;
            present++;
            if (probe.Error is not null) { errors.Add(probe.Error); continue; }
            try
            {
                var start = _readStart(service);
                if (start is null) errors.Add("Не удалось прочитать режим запуска службы " + service);
                else if (start == 4 && probe.State == 1) disabled++;
            }
            catch (Exception ex) { errors.Add(service + ": " + ex.Message); }
        }
        Diagnostic = present == 0 ? "Службы не установлены: " + string.Join(", ", _services) + "." : errors.Count > 0 ? string.Join("; ", errors) : null;
        return Task.FromResult(present == 0 ? OptimizationState.Unsupported : errors.Count > 0 ? OptimizationState.Unknown :
            disabled == present ? OptimizationState.Applied : disabled > 0 ? OptimizationState.PartiallyApplied : OptimizationState.NotApplied);
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        int present = 0, ok = 0, changed = 0; var errors = new List<string>(); var missing = new List<string>();
        foreach (var service in _services)
        {
            ct.ThrowIfCancellationRequested();
            var probe = await WaitStable(service, null, ct);
            if (probe.Missing) { missing.Add(service); continue; }
            present++;
            if (probe.Error is not null) { errors.Add(probe.Error); continue; }
            int? start;
            try { start = _readStart(service); }
            catch (Exception ex) { errors.Add(service + ": " + ex.Message); continue; }
            if (start is null) { errors.Add("Не удалось прочитать режим запуска службы " + service); continue; }
            if (start == 4 && probe.State == 1) { ok++; continue; }
            await _snap.SaveIfAbsentAsync(Id, SnapKey(service), new ServiceState(start.Value, probe.State == 4), ct);
            var configured = _configure(service, 4);
            if (configured.Code != 0) { errors.Add(ProcessRunner.Failure("ChangeServiceConfigW " + service, configured)); continue; }
            changed++;
            if (probe.State == 4)
            {
                var stopped = _run("sc", "stop " + service);
                if (stopped.Code != 0 && stopped.Code != 1062)
                { errors.Add(ProcessRunner.Failure("sc stop " + service, stopped)); continue; }
            }
            var after = await WaitStable(service, 1, ct);
            if (after.Missing || after.Error is not null) { errors.Add(after.Error ?? "Служба не установлена: " + service); continue; }
            if (_readStart(service) != 4) { errors.Add("Не подтверждён режим запуска службы " + service); continue; }
            ok++;
        }
        if (present == 0)
        {
            Diagnostic = "Службы не установлены: " + string.Join(", ", missing) + ".";
            return new(false, OptimizationState.Unsupported, Diagnostic);
        }
        if (errors.Count > 0)
        {
            Diagnostic = string.Join("; ", errors);
            return new(false, ok > 0 || changed > 0 ? OptimizationState.PartiallyApplied : OptimizationState.Unknown, Diagnostic);
        }
        Diagnostic = null;
        return new(true, OptimizationState.Applied, "Службы отключены." +
            (missing.Count > 0 ? " Пропущены отсутствующие службы: " + string.Join(", ", missing) + "." : ""));
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        var errors = new List<string>();
        foreach (var service in _services)
        {
            ct.ThrowIfCancellationRequested();
            var original = await _snap.LoadAsync<ServiceState>(Id, SnapKey(service), ct); if (original is null) continue;
            var before = await WaitStable(service, null, ct);
            if (before.Missing || before.Error is not null)
            { errors.Add(before.Error ?? "Служба не установлена: " + service + "; снимок сохранён."); continue; }
            if (StartupArgument(original.StartValue) is null) { errors.Add(service + ": неизвестный режим запуска"); continue; }
            var configured = _configure(service, original.StartValue);
            if (configured.Code != 0) { errors.Add(ProcessRunner.Failure("ChangeServiceConfigW " + service, configured)); continue; }
            int targetState = original.WasRunning ? 4 : 1;
            if (before.State != targetState)
            {
                var action = original.WasRunning ? "start" : "stop";
                var result = _run("sc", action + " " + service);
                if (result.Code != 0 && result.Code != (original.WasRunning ? 1056 : 1062))
                { errors.Add(ProcessRunner.Failure("sc " + action + " " + service, result)); continue; }
            }
            var after = await WaitStable(service, targetState, ct);
            if (after.Missing || after.Error is not null || _readStart(service) != original.StartValue)
            { errors.Add(after.Error ?? service + ": состояние ещё не восстановлено"); continue; }
            await _snap.DeleteAsync(Id, SnapKey(service), ct);
        }
        Diagnostic = errors.Count > 0 ? string.Join("; ", errors) : null;
        return errors.Count == 0 ? new(true, OptimizationState.NotApplied, "Службы восстановлены либо не менялись приложением.")
            : new(false, OptimizationState.PartiallyApplied, Diagnostic);
    }
}
