using System.Diagnostics;
using DayZTweaker.Optimization.Optimizations;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    // «Резервная копия» = точка восстановления Windows.
    // Get-ComputerRestorePoint / Checkpoint-Computer run off the UI thread (can take seconds).
    public Task<string> getBackups() => Task.Run(() =>
    {
        try
        {
            var items = SystemRestorePoint.List()
                .Select(p => new { seq = p.Sequence, name = p.Description, whenUtc = p.When.ToUniversalTime().ToString("o") });
            return Ok(items);
        }
        catch (Exception ex) { CrashLog.Crash("Не удалось прочитать точки восстановления", ex); return Err(ex.Message); }
    });

    public Task<string> createBackup() => Task.Run(() =>
    {
        try
        {
            var (ok, msg) = SystemRestorePoint.Create("DayZ Tweaker: ручной снимок");
            if (ok) RememberRestorePointNow();
            else CrashLog.Crash("Не удалось создать точку восстановления", null, msg);
            Log("restore", "create-point", "ручной снимок", ok ? "ok" : "fail", msg);
            return ok ? Ok(new { ok = true, message = msg }) : Err(msg);
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Исключение при создании точки восстановления", ex);
            return Err(ex.Message);
        }
    });

    public string openSystemRestore()
    {
        try
        {
            Process.Start(new ProcessStartInfo("rstrui.exe") { UseShellExecute = true });
            return Ok(new { ok = true });
        }
        catch (Exception ex) { CrashLog.Crash("Не удалось открыть «Восстановление системы»", ex); return Err(ex.Message); }
    }
}
