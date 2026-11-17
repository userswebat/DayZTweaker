using System.Globalization;
using System.Text;

namespace DayZTweaker.Core.Models;

public sealed record DayZLaunchSettings
{
    public int? CpuCount { get; init; }

    public int? ExThreads { get; init; }

    public int? MaxMemMb { get; init; }

    public bool NoBenchmark { get; init; }

    public bool NoPause { get; init; }

    public bool WorldEmpty { get; init; }

    public string Extra { get; init; } = "";
}

public static class LaunchOptionsText
{
    public static readonly int[] ValidExThreads = { 0, 1, 3, 5, 7 };

    public static string Build(DayZLaunchSettings s)
    {
        var sb = new StringBuilder();

        void Add(string token)
        {
            if (sb.Length > 0) sb.Append(' ');
            sb.Append(token);
        }

        if (s.CpuCount is int cc && cc > 0)
            Add("-cpuCount=" + cc.ToString(CultureInfo.InvariantCulture));
        if (s.ExThreads is int et && et >= 0)
            Add("-exThreads=" + et.ToString(CultureInfo.InvariantCulture));
        if (s.MaxMemMb is int mm && mm > 0)
            Add("-maxMem=" + mm.ToString(CultureInfo.InvariantCulture));
        if (s.NoBenchmark) Add("-noBenchmark");
        if (s.NoPause) Add("-noPause");
        if (s.WorldEmpty) Add("-world=empty");

        var extra = (s.Extra ?? "").Trim();
        if (extra.Length > 0) Add(extra);

        return sb.ToString();
    }

    public static DayZLaunchSettings Parse(string? raw)
    {
        int? cpu = null, ex = null, mem = null;
        bool noBench = false, noPause = false, worldEmpty = false;
        var extra = new List<string>();

        foreach (var token in Tokenize(raw))
        {
            var t = token.Trim();
            if (t.Length == 0) continue;

            if (TryValue(t, "-cpuCount=", out var vc) && int.TryParse(vc, out var ic)) cpu = ic;
            else if (TryValue(t, "-exThreads=", out var ve) && int.TryParse(ve, out var ie)) ex = ie;
            else if (TryValue(t, "-maxMem=", out var vm) && int.TryParse(vm, out var im)) mem = im;
            else if (t.Equals("-noBenchmark", StringComparison.OrdinalIgnoreCase)) noBench = true;
            else if (t.Equals("-noPause", StringComparison.OrdinalIgnoreCase)) noPause = true;
            else if (t.Equals("-world=empty", StringComparison.OrdinalIgnoreCase)) worldEmpty = true;
            else extra.Add(t);
        }

        return new DayZLaunchSettings
        {
            CpuCount = cpu,
            ExThreads = ex,
            MaxMemMb = mem,
            NoBenchmark = noBench,
            NoPause = noPause,
            WorldEmpty = worldEmpty,
            Extra = string.Join(' ', extra)
        };
    }

    private static bool TryValue(string token, string prefix, out string value)
    {
        if (token.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            value = token[prefix.Length..];
            return true;
        }
        value = "";
        return false;
    }

    private static IEnumerable<string> Tokenize(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) yield break;
        foreach (var part in raw.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
            yield return part;
    }
}
