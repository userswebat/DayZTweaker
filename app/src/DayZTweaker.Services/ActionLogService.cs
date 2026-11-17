using System.Text;
using System.Text.Json;
using DayZTweaker.Core;

namespace DayZTweaker.Services;

public sealed record ActionLogEntry(
    string TimeUtc, string Category, string Action, string Target, string Result, string? Detail);

public sealed class ActionLogService
{
    public const int Cap = 500;

    private readonly string _path;
    private readonly object _gate = new();
    private List<ActionLogEntry> _entries;

    public ActionLogService(string? pathOverride = null)
    {
        _path = pathOverride ?? AppPaths.Sub("action-log.jsonl");
        _entries = Load();
    }

    private List<ActionLogEntry> Load()
    {
        try
        {
            if (!File.Exists(_path)) return new();
            var list = new List<ActionLogEntry>();
            foreach (var line in File.ReadAllLines(_path))
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                try
                {
                    var e = JsonSerializer.Deserialize<ActionLogEntry>(line);
                    if (e is not null) list.Add(e);
                }
                catch { }
            }
            return list;
        }
        catch { return new(); }
    }

    public void Add(string category, string action, string target, string result, string? detail = null)
    {
        var entry = new ActionLogEntry(
            DateTime.UtcNow.ToString("o"), category, action, target, result,
            string.IsNullOrWhiteSpace(detail) ? null : detail.Trim());
        lock (_gate)
        {
            _entries.Add(entry);
            if (_entries.Count > Cap) _entries.RemoveRange(0, _entries.Count - Cap);
            Persist();
        }
    }

    public IReadOnlyList<ActionLogEntry> Read(int limit = Cap)
    {
        lock (_gate)
        {
            if (limit <= 0 || limit >= _entries.Count)
                return _entries.AsEnumerable().Reverse().ToList();
            return _entries.Skip(_entries.Count - limit).Reverse().ToList();
        }
    }

    public void Clear()
    {
        lock (_gate)
        {
            _entries = new();
            try { if (File.Exists(_path)) File.Delete(_path); } catch { }
        }
    }

    private void Persist()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
            File.WriteAllLines(_path, _entries.Select(e => JsonSerializer.Serialize(e)));
        }
        catch { }
    }

    /// <summary>Human-readable text report of everything the app did (for the «Логи» button).</summary>
    public string BuildReadableReport() => FormatReport(Read(0));

    private static readonly Dictionary<string, string> Cat = new()
    {
        ["tweak"] = "Твик", ["graphics"] = "Графика", ["binds"] = "Бинды", ["restore"] = "Восстановление",
        ["startup"] = "Автозагрузка", ["power"] = "Питание", ["cleanup"] = "Очистка",
        ["support"] = "Поддержка", ["app"] = "Приложение",
    };
    private static readonly Dictionary<string, string> Act = new()
    {
        ["apply"] = "применено", ["restore"] = "откат", ["restore-all"] = "откат всех",
        ["create-point"] = "создана точка восстановления", ["verify"] = "проверка", ["save"] = "сохранено",
        ["export"] = "экспорт", ["clear"] = "очистка журнала", ["enable"] = "включено", ["disable"] = "отключено",
        ["delete"] = "удалено", ["set-scheme"] = "активирована схема питания", ["delete-scheme"] = "удалена схема питания",
        ["clean"] = "очистка", ["clean-all"] = "полная очистка", ["hibernation"] = "гибернация", ["throttling"] = "power throttling",
    };

    public static string FormatReport(IReadOnlyList<ActionLogEntry> entries)
    {
        var now = DateTime.Now;
        var ok = entries.Count(e => e.Result == "ok");
        var fail = entries.Count(e => e.Result == "fail");

        var sb = new StringBuilder();
        sb.AppendLine("DayZ Tweaker — отчёт о действиях");
        sb.AppendLine($"Сформирован: {now:dd.MM.yyyy HH:mm:ss}");
        sb.AppendLine($"Всего записей: {entries.Count}  (успешно: {ok}, с ошибками: {fail})");
        sb.AppendLine(new string('=', 70));
        sb.AppendLine();

        if (entries.Count == 0)
        {
            sb.AppendLine("Записей пока нет — здесь появится всё, что сделает приложение:");
            sb.AppendLine("применённые и откатанные твики, настройки графики, изменения биндов,");
            sb.AppendLine("автозагрузка, электропитание и очистка — с отметкой об успехе или ошибке.");
            return sb.ToString();
        }

        string? curDate = null;
        foreach (var e in entries.OrderByDescending(x => ParseTime(x.TimeUtc)))
        {
            var dt = ParseTime(e.TimeUtc).ToLocalTime();
            var d = dt.ToString("dd.MM.yyyy");
            if (d != curDate)
            {
                if (curDate != null) sb.AppendLine();
                sb.AppendLine(d);
                sb.AppendLine(new string('-', 70));
                curDate = d;
            }
            var mark = e.Result switch { "ok" => "[ OK ] ", "fail" => "[СБОЙ] ", _ => "[ИНФО] " };
            var cat = Cat.GetValueOrDefault(e.Category, e.Category);
            var act = Act.GetValueOrDefault(e.Action, e.Action);
            sb.AppendLine($"{dt:HH:mm:ss}  {mark} {cat} · {e.Target} — {act}");
            if (!string.IsNullOrWhiteSpace(e.Detail))
                sb.AppendLine($"               Подробно: {e.Detail}");
        }
        return sb.ToString();
    }

    private static DateTime ParseTime(string iso) =>
        DateTime.TryParse(iso, null, System.Globalization.DateTimeStyles.RoundtripKind, out var d)
            ? d : DateTime.MinValue;
}
