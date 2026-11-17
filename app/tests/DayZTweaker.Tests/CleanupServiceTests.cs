using DayZTweaker.Services;
using Xunit;

namespace DayZTweaker.Tests;

public class CleanupServiceTests
{
    [Fact]
    public void MeasureOrClean_measures_then_deletes_in_a_sandbox()
    {
        var dir = Path.Combine(Path.GetTempPath(), "dz_clean_" + System.Guid.NewGuid().ToString("N"));
        var sub = Path.Combine(dir, "nested");
        Directory.CreateDirectory(sub);
        try
        {
            File.WriteAllBytes(Path.Combine(dir, "a.tmp"), new byte[1000]);
            File.WriteAllBytes(Path.Combine(sub, "b.tmp"), new byte[500]);

            // Measure (non-recursive) sees only the top file.
            Assert.Equal(1000, CleanupService.MeasureOrClean(dir, "*", false, false));
            // Measure (recursive) sees both.
            Assert.Equal(1500, CleanupService.MeasureOrClean(dir, "*", true, false));

            // Clean (recursive) removes both and reports freed bytes.
            var freed = CleanupService.MeasureOrClean(dir, "*", true, true);
            Assert.Equal(1500, freed);
            Assert.Empty(Directory.GetFiles(dir, "*", SearchOption.AllDirectories));
        }
        finally
        {
            try { Directory.Delete(dir, true); } catch { }
        }
    }

    [Fact]
    public void MeasureOrClean_missing_dir_returns_zero()
    {
        Assert.Equal(0, CleanupService.MeasureOrClean(@"Z:\no\such\path_" + System.Guid.NewGuid().ToString("N"), "*", true, false));
    }

    [Fact]
    public void Scan_returns_known_targets_without_throwing()
    {
        var svc = new CleanupService();
        var items = svc.Scan();
        var ids = items.Select(i => i.Id).ToHashSet();
        Assert.Contains("temp", ids);
        Assert.Contains("dxcache", ids);
        Assert.All(items, i => Assert.True(i.Bytes >= 0));
    }
}
