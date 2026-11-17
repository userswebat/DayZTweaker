using System.Collections.Concurrent;

namespace DayZTweaker.Services;

public sealed record CleanupLocation(string Directory, string Pattern = "*", bool Recursive = true);
public sealed record CleanupCategory(string Id, CleanupLocation[] Locations);
public sealed record CleanupPreviewItem(string Id, long Bytes, int FileCount, long RecentBytes, int UnreadablePaths, string[] Samples);
public sealed record CleanupPreview(string Token, DateTimeOffset CreatedAt, IReadOnlyList<CleanupPreviewItem> Items, bool Truncated);
public sealed record CleanupExecution(long DeletedBytes, int DeletedFiles, int SkippedFiles);

public sealed class CleanupReviewService
{
    private sealed record Candidate(string Category, string Root, string Path, long Length, long ModifiedTicks);
    private sealed record Plan(DateTimeOffset CreatedAt, List<Candidate> Files, string[] Categories);
    private readonly CleanupCategory[] _categories;
    private readonly Func<DateTimeOffset> _clock;
    private readonly ConcurrentDictionary<string, Plan> _plans = new();
    private readonly TimeSpan _minimumAge;
    public CleanupReviewService() : this(DefaultCategories(), () => DateTimeOffset.UtcNow, TimeSpan.FromHours(1)) { }
    internal CleanupReviewService(CleanupCategory[] categories, Func<DateTimeOffset> clock, TimeSpan minimumAge)
    { _categories = categories; _clock = clock; _minimumAge = minimumAge; }
    private static CleanupCategory[] DefaultCategories()
    {
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
        return new[]
        {
            new CleanupCategory("temp", new[]{new CleanupLocation(Path.GetTempPath()),new CleanupLocation(Path.Combine(windows,"Temp"))}),
            new CleanupCategory("thumb", new[]{new CleanupLocation(Path.Combine(local,@"Microsoft\Windows\Explorer"),"thumbcache_*.db",false),new CleanupLocation(Path.Combine(local,@"Microsoft\Windows\Explorer"),"iconcache_*.db",false)}),
            new CleanupCategory("dxcache", new[]{new CleanupLocation(Path.Combine(local,"D3DSCache")),new CleanupLocation(Path.Combine(local,@"NVIDIA\DXCache")),new CleanupLocation(Path.Combine(local,@"AMD\DxCache"))}),
            new CleanupCategory("wu", new[]{new CleanupLocation(Path.Combine(windows,@"SoftwareDistribution\Download"))}),
            new CleanupCategory("wer", new[]{new CleanupLocation(Path.Combine(local,@"Microsoft\Windows\WER\ReportArchive")),new CleanupLocation(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),@"Microsoft\Windows\WER\ReportArchive"))}),
            new CleanupCategory("dumps", new[]{new CleanupLocation(Path.Combine(local,"CrashDumps"),"*.dmp",false)})
        };
    }
    internal static bool SafePath(string root, string file)
    {
        root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root)); file = Path.GetFullPath(file);
        if (!file.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return false;
        // Check all components, including the source root, rather than only child folders.
        for (string? current = file; current is not null; current = Path.GetDirectoryName(current))
        {
            if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) return false;
            if (string.Equals(current, Path.GetPathRoot(current), StringComparison.OrdinalIgnoreCase)) break;
        }
        return true;
    }
    public CleanupPreview Preview()
    {
        var now = _clock(); var all = new List<Candidate>(); var items = new List<CleanupPreviewItem>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase); bool truncated = false; int folders = 0;
        foreach (var category in _categories)
        {
            long bytes = 0, recent = 0; int count = 0, errors = 0; var samples = new List<string>();
            foreach (var source in category.Locations)
            {
                if (truncated) break;
                if (!Directory.Exists(source.Directory)) continue;
                var pending = new Stack<string>(); pending.Push(source.Directory);
                while (pending.Count > 0)
                {
                    if (++folders > 10000 || seen.Count >= 100000) { truncated = true; break; }
                    var folder = pending.Pop();
                    try { if (HasReparseAncestor(folder)) { errors++; continue; } }
                    catch { errors++; continue; }
                    string[] files;
                    try { files = Directory.GetFiles(folder, source.Pattern); } catch { errors++; continue; }
                    foreach (var path in files)
                    {
                        if (seen.Count >= 100000) { truncated = true; break; }
                        if (!seen.Add(Path.GetFullPath(path))) continue;
                        try
                        {
                            if (!SafePath(source.Directory, path)) { errors++; continue; }
                            var file = new FileInfo(path);
                            if (now.UtcDateTime - file.LastWriteTimeUtc < _minimumAge) { recent += file.Length; continue; }
                            all.Add(new(category.Id, source.Directory, path, file.Length, file.LastWriteTimeUtc.Ticks));
                            bytes += file.Length; count++; if (samples.Count < 20) samples.Add(path);
                        }
                        catch { errors++; }
                    }
                    if (truncated) break;
                    if (source.Recursive)
                    {
                        try { foreach (var sub in Directory.GetDirectories(folder)) if (!HasReparseAncestor(sub)) pending.Push(sub); else errors++; }
                        catch { errors++; }
                    }
                }
            }
            items.Add(new(category.Id, bytes, count, recent, errors, samples.ToArray()));
        }
        foreach (var key in _plans.Keys) _plans.TryRemove(key, out _);
        var token = Guid.NewGuid().ToString("N"); _plans[token] = new(now, all, _categories.Select(x => x.Id).ToArray());
        return new(token, now, items, truncated);
    }
    private static bool HasReparseAncestor(string path)
    {
        for (string? current = Path.GetFullPath(path); current is not null; current = Path.GetDirectoryName(current))
        {
            if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) return true;
            if (current == Path.GetPathRoot(current)) break;
        }
        return false;
    }
    public CleanupExecution Execute(string token, string[] selected)
    {
        if (selected.Length == 0 || selected.Length > _categories.Length || selected.Any(x => !_categories.Any(c => c.Id == x))) throw new ArgumentException("Некорректный выбор категорий очистки.");
        if (!_plans.TryRemove(token, out var plan) || _clock() - plan.CreatedAt > TimeSpan.FromMinutes(10)) throw new InvalidOperationException("Список очистки устарел. Выполните сканирование заново.");
        long bytes = 0; int removed = 0, skipped = 0; var ids = selected.ToHashSet();
        foreach (var file in plan.Files.Where(x => ids.Contains(x.Category)))
        {
            try
            {
                var current = new FileInfo(file.Path);
                if (!SafePath(file.Root, file.Path) || current.Length != file.Length || current.LastWriteTimeUtc.Ticks != file.ModifiedTicks) { skipped++; continue; }
                File.Delete(file.Path); bytes += file.Length; removed++;
            }
            catch { skipped++; }
        }
        return new(bytes, removed, skipped);
    }
}
