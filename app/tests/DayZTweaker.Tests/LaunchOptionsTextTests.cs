using DayZTweaker.Core.Models;
using Xunit;

namespace DayZTweaker.Tests;

public class LaunchOptionsTextTests
{
    [Fact]
    public void Build_emits_known_knobs_in_fixed_order()
    {
        var s = new DayZLaunchSettings
        {
            CpuCount = 6,
            ExThreads = 7,
            MaxMemMb = 12288,
            NoBenchmark = true,
            NoPause = true,
            WorldEmpty = true
        };

        Assert.Equal("-cpuCount=6 -exThreads=7 -maxMem=12288 -noBenchmark -noPause -world=empty",
            LaunchOptionsText.Build(s));
    }

    [Fact]
    public void Build_omits_maxMem_when_null()
    {
        var s = new DayZLaunchSettings { CpuCount = 4, ExThreads = 3, MaxMemMb = null };
        Assert.Equal("-cpuCount=4 -exThreads=3", LaunchOptionsText.Build(s));
    }

    [Fact]
    public void Build_omits_cpuCount_when_zero_or_negative()
    {
        var s = new DayZLaunchSettings { CpuCount = 0, ExThreads = 1 };
        Assert.Equal("-exThreads=1", LaunchOptionsText.Build(s));
    }

    [Fact]
    public void Build_appends_extra_last()
    {
        var s = new DayZLaunchSettings { CpuCount = 2, Extra = "-nosplash -mod=@CF" };
        Assert.Equal("-cpuCount=2 -nosplash -mod=@CF", LaunchOptionsText.Build(s));
    }

    [Fact]
    public void Parse_reads_all_known_knobs()
    {
        var s = LaunchOptionsText.Parse("-cpuCount=8 -exThreads=5 -maxMem=8192 -noBenchmark -noPause -world=empty");

        Assert.Equal(8, s.CpuCount);
        Assert.Equal(5, s.ExThreads);
        Assert.Equal(8192, s.MaxMemMb);
        Assert.True(s.NoBenchmark);
        Assert.True(s.NoPause);
        Assert.True(s.WorldEmpty);
        Assert.Equal("", s.Extra);
    }

    [Fact]
    public void Parse_keeps_unknown_tokens_as_extra()
    {
        var s = LaunchOptionsText.Parse("-cpuCount=6 -nosplash -mod=@CF -world=chernarusplus");

        Assert.Equal(6, s.CpuCount);
        // -world=chernarusplus is NOT -world=empty, so it stays in extra untouched.
        Assert.Equal("-nosplash -mod=@CF -world=chernarusplus", s.Extra);
        Assert.False(s.WorldEmpty);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Parse_handles_empty_input(string? raw)
    {
        var s = LaunchOptionsText.Parse(raw);
        Assert.Null(s.CpuCount);
        Assert.Equal("", s.Extra);
    }

    [Fact]
    public void Build_then_Parse_round_trips()
    {
        var original = new DayZLaunchSettings
        {
            CpuCount = 12,
            ExThreads = 7,
            MaxMemMb = 16384,
            NoBenchmark = true,
            NoPause = false,
            WorldEmpty = true,
            Extra = "-nosplash"
        };

        var round = LaunchOptionsText.Parse(LaunchOptionsText.Build(original));

        Assert.Equal(original.CpuCount, round.CpuCount);
        Assert.Equal(original.ExThreads, round.ExThreads);
        Assert.Equal(original.MaxMemMb, round.MaxMemMb);
        Assert.Equal(original.NoBenchmark, round.NoBenchmark);
        Assert.Equal(original.NoPause, round.NoPause);
        Assert.Equal(original.WorldEmpty, round.WorldEmpty);
        Assert.Equal(original.Extra, round.Extra);
    }

    [Fact]
    public void Parse_is_case_insensitive_for_flags()
    {
        var s = LaunchOptionsText.Parse("-NOBENCHMARK -NoPause");
        Assert.True(s.NoBenchmark);
        Assert.True(s.NoPause);
    }
}
