using DayZTweaker.Services;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    private readonly StartupManagerService _startup = new();

    public string getStartupItems()
    {
        try
        {
            var items = _startup.List()
                .Select(e => new { e.Id, e.Name, e.Command, e.Source, e.Scope, e.Enabled });
            return Ok(items);
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Не удалось прочитать автозагрузку", ex);
            return Err(ex.Message);
        }
    }

    public string setStartupEnabled(string id, bool enabled)
    {
        try
        {
            _startup.SetEnabled(id, enabled);
            Log("startup", enabled ? "enable" : "disable", id, "ok");
            return Ok(new { ok = true });
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Не удалось изменить автозапуск: {id}", ex);
            Log("startup", enabled ? "enable" : "disable", id, "fail", ex.Message);
            return Err(ex.Message);
        }
    }

    public string deleteStartupItem(string id)
    {
        try
        {
            _startup.Delete(id);
            Log("startup", "delete", id, "ok");
            return Ok(new { ok = true });
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Не удалось удалить из автозагрузки: {id}", ex);
            Log("startup", "delete", id, "fail", ex.Message);
            return Err(ex.Message);
        }
    }
}
