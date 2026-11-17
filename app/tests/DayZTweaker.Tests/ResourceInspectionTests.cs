using DayZTweaker.Services;
using Xunit;
namespace DayZTweaker.Tests;
public class ResourceInspectionTests
{
    [Theory]
    [InlineData("DayZ_x64", true)]
    [InlineData("dayz", true)]
    [InlineData("DAYZ_BE", true)]
    [InlineData("browser", false)]
    [InlineData("MyDayZ", false)]
    public void Game_detection_uses_case_insensitive_prefix(string name, bool expected) =>
        Assert.Equal(expected, ProcessControlService.IsGame(name));

    [Fact]
    public void Capture_includes_metadata_and_protects_the_current_process()
    {
        var report = new ResourceInspectionService().Capture();
        var own = Assert.Single(report.Processes, p => p.Id == Environment.ProcessId);
        Assert.False(own.CanControl);
        using var process = System.Diagnostics.Process.GetCurrentProcess();
        Assert.Equal(process.PriorityClass.ToString(), own.Priority);
        Assert.Equal(process.MainModule?.FileName, own.Path);
        Assert.Equal(ProcessControlService.IsGame(own.Name), own.IsGame);
        Assert.All(report.Processes, p => Assert.Equal(
            !ProcessControlService.IsProtected(p.Name, p.Id, p.SystemLocation, Environment.ProcessId), p.CanControl));
    }

    [Fact]
    public void Cpu_is_normalized_and_missing_or_reused_samples_are_unknown()
    {
        Assert.Equal(25d, ResourceInspectionService.CpuUsage(TimeSpan.Zero, TimeSpan.FromSeconds(2), 1, 8));
        Assert.Null(ResourceInspectionService.CpuUsage(TimeSpan.FromSeconds(2), TimeSpan.Zero, 1, 8));
        Assert.Null(ResourceInspectionService.CpuUsage(TimeSpan.Zero, TimeSpan.Zero, .1, 8));
        Assert.Null(ResourceInspectionService.CpuUsage(TimeSpan.Zero, TimeSpan.Zero, 1, 0));
    }
}
