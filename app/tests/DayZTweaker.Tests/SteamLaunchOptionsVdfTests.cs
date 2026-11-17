using DayZTweaker.Steam;
using Xunit;

namespace DayZTweaker.Tests;

/// <summary>
/// Exercises the VDF text surgery in <see cref="SteamLaunchOptions"/> against
/// real temp files — the riskiest part of the launch-options feature, since it
/// edits Steam's own config in place.
/// </summary>
public class SteamLaunchOptionsVdfTests
{
    private const int DayZ = 221100;
    private const int Rust = 252490;

    private static SteamLaunchOptions NewSut()
    {
        var resolver = new SteamPathResolver();
        return new SteamLaunchOptions(resolver, new SteamUserLocator(resolver));
    }

    private static string WithAppBlocks() =>
        "\"UserLocalConfigStore\"\n{\n\t\"Software\"\n\t{\n\t\t\"Valve\"\n\t\t{\n\t\t\t\"Steam\"\n\t\t\t{\n" +
        "\t\t\t\t\"apps\"\n\t\t\t\t{\n" +
        "\t\t\t\t\t\"221100\"\n\t\t\t\t\t{\n\t\t\t\t\t\t\"LaunchOptions\"\t\t\"-oldparam\"\n\t\t\t\t\t}\n" +
        "\t\t\t\t\t\"252490\"\n\t\t\t\t\t{\n\t\t\t\t\t\t\"LaunchOptions\"\t\t\"-rust\"\n\t\t\t\t\t}\n" +
        "\t\t\t\t}\n\t\t\t}\n\t\t}\n\t}\n}\n";

    private static string WithoutDayZBlock() =>
        "\"UserLocalConfigStore\"\n{\n\t\"Software\"\n\t{\n\t\t\"Valve\"\n\t\t{\n\t\t\t\"Steam\"\n\t\t\t{\n" +
        "\t\t\t\t\"apps\"\n\t\t\t\t{\n" +
        "\t\t\t\t\t\"252490\"\n\t\t\t\t\t{\n\t\t\t\t\t\t\"LaunchOptions\"\t\t\"-rust\"\n\t\t\t\t\t}\n" +
        "\t\t\t\t}\n\t\t\t}\n\t\t}\n\t}\n}\n";

    private static string TempFile(string content)
    {
        var path = Path.Combine(Path.GetTempPath(), "dzt_" + Guid.NewGuid().ToString("N") + ".vdf");
        File.WriteAllText(path, content);
        return path;
    }

    [Fact]
    public void WriteLaunchOptions_updates_existing_value()
    {
        var sut = NewSut();
        var path = TempFile(WithAppBlocks());
        try
        {
            sut.WriteLaunchOptions(path, DayZ, "-cpuCount=6 -exThreads=7");
            var content = File.ReadAllText(path);

            Assert.Equal("-cpuCount=6 -exThreads=7", sut.ReadRawLaunchOptions(content, DayZ));
            // The neighbouring Rust app must be left untouched.
            Assert.Equal("-rust", sut.ReadRawLaunchOptions(content, Rust));
        }
        finally { File.Delete(path); }
    }

    [Fact]
    public void WriteLaunchOptions_inserts_block_when_app_missing()
    {
        var sut = NewSut();
        var path = TempFile(WithoutDayZBlock());
        try
        {
            Assert.Equal("", sut.ReadRawLaunchOptions(File.ReadAllText(path), DayZ));

            sut.WriteLaunchOptions(path, DayZ, "-maxMem=8192");
            var content = File.ReadAllText(path);

            Assert.Equal("-maxMem=8192", sut.ReadRawLaunchOptions(content, DayZ));
            Assert.Equal("-rust", sut.ReadRawLaunchOptions(content, Rust));
        }
        finally { File.Delete(path); }
    }

    [Fact]
    public void ReadRawLaunchOptions_returns_empty_for_absent_app()
    {
        var sut = NewSut();
        Assert.Equal("", sut.ReadRawLaunchOptions(WithoutDayZBlock(), DayZ));
    }

    [Fact]
    public void WriteLaunchOptions_round_trips_value_with_quotes()
    {
        var sut = NewSut();
        var path = TempFile(WithAppBlocks());
        try
        {
            // A quoted token in Extra must survive VDF escape/unescape intact.
            const string value = "-cpuCount=6 -name=\"My Server\"";
            sut.WriteLaunchOptions(path, DayZ, value);

            Assert.Equal(value, sut.ReadRawLaunchOptions(File.ReadAllText(path), DayZ));
        }
        finally { File.Delete(path); }
    }

    [Fact]
    public void WriteLaunchOptions_can_clear_value()
    {
        var sut = NewSut();
        var path = TempFile(WithAppBlocks());
        try
        {
            sut.WriteLaunchOptions(path, DayZ, "");
            Assert.Equal("", sut.ReadRawLaunchOptions(File.ReadAllText(path), DayZ));
            Assert.Equal("-rust", sut.ReadRawLaunchOptions(File.ReadAllText(path), Rust));
        }
        finally { File.Delete(path); }
    }
}
