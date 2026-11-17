using System.IO;
using System.Text.Json;
using DayZTweaker.Profile.Graphics;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    public string getGraphics()
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var settings = SettingsPath(folder);
            return Ok(new { settingsFile = Path.GetFileName(settings), items = _graphics.Read(settings, CfgPath(folder)) });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string applyGraphics(string changesJson)
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var changes = JsonSerializer.Deserialize<List<GraphicsChange>>(changesJson, JsonOpts) ?? new();
            _graphics.Write(SettingsPath(folder), CfgPath(folder),
                changes.Select(c => (c.Key, Enum.Parse<SettingFile>(c.File, true), c.Value)),
                BackupDir("GraphicsBackups"));
            Log("graphics", "apply", $"{changes.Count} настроек", "ok");
            return Ok(new { written = changes.Count });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    private sealed record GraphicsChange(string Key, string File, double Value);
}
