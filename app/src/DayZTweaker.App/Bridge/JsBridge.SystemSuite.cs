using System.Text.Json;
using DayZTweaker.Optimization;
using DayZTweaker.Services;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    private readonly ResourceInspectionService _resources = new();
    private readonly MemoryCleanupService _memoryCleanup = new();
    private ProcessControlService? _processControl;
    private ProcessControlService ProcessControl => LazyInitializer.EnsureInitialized(ref _processControl, () => new(_resources, _memoryCleanup));

    public Task<string> setProcessPriority(int pid, string priority) => Task.Run(() =>
    {
        try
        {
            var result = ProcessControl.SetPriority(pid, priority);
            Log("process", "priority", pid.ToString(), result.Ok ? "ok" : "fail", result.Message);
            return result.Ok ? Ok(new { message = result.Message }) : Err(result.Message);
        }
        catch (Exception ex) { Log("process", "priority", pid.ToString(), "fail", ex.Message); return Err(ex.Message); }
    });

    public Task<string> endProcess(int pid) => Task.Run(() =>
    {
        try
        {
            var result = ProcessControl.End(pid);
            Log("process", "end", pid.ToString(), result.Ok ? "ok" : "fail", result.Message);
            return result.Ok ? Ok(new { message = result.Message }) : Err(result.Message);
        }
        catch (Exception ex) { Log("process", "end", pid.ToString(), "fail", ex.Message); return Err(ex.Message); }
    });

    public Task<string> openProcessLocation(int pid) => Task.Run(() =>
    {
        try
        {
            var result = ProcessControl.OpenLocation(pid);
            Log("process", "open-location", pid.ToString(), result.Ok ? "ok" : "fail", result.Message);
            return result.Ok ? Ok(new { message = result.Message }) : Err(result.Message);
        }
        catch (Exception ex) { Log("process", "open-location", pid.ToString(), "fail", ex.Message); return Err(ex.Message); }
    });

    public Task<string> gameFocus() => Task.Run(() =>
    {
        try
        {
            var result = ProcessControl.GameFocus();
            Log("process", "game-focus", result.GameName ?? "DayZ", result.Errors.Count == 0 ? "ok" : "partial",
                $"Priority: {result.Priority}; freed bytes: {result.FreedBytes}; trimmed: {result.TrimmedProcesses}; {string.Join("; ", result.Errors)}");
            return Ok(result);
        }
        catch (Exception ex) { Log("process", "game-focus", "DayZ", "fail", ex.Message); return Err(ex.Message); }
    });

    public Task<string> freeMemory(bool trimProcesses) => Task.Run(() =>
    {
        try
        {
            var result = _memoryCleanup.FreeMemory(trimProcesses);
            return result.FatalError is { } error ? Err(error) : Ok(result);
        }
        catch (Exception ex) { return Err(ex.Message); }
    });
    public string getApplicationInfo() => Ok(new { version = typeof(JsBridge).Assembly.GetName().Version?.ToString(3),
        runtime = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription,
        architecture = System.Runtime.InteropServices.RuntimeInformation.ProcessArchitecture.ToString() });
    private readonly CleanupReviewService _cleanupReview = new();
    private NetworkDiagnosticsService? _networkDiagnostics;
    private NetworkDiagnosticsService NetworkDiagnostics => LazyInitializer.EnsureInitialized(ref _networkDiagnostics, () => new(_snapshots));
    public Task<string> getResourceInspection() => Task.Run(() =>
    { try { return Ok(_resources.Capture()); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> getInstalledApps() => Task.Run(() =>
    { try { return Ok(new InstalledAppsService().Read()); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> getNetworkAdapters() => Task.Run(async () =>
    { try { return Ok(await NetworkDiagnostics.GetAdaptersAsync()); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> benchmarkDns() => Task.Run(async () =>
    { try { return Ok(await NetworkDiagnostics.BenchmarkAsync()); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> diagnoseNetwork(string adapterId) => Task.Run(async () =>
    { try { return Ok(await NetworkDiagnostics.DiagnoseAsync(adapterId)); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> applyNetworkDns(string adapterId, string providerId) => Task.Run(async () =>
    {
        try { await NetworkDiagnostics.ApplyAsync(adapterId, providerId); Log("network", "dns", adapterId, "ok", providerId); return Ok(new { changed = true }); }
        catch (Exception ex) { Log("network", "dns", adapterId, "fail", ex.Message); return Err(ex.Message); }
    });
    public Task<string> restoreNetworkDns(string adapterId) => Task.Run(async () =>
    {
        try { await NetworkDiagnostics.RestoreAsync(adapterId); Log("network", "dns-restore", adapterId, "ok"); return Ok(new { restored = true }); }
        catch (Exception ex) { Log("network", "dns-restore", adapterId, "fail", ex.Message); return Err(ex.Message); }
    });
    public Task<string> previewCleanup() => Task.Run(() =>
    { try { return Ok(_cleanupReview.Preview()); } catch (Exception ex) { return Err(ex.Message); } });
    public Task<string> executeReviewedCleanup(string token, string selectionJson) => Task.Run(() =>
    {
        try
        {
            var ids = JsonSerializer.Deserialize<string[]>(selectionJson) ?? [];
            var result = _cleanupReview.Execute(token, ids);
            Log("cleanup", "reviewed-clean", string.Join(", ", ids), "ok", $"Deleted: {result.DeletedFiles}; skipped: {result.SkippedFiles}; bytes: {result.DeletedBytes}");
            return Ok(result);
        }
        catch (Exception ex) { Log("cleanup", "reviewed-clean", "selection", "fail", ex.Message); return Err(ex.Message); }
    });
}
