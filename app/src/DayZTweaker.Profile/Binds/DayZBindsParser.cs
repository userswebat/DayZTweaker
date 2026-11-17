using System.Xml.Linq;

namespace DayZTweaker.Profile.Binds;

public sealed class DayZBindsParser
{
    public BindPreset Parse(string path)
    {
        var doc = XDocument.Load(path);
        var actions = new List<BindAction>();

        foreach (var input in doc.Root?.Elements("input") ?? Enumerable.Empty<XElement>())
        {
            var id = (string?)input.Attribute("name");
            if (string.IsNullOrEmpty(id)) continue;

            var buttons = new List<BindButton>();
            foreach (var btn in input.Elements("btn"))
            {
                var code = (string?)btn.Attribute("name");
                if (string.IsNullOrEmpty(code)) continue;

                var ev = (string?)btn.Element("event")?.Attribute("name");
                buttons.Add(new BindButton(code!, ev, DeviceOf(code!)));
            }

            actions.Add(new BindAction(id!, buttons));
        }

        return new BindPreset(Path.GetFileName(path), actions);
    }

    public void SetAction(string path, string actionId, IEnumerable<BindButton> buttons,
        string? backupPath = null)
    {
        var doc = XDocument.Load(path);
        var input = doc.Root?.Elements("input")
            .FirstOrDefault(e => (string?)e.Attribute("name") == actionId);
        if (input is null) return;

        input.Elements("btn").Remove();
        foreach (var b in buttons)
        {
            var el = new XElement("btn", new XAttribute("name", b.Code));
            if (!string.IsNullOrEmpty(b.Event))
                el.Add(new XElement("event", new XAttribute("name", b.Event!)));
            input.Add(el);
        }

        if (backupPath is not null && File.Exists(path))
            File.Copy(path, backupPath, overwrite: true);
        doc.Save(path);
    }

    public void SaveKeyboardMouse(string path,
        IReadOnlyDictionary<string, IReadOnlyList<BindButton>> changes,
        string? backupPath = null)
    {
        var doc = XDocument.Load(path);
        if (backupPath is not null && File.Exists(path))
            File.Copy(path, backupPath, overwrite: true);

        foreach (var (actionId, buttons) in changes)
        {
            var input = doc.Root?.Elements("input")
                .FirstOrDefault(e => (string?)e.Attribute("name") == actionId);
            if (input is null) continue;

            input.Elements("btn")
                .Where(b =>
                {
                    var c = (string?)b.Attribute("name") ?? string.Empty;
                    return c.StartsWith("k", StringComparison.Ordinal)
                        || c.StartsWith("m", StringComparison.Ordinal);
                })
                .Remove();

            foreach (var b in buttons.Reverse())
            {
                var el = new XElement("btn", new XAttribute("name", b.Code));
                if (!string.IsNullOrEmpty(b.Event))
                    el.Add(new XElement("event", new XAttribute("name", b.Event!)));
                input.AddFirst(el);
            }
        }

        doc.Save(path);
    }

    private static BindDevice DeviceOf(string code) => code switch
    {
        _ when code.StartsWith("k", StringComparison.Ordinal) => BindDevice.Keyboard,
        _ when code.StartsWith("m", StringComparison.Ordinal) => BindDevice.Mouse,
        _ when code.StartsWith("x1", StringComparison.Ordinal) => BindDevice.Gamepad,
        _ when code.StartsWith("ir", StringComparison.Ordinal) => BindDevice.TrackIR,
        _ => BindDevice.Other
    };
}
