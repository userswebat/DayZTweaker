using DayZTweaker.Optimization.Optimizations;
using Xunit;

namespace DayZTweaker.Tests;

public class DayZLaunchRecommenderTests
{
    [Theory]
    [InlineData(1, 1)]
    [InlineData(2, 3)]
    [InlineData(3, 5)]
    [InlineData(4, 7)]
    [InlineData(6, 7)]
    [InlineData(16, 7)]
    public void RecommendExThreads_snaps_to_valid_dayz_values(int cores, int expected)
    {
        Assert.Equal(expected, DayZLaunchRecommender.RecommendExThreads(cores));
        Assert.Contains(expected, new[] { 0, 1, 3, 5, 7 });
    }

    [Theory]
    [InlineData(0, 4096)]     // unknown RAM → safe default
    [InlineData(8, 6144)]     // 8 GB  → 75% = 6 GB
    [InlineData(16, 12288)]   // 16 GB → 75% = 12 GB
    [InlineData(32, 16384)]   // 32 GB → clamped to 16 GB ceiling
    [InlineData(4, 3072)]     // 4 GB  → 75% = 3 GB (above 2 GB floor)
    [InlineData(2, 2048)]     // 2 GB  → clamped up to 2 GB floor
    public void RecommendMaxMem_scales_with_ram_and_clamps(double ramGb, int expectedMb)
    {
        Assert.Equal(expectedMb, DayZLaunchRecommender.RecommendMaxMem(ramGb));
    }

    [Fact]
    public void RecommendMaxMem_never_leaves_the_2_to_16_gb_window()
    {
        for (double gb = 0; gb <= 256; gb += 0.5)
        {
            int mb = DayZLaunchRecommender.RecommendMaxMem(gb);
            Assert.InRange(mb, 2048, 16384);
        }
    }

    [Fact]
    public void Recommend_builds_a_sane_plan_for_known_hardware()
    {
        var hw = new DayZLaunchRecommender.Hardware(
            CpuName: "AMD Ryzen 5 5600",
            PhysicalCores: 6,
            RecommendedCores: 6,
            LogicalThreads: 12,
            TotalRamGb: 16,
            CpuDescription: "6 ядер / 12 потоков");

        var s = DayZLaunchRecommender.Recommend(hw);

        Assert.Equal(6, s.CpuCount);
        Assert.Equal(7, s.ExThreads);
        Assert.Equal(12288, s.MaxMemMb);
        Assert.True(s.NoBenchmark);
        Assert.True(s.NoPause);
        Assert.True(s.WorldEmpty);
    }

    [Fact]
    public void Recommend_cpuCount_is_at_least_one()
    {
        var hw = new DayZLaunchRecommender.Hardware("CPU", 0, 0, 0, 0, "");
        var s = DayZLaunchRecommender.Recommend(hw);
        Assert.True(s.CpuCount >= 1);
    }
}
