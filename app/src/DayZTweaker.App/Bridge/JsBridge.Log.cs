using DayZTweaker.Services;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    private readonly ActionLogService _log = new();

    private void Log(string category, string action, string target, string result, string? detail = null)
    {
        try { _log.Add(category, action, target, result, detail); }
        catch { }
    }

    public string getActionLog(int limit)
    {
        try { return Ok(_log.Read(limit <= 0 ? ActionLogService.Cap : limit)); }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string clearActionLog()
    {
        try { _log.Clear(); return Ok(new { cleared = true }); }
        catch (Exception ex) { return Err(ex.Message); }
    }
}
