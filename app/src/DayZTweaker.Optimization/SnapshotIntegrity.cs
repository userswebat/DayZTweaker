using System.Text.Json;
using DayZTweaker.Core;

namespace DayZTweaker.Optimization;

public sealed record SnapshotIssue(string Id, string Issue);

public sealed record SnapshotIntegrityReport(int Total, int Valid, IReadOnlyList<SnapshotIssue> Issues)
{
    public int Invalid => Issues.Count;
    public bool Ok => Issues.Count == 0;
}

public static class SnapshotIntegrity
{
    public static SnapshotIntegrityReport Check(string? root = null)
    {
        root ??= AppPaths.Sub("OptimizationSnapshots");
        var issues = new List<SnapshotIssue>();
        int total = 0, valid = 0;

        if (!Directory.Exists(root))
            return new SnapshotIntegrityReport(0, 0, issues);

        foreach (var dir in Directory.EnumerateDirectories(root))
        {
            var id = Path.GetFileName(dir);
            foreach (var file in Directory.EnumerateFiles(dir, "*.json"))
            {
                total++;
                try
                {
                    var text = File.ReadAllText(file);
                    if (string.IsNullOrWhiteSpace(text))
                    {
                        issues.Add(new SnapshotIssue(id, $"пустой снимок: {Path.GetFileName(file)}"));
                        continue;
                    }
                    using var _ = JsonDocument.Parse(text);
                    valid++;
                }
                catch (Exception ex)
                {
                    issues.Add(new SnapshotIssue(id, $"повреждён снимок {Path.GetFileName(file)}: {ex.Message}"));
                }
            }
        }

        return new SnapshotIntegrityReport(total, valid, issues);
    }
}
