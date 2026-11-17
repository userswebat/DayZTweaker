using DayZTweaker.Services;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    private readonly CleanupService _cleanup = new();

    // Disk scanning/deletion runs off the UI thread so the window never freezes.
    public Task<string> getCleanupItems() => Task.Run(() =>
    {
        try
        {
            var items = _cleanup.Scan().Select(c => new { c.Id, c.Name, c.Hint, c.Bytes });
            return Ok(items);
        }
        catch (Exception ex) { CrashLog.Crash("Не удалось просканировать очистку", ex); return Err(ex.Message); }
    });

    public Task<string> cleanupItem(string id) => Task.Run(() =>
    {
        try
        {
            var freed = _cleanup.Clean(id);
            Log("cleanup", "clean", id, "ok", $"освобождено байт: {freed}");
            return Ok(new { freed });
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Ошибка очистки: {id}", ex);
            Log("cleanup", "clean", id, "fail", ex.Message);
            return Err(ex.Message);
        }
    });

    public Task<string> cleanupAll() => Task.Run(() =>
    {
        try
        {
            var freed = _cleanup.CleanAll();
            Log("cleanup", "clean-all", "все категории", "ok", $"освобождено байт: {freed}");
            return Ok(new { freed });
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Ошибка полной очистки", ex);
            Log("cleanup", "clean-all", "все категории", "fail", ex.Message);
            return Err(ex.Message);
        }
    });
}
