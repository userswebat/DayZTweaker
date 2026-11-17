using DayZTweaker.Optimization;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    // powercfg/powershell runs off the UI thread.
    public Task<string> getPowerSchemes() => Task.Run(() =>
    {
        try
        {
            var items = PowerManager.ListSchemes()
                .Select(s => new { s.Guid, s.Name, s.Active });
            return Ok(items);
        }
        catch (Exception ex) { CrashLog.Crash("Не удалось прочитать схемы питания", ex); return Err(ex.Message); }
    });

    public Task<string> setPowerScheme(string guid) => Task.Run(() =>
    {
        try
        {
            var ok = PowerManager.SetActive(guid);
            Log("power", "set-scheme", guid, ok ? "ok" : "fail");
            return ok ? Ok(new { ok = true }) : Err("Не удалось активировать схему.");
        }
        catch (Exception ex) { CrashLog.Crash($"Не удалось активировать схему питания: {guid}", ex); return Err(ex.Message); }
    });

    public Task<string> deletePowerScheme(string guid) => Task.Run(() =>
    {
        try
        {
            var (ok, msg) = PowerManager.Delete(guid);
            // Ожидаемый отказ (например, нельзя удалить активную схему) — это не краш.
            if (!ok) CrashLog.Warn($"Не удалось удалить схему питания: {msg}");
            Log("power", "delete-scheme", guid, ok ? "ok" : "fail", msg);
            return ok ? Ok(new { ok = true, message = msg }) : Err(msg);
        }
        catch (Exception ex) { CrashLog.Crash($"Не удалось удалить схему питания: {guid}", ex); return Err(ex.Message); }
    });

    public string getPowerSettings()
    {
        try
        {
            var s = PowerManager.ReadSettings();
            return Ok(new { hibernation = s.Hibernation, throttlingDisabled = s.PowerThrottlingDisabled });
        }
        catch (Exception ex) { CrashLog.Crash("Не удалось прочитать настройки питания", ex); return Err(ex.Message); }
    }

    public Task<string> setPowerSetting(string key, bool enabled) => Task.Run(() =>
    {
        var target = key == "hibernation" ? "гибернация" : "power throttling";
        try
        {
            switch (key)
            {
                case "hibernation": PowerManager.SetHibernation(enabled); break;
                case "throttling": PowerManager.SetPowerThrottlingDisabled(enabled); break;
                default: return Err("Неизвестная настройка питания.");
            }
            Log("power", enabled ? "enable" : "disable", target, "ok");
            return Ok(new { ok = true });
        }
        catch (Exception ex)
        {
            CrashLog.Crash($"Не удалось изменить настройку питания: {key}", ex);
            Log("power", enabled ? "enable" : "disable", target, "fail", ex.Message);
            return Err(ex.Message);
        }
    });
}
