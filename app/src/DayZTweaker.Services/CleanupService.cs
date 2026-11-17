namespace DayZTweaker.Services;

public sealed record CleanItem(string Id, string Name, string Hint, long Bytes);

/// <summary>
/// Measures and clears a small, safe set of well-known junk locations (temp files,
/// thumbnail cache, DirectX shader cache, Windows Update download cache). Deletion is
/// best-effort per file: locked files are skipped and never counted as freed.
/// </summary>
public sealed class CleanupService
{
    private sealed record Loc(string Dir, string Pattern, bool Recursive);
    private sealed record Target(string Id, string Name, string Hint, Loc[] Locs);

    private static string Local => Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    private static string Win => Environment.GetFolderPath(Environment.SpecialFolder.Windows);

    private static Target[] Targets() => new[]
    {
        new Target("temp", "Временные файлы", "Папки TEMP пользователя и Windows", new[]
        {
            new Loc(Path.GetTempPath(), "*", true),
            new Loc(Path.Combine(Win, "Temp"), "*", true),
        }),
        new Target("thumb", "Кэш эскизов", "Миниатюры и иконки проводника", new[]
        {
            new Loc(Path.Combine(Local, @"Microsoft\Windows\Explorer"), "thumbcache_*.db", false),
            new Loc(Path.Combine(Local, @"Microsoft\Windows\Explorer"), "iconcache_*.db", false),
        }),
        new Target("dxcache", "DirectX Shader Cache", "Кэш скомпилированных шейдеров", new[]
        {
            new Loc(Path.Combine(Local, "D3DSCache"), "*", true),
            new Loc(Path.Combine(Local, @"Microsoft\DirectX Shader Cache"), "*", true),
            new Loc(Path.Combine(Local, @"NVIDIA\DXCache"), "*", true),
            new Loc(Path.Combine(Local, @"AMD\DxCache"), "*", true),
        }),
        new Target("wu", "Кэш обновлений Windows", "SoftwareDistribution\\Download", new[]
        {
            new Loc(Path.Combine(Win, @"SoftwareDistribution\Download"), "*", true),
        }),
    };

    public IReadOnlyList<CleanItem> Scan()
    {
        var list = new List<CleanItem>();
        foreach (var t in Targets())
        {
            long bytes = 0;
            foreach (var l in t.Locs) bytes += MeasureOrClean(l.Dir, l.Pattern, l.Recursive, false);
            list.Add(new CleanItem(t.Id, t.Name, t.Hint, bytes));
        }
        return list;
    }

    public long Clean(string id)
    {
        var t = Targets().FirstOrDefault(x => x.Id == id)
                ?? throw new ArgumentException("Неизвестная категория очистки.");
        long freed = 0;
        foreach (var l in t.Locs) freed += MeasureOrClean(l.Dir, l.Pattern, l.Recursive, true);
        return freed;
    }

    public long CleanAll()
    {
        long freed = 0;
        foreach (var t in Targets())
            foreach (var l in t.Locs)
                freed += MeasureOrClean(l.Dir, l.Pattern, l.Recursive, true);
        return freed;
    }

    /// <summary>
    /// Sums the size of files matching <paramref name="pattern"/> under <paramref name="dir"/>,
    /// deleting them when <paramref name="delete"/> is true. Only bytes actually deleted (or
    /// measured) are counted; denied subdirectories and locked files are skipped. Public for tests.
    /// </summary>
    public static long MeasureOrClean(string dir, string pattern, bool recursive, bool delete)
    {
        if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return 0;
        long total = 0;
        foreach (var f in SafeFiles(dir, pattern, recursive))
        {
            try
            {
                var len = new FileInfo(f).Length;
                if (delete)
                {
                    try { File.SetAttributes(f, FileAttributes.Normal); } catch { }
                    File.Delete(f);
                }
                total += len;
            }
            catch { }
        }
        return total;
    }

    private static IEnumerable<string> SafeFiles(string dir, string pattern, bool recursive)
    {
        string[] files;
        try { files = Directory.GetFiles(dir, pattern); } catch { files = Array.Empty<string>(); }
        foreach (var f in files) yield return f;

        if (!recursive) yield break;
        string[] subs;
        try { subs = Directory.GetDirectories(dir); } catch { subs = Array.Empty<string>(); }
        foreach (var s in subs)
        {
            // Don't follow junctions/symlinks — a reparse point inside TEMP could otherwise
            // lead the recursive delete outside the target tree.
            bool reparse;
            try { reparse = (File.GetAttributes(s) & FileAttributes.ReparsePoint) != 0; }
            catch { continue; }
            if (reparse) continue;
            foreach (var f in SafeFiles(s, pattern, true))
                yield return f;
        }
    }
}
