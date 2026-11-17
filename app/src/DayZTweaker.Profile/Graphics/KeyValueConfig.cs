using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace DayZTweaker.Profile.Graphics;

public sealed class KeyValueConfig
{
    private readonly List<string> _lines;
    private readonly Dictionary<string, int> _index = new(StringComparer.Ordinal);

    private static readonly Regex Line =
        new(@"^\s*([A-Za-z0-9_]+)\s*=\s*(.+?);\s*$", RegexOptions.Compiled);

    private KeyValueConfig(List<string> lines)
    {
        _lines = lines;
        for (int i = 0; i < lines.Count; i++)
        {
            var m = Line.Match(lines[i]);
            if (m.Success) _index[m.Groups[1].Value] = i;
        }
    }

    public static KeyValueConfig Load(string path) =>
        new(File.ReadAllLines(path).ToList());

    public static KeyValueConfig Parse(string content) =>
        new(content.Replace("\r\n", "\n").Split('\n').ToList());

    public bool Has(string key) => _index.ContainsKey(key);

    public string? GetRaw(string key)
    {
        if (!_index.TryGetValue(key, out var i)) return null;
        var m = Line.Match(_lines[i]);
        return m.Success ? m.Groups[2].Value.Trim() : null;
    }

    public double? GetNumber(string key)
    {
        var raw = GetRaw(key)?.Trim('"');
        return raw is not null && double.TryParse(raw, NumberStyles.Any,
            CultureInfo.InvariantCulture, out var v) ? v : null;
    }

    public string? GetString(string key) => GetRaw(key)?.Trim('"');

    public void Set(string key, string valueLiteral)
    {
        var line = $"{key}={valueLiteral};";
        if (_index.TryGetValue(key, out var i)) _lines[i] = line;
        else { _lines.Add(line); _index[key] = _lines.Count - 1; }
    }

    public void SetNumber(string key, double value) =>
        Set(key, value.ToString(CultureInfo.InvariantCulture));

    public IEnumerable<string> Keys => _index.Keys;

    public void Save(string path, string? backupPath = null)
    {
        if (backupPath is not null && File.Exists(path))
            File.Copy(path, backupPath, overwrite: false);
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temporary, string.Join(Environment.NewLine, _lines), Encoding.UTF8);
            File.Move(temporary, path, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    // Prepare both files and backups first; roll back completed replacements on a managed write failure.
    public static void SaveTogether(params (KeyValueConfig Config, string Path, string? Backup)[] files)
    {
        var staged = new List<(string Path, string Next, string Original, bool Existed)>();
        var keep = new HashSet<string>();
        int committed = 0;
        try
        {
            foreach (var (config, path, backup) in files)
            {
                var token = Guid.NewGuid().ToString("N");
                var item = (Path: path, Next: path + "." + token + ".tmp",
                    Original: path + "." + token + ".rollback", Existed: File.Exists(path));
                staged.Add(item);
                if (item.Existed) File.Copy(path, item.Original, false);
                File.WriteAllText(item.Next, string.Join(Environment.NewLine, config._lines), Encoding.UTF8);
                if (backup is not null && item.Existed) File.Copy(item.Original, backup, false);
            }
            foreach (var item in staged)
            {
                File.Move(item.Next, item.Path, true);
                committed++;
            }
        }
        catch (Exception error)
        {
            var failures = new List<Exception> { error };
            for (int i = committed - 1; i >= 0; i--)
            {
                var item = staged[i];
                try
                {
                    if (item.Existed) File.Move(item.Original, item.Path, true);
                    else File.Delete(item.Path);
                }
                catch (Exception rollbackError)
                {
                    keep.Add(item.Original);
                    failures.Add(new IOException("Не удалось вернуть файл. Исходная копия: " + item.Original, rollbackError));
                }
            }
            if (failures.Count > 1) throw new AggregateException("Ошибка записи и восстановления графики.", failures);
            throw;
        }
        finally
        {
            foreach (var item in staged)
            {
                if (File.Exists(item.Next)) File.Delete(item.Next);
                if (!keep.Contains(item.Original) && File.Exists(item.Original)) File.Delete(item.Original);
            }
        }
    }
}
