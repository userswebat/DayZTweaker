using System.IO;
using System.Text.Json;
using DayZTweaker.Profile.Binds;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    public string getBinds()
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var preset = _binds.ResolvePresetFile(folder);
            if (preset is null) return Err("Файл пресета биндов не найден");
            return Ok(new { file = Path.GetFileName(preset), binds = _binds.Load(preset) });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string setBind(string actionId, string buttonsJson)
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var preset = _binds.ResolvePresetFile(folder);
            if (preset is null) return Err("Файл пресета не найден");
            var btns = JsonSerializer.Deserialize<List<BindBtn>>(buttonsJson, JsonOpts) ?? new();
            _bindsParser.SetAction(preset, actionId,
                btns.Select(b => new BindButton(b.Code, b.Event, BindDevice.Other)),
                Path.Combine(Directory.CreateDirectory(BackupDir("BindBackups")).FullName,
                    Path.GetFileName(preset) + "." + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + ".bak"));
            return Ok(new { actionId, count = btns.Count });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string saveBinds(string changesJson)
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var preset = _binds.ResolvePresetFile(folder);
            if (preset is null) return Err("Файл пресета не найден");

            var changes = JsonSerializer.Deserialize<List<BindChange>>(changesJson, JsonOpts) ?? new();
            var map = changes.ToDictionary(
                c => c.ActionId,
                c => (IReadOnlyList<BindButton>)c.Buttons
                        .Select(b => new BindButton(b.Code, b.Event, BindDevice.Other)).ToList());

            _bindsParser.SaveKeyboardMouse(preset, map,
                Path.Combine(Directory.CreateDirectory(BackupDir("BindBackups")).FullName,
                    Path.GetFileName(preset) + "." + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + ".bak"));
            Log("binds", "save", $"{changes.Count} действий", "ok", Path.GetFileName(preset));
            return Ok(new { saved = changes.Count, file = Path.GetFileName(preset) });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string resetBindsToVanilla()
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            var preset = _binds.ResolvePresetFile(folder);
            if (preset is null) return Err("Файл пресета не найден");

            var existing = _bindsParser.Parse(preset).Actions
                .Select(a => a.Id).ToHashSet(StringComparer.Ordinal);

            var map = new Dictionary<string, IReadOnlyList<BindButton>>(StringComparer.Ordinal);
            foreach (var (id, codes) in VanillaBinds.Defaults)
            {
                if (!existing.Contains(id)) continue;
                map[id] = codes.Select(c => new BindButton(c, null, BindDevice.Other)).ToList();
            }
            if (map.Count == 0) return Err("В пресете не найдено стандартных действий для сброса");

            _bindsParser.SaveKeyboardMouse(preset, map,
                Path.Combine(Directory.CreateDirectory(BackupDir("BindBackups")).FullName,
                    Path.GetFileName(preset) + "." + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + ".bak"));
            Log("binds", "reset", $"{map.Count} действий", "ok", Path.GetFileName(preset));
            return Ok(new { reset = map.Count, file = Path.GetFileName(preset) });
        }
        catch (Exception ex)
        {
            Log("binds", "reset", "стандартные бинды", "fail", ex.Message);
            return Err(ex.Message);
        }
    }

    private sealed record BindBtn(string Code, string? Event);
    private sealed record BindChange(string ActionId, List<BindBtn> Buttons);
}
