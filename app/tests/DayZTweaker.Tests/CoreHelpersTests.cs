using DayZTweaker.Core;
using Xunit;

namespace DayZTweaker.Tests;

public class CoreHelpersTests
{
    [Fact]
    public void AppPaths_root_lives_under_appdata_and_is_named_DayZTweaker()
    {
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        Assert.StartsWith(appData, AppPaths.Root);
        Assert.EndsWith("DayZTweaker", AppPaths.Root);
        Assert.Equal("DayZTweaker", AppPaths.Name);
    }

    [Fact]
    public void AppPaths_Sub_combines_under_root()
    {
        var p = AppPaths.Sub("GraphicsBackups");
        Assert.Equal(Path.Combine(AppPaths.Root, "GraphicsBackups"), p);
        Assert.EndsWith("logs", AppPaths.Logs);
    }

    [Fact]
    public void DayZProcess_names_are_unified_and_cover_the_variants()
    {
        Assert.Contains("DayZ_x64", DayZProcess.Names);
        Assert.Contains("DayZDiag_x64", DayZProcess.Names);
        Assert.Contains("DayZ_BE", DayZProcess.Names);
    }

    [Fact]
    public void DayZProcess_all_cores_mask_is_non_zero()
    {
        Assert.NotEqual(IntPtr.Zero, DayZProcess.AllCoresMask());
    }
}
