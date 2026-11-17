using System.Xml.Linq;

namespace DayZTweaker.Profile.Binds;

public sealed record BindView(
    string Id,
    string Label,
    string Category,
    bool Core,
    IReadOnlyList<BindChipView> Chips);

public sealed record BindChipView(string Code, string Label, string? KeyId, string Device, string? EventNote, string? Event);

public sealed class BindsViewService
{
    private readonly DayZBindsParser _parser = new();

    public string? ResolvePresetFile(string profileFolder)
    {
        var core = Directory.EnumerateFiles(profileFolder, "*.core.xml").FirstOrDefault();
        if (core is not null)
        {
            try
            {
                var file = (string?)XDocument.Load(core)
                    .Descendants("preset")
                    .FirstOrDefault(p => (string?)p.Attribute("main") == "true")
                    ?.Attribute("file");
                if (!string.IsNullOrEmpty(file))
                {
                    var match = Directory.EnumerateFiles(profileFolder, "*" + file).FirstOrDefault();
                    if (match is not null) return match;
                }
            }
            catch { }
        }
        return Directory.EnumerateFiles(profileFolder, "*.dayz_preset_User.xml").FirstOrDefault();
    }

    public IReadOnlyList<BindView> Load(string presetPath, bool includeNonKeyboard = false)
    {
        var preset = _parser.Parse(presetPath);
        var views = new List<BindView>();

        foreach (var action in preset.Actions)
        {
            var chips = new List<BindChipView>();
            foreach (var b in action.Buttons)
            {
                if (!includeNonKeyboard &&
                    b.Device is not (BindDevice.Keyboard or BindDevice.Mouse))
                    continue;

                var key = ButtonCodeMap.Resolve(b.Code, b.Device);
                chips.Add(new BindChipView(
                    b.Code, key.Label, key.KeyId, b.Device.ToString(),
                    ButtonCodeMap.EventLabel(b.Event), b.Event));
            }

            if (chips.Count == 0 && !includeNonKeyboard) continue;

            var info = DayZActionCatalog.Resolve(action.Id);
            views.Add(new BindView(action.Id, info.Label, info.Category, info.Core, chips));
        }

        return views;
    }
}
