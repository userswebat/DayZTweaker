using DayZTweaker.Optimization.Monitoring;
using Xunit;

namespace DayZTweaker.Tests;
public class HardwareAnalysisTests
{
    [Fact]
    public void Probe_failures_are_preserved_without_inventing_measurements()
    {
        var service = new HardwareAnalysisService((file, args) =>
        {
            Assert.Equal("powershell", file); Assert.Contains("-EncodedCommand", args);
            return (0, "{\"bios\":{\"ok\":true,\"value\":{\"SMBIOSBIOSVersion\":\"1\"}},\"trim\":{\"ok\":false,\"value\":null,\"error\":\"denied\"}}", "");
        });
        var json = System.Text.Json.JsonSerializer.Serialize(service.Read());
        Assert.Contains("denied", json); Assert.Contains("SMBIOSBIOSVersion", json);
    }
    [Fact]
    public void Command_failure_is_reported_instead_of_returning_demo_data()
    {
        var service = new HardwareAnalysisService((_, _) => (5, "", "access denied"));
        Assert.Contains("access denied", Assert.Throws<InvalidOperationException>(() => service.Read()).Message);
    }
}
