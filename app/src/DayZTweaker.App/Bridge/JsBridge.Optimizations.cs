using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using DayZTweaker.Services;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    public async Task<string> getWindowsTweaks()
    {
        try
        {
            var items = new List<object>();
            foreach (var t in WindowsTweakCatalog.All)
            {
                string state = "NotApplied";
                string? diagnostic = null;
                bool canRestore = false;
                if (t.Implemented && Enum.TryParse<OptimizationId>(t.Id, out var oid))
                {
                    var opt = _optimizations.Get(oid);
                    if (opt is not null)
                    {
                        state = (await opt.GetStateAsync()).ToString();
                        diagnostic = (opt as IOptimizationDiagnostics)?.Diagnostic;
                        canRestore = await opt.CanRestoreAsync();
                    }
                }
                var addition = AdditionalTweakCatalog.All.FirstOrDefault(x => x.Info.Id == t.Id);
                items.Add(new { t.Id, t.Name, t.Description, t.Impact, t.Implemented, state, diagnostic, canRestore,
                    englishName = addition?.EnglishName, englishDescription = addition?.EnglishDescription, manualOnly = addition is not null || t.Id == nameof(OptimizationId.DataUsageOnDemand) });
            }
            return Ok(items);
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    private static string TweakName(string id) =>
        WindowsTweakCatalog.All.FirstOrDefault(t => t.Id == id)?.Name ?? id;

    private static void LogTweakFailure(string context, OptimizationResult result)
    {
        var message = context + " — " + (string.IsNullOrWhiteSpace(result.Message)
            ? $"Состояние: {result.State}; команда не вернула описание ошибки." : result.Message);
        if (result.State == OptimizationState.Unsupported) CrashLog.Warn(message);
        else CrashLog.Error(message);
    }

    public async Task<string> applyOptimization(string id)
    {
        if (!Enum.TryParse<OptimizationId>(id, out var oid)) return Err("Неизвестная оптимизация");
        var opt = _optimizations.Get(oid);
        if (opt is null) return Err("Этот твик ещё в разработке");
        try
        {
            var r = await opt.ApplyAsync();
            if (!r.Success)
                LogTweakFailure($"Не удалось применить твик: {TweakName(id)}", r);
            Log("tweak", "apply", TweakName(id), r.Success ? "ok" : "fail", r.Message);
            return Ok(r);
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Исключение при применении твика: {TweakName(id)}", ex);
            Log("tweak", "apply", TweakName(id), "fail", ex.Message);
            return Err(ex.Message);
        }
    }

    public async Task<string> restoreOptimization(string id)
    {
        if (!Enum.TryParse<OptimizationId>(id, out var oid)) return Err("Неизвестная оптимизация");
        var opt = _optimizations.Get(oid);
        if (opt is null) return Err("Этот твик ещё в разработке");
        try
        {
            var r = await opt.RestoreAsync();
            if (!r.Success)
                LogTweakFailure($"Не удалось откатить твик: {TweakName(id)}", r);
            Log("tweak", "restore", TweakName(id), r.Success ? "ok" : "fail", r.Message);
            return Ok(r);
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Исключение при откате твика: {TweakName(id)}", ex);
            Log("tweak", "restore", TweakName(id), "fail", ex.Message);
            return Err(ex.Message);
        }
    }

    public async Task<string> restoreAllOptimizations()
    {
        try
        {
            var r = await _optimizations.RestoreAllAsync();
            var restored = r.Count(x => x.Ok);
            var failed = r.Count(x => !x.Ok);
            if (failed > 0)
                CrashLog.Crash("Не удалось откатить часть твиков", null,
                    $"не откатилось: {failed} — " +
                    string.Join("; ", r.Where(x => !x.Ok).Select(x => $"{x.Id}: {x.Message}")));
            Log("restore", "restore-all", $"твиков: {restored}", failed == 0 ? "ok" : "fail",
                failed == 0 ? null : $"не удалось откатить: {failed}");
            return Ok(new
            {
                restored,
                items = r.Select(x => new { id = x.Id.ToString(), ok = x.Ok, message = x.Message })
            });
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Исключение при откате всех твиков", ex);
            return Err(ex.Message);
        }
    }

    // Touches VSS via PowerShell — run off the UI thread.
    public Task<string> verifyRestore() => Task.Run(() =>
    {
        try
        {
            var rep = SnapshotIntegrity.Check();
            bool restorePointPresent;
            try { restorePointPresent = SystemRestorePoint.ExistsForApp(); }
            catch { restorePointPresent = false; }

            Log("restore", "verify", $"снимков: {rep.Valid}/{rep.Total}",
                rep.Ok ? "ok" : "fail",
                rep.Ok ? null : string.Join("; ", rep.Issues.Select(i => i.Issue)));

            return Ok(new
            {
                restorePointPresent,
                snapshotTotal = rep.Total,
                snapshotValid = rep.Valid,
                issues = rep.Issues.Select(i => new { id = i.Id, issue = i.Issue })
            });
        }
        catch (Exception ex) { return Err(ex.Message); }
    });

    public string getCpuAffinity()
    {
        try
        {
            var plan = CpuTopology.Recommend();
            return Ok(new { mask = "0x" + plan.Mask.ToString("X"), threads = plan.LogicalCount, description = plan.Description });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    // Checkpoint-Computer can take seconds — run off the UI thread.
    public Task<string> createRestorePoint() => Task.Run(() =>
    {
        try
        {
            var (ok, msg) = SystemRestorePoint.Create("DayZTweaker: перед оптимизацией");
            if (ok) RememberRestorePointNow();
            else CrashLog.Crash("Не удалось создать точку восстановления", null, msg);
            Log("restore", "create-point", "точка восстановления Windows", ok ? "ok" : "fail", msg);
            return ok ? Ok(new { message = msg }) : Err(msg);
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Исключение при создании точки восстановления", ex);
            Log("restore", "create-point", "точка восстановления Windows", "fail", ex.Message);
            return Err(ex.Message);
        }
    });

    public Task<string> ensureRestorePoint() => Task.Run(() =>
    {
        try
        {
            var (ok, created, msg) = SystemRestorePoint.EnsureCreated("DayZTweaker: перед оптимизацией");
            if (ok && created) RememberRestorePointNow();
            else if (!ok) CrashLog.Crash("Не удалось создать точку восстановления", null, msg);
            return ok ? Ok(new { created, message = msg }) : Err(msg);
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Исключение при создании точки восстановления", ex);
            return Err(ex.Message);
        }
    });

    private void RememberRestorePointNow()
    {
        try { _settings.Set(AppSettingsService.LastRestorePointUtc, DateTime.UtcNow.ToString("o")); }
        catch { }
    }

    /// <summary>
    /// Returns the last restore point's timestamp (ISO-8601 UTC) for the UI, or null.
    /// Prefers the value we stored when creating one; falls back to querying Windows once.
    /// </summary>
    public string getLastRestorePoint()
    {
        try
        {
            var stored = _settings.Get(AppSettingsService.LastRestorePointUtc);
            if (string.IsNullOrWhiteSpace(stored))
            {
                var win = SystemRestorePoint.LastCreated();
                if (win is { } dt)
                {
                    stored = dt.ToUniversalTime().ToString("o");
                    _settings.Set(AppSettingsService.LastRestorePointUtc, stored);
                }
            }
            return Ok(new { when = stored });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string rebootSystem()
    {
        try
        {
            var psi = new System.Diagnostics.ProcessStartInfo("shutdown", "/r /t 5 /c \"DayZTweaker: применение оптимизаций\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true
            };
            System.Diagnostics.Process.Start(psi);
            return Ok(new { message = "Система будет перезагружена." });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }
}
