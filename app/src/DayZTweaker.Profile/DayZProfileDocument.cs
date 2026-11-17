namespace DayZTweaker.Profile;

public sealed class DayZProfileDocument
{
    private readonly string _raw;

    private DayZProfileDocument(string raw) => _raw = raw;

    public static DayZProfileDocument Load(string path) =>
        new(File.ReadAllText(path));

    public static DayZProfileDocument Parse(string content) =>
        new(content);

    public string Raw => _raw;

    public string? GetScalar(string key)
    {
        var m = System.Text.RegularExpressions.Regex.Match(
            _raw, $@"(?m)^\s*{System.Text.RegularExpressions.Regex.Escape(key)}\s*=\s*([^;]+);");
        return m.Success ? m.Groups[1].Value.Trim() : null;
    }

    public void Save(string path, string? backupPath = null)
    {
        if (backupPath is not null && File.Exists(path))
            File.Copy(path, backupPath, overwrite: true);
        File.WriteAllText(path, _raw);
    }
}
