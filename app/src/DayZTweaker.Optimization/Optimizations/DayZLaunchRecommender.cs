using System.Management;
using DayZTweaker.Core.Models;

namespace DayZTweaker.Optimization.Optimizations;

public static class DayZLaunchRecommender
{
    public sealed record Hardware(
        string CpuName,
        int PhysicalCores,
        int RecommendedCores,
        int LogicalThreads,
        double TotalRamGb,
        string CpuDescription);

    public static Hardware DetectHardware()
    {
        var cpu = CpuTopology.DescribeForLaunch();
        return new Hardware(
            CpuName: ReadCpuName(),
            PhysicalCores: cpu.PhysicalCores,
            RecommendedCores: cpu.RecommendedCores,
            LogicalThreads: cpu.LogicalThreads,
            TotalRamGb: ReadTotalRamGb(),
            CpuDescription: cpu.Description);
    }

    public static DayZLaunchSettings Recommend(Hardware? hw = null)
    {
        hw ??= DetectHardware();
        return new DayZLaunchSettings
        {
            CpuCount = Math.Max(1, hw.RecommendedCores),
            ExThreads = RecommendExThreads(hw.RecommendedCores),
            MaxMemMb = RecommendMaxMem(hw.TotalRamGb),
            NoBenchmark = true,
            NoPause = true,
            WorldEmpty = true,
            Extra = ""
        };
    }

    public static int RecommendExThreads(int cores) =>
        cores >= 4 ? 7 :
        cores == 3 ? 5 :
        cores == 2 ? 3 : 1;

    public static int RecommendMaxMem(double totalRamGb)
    {
        if (totalRamGb <= 0) return 4096;
        int mb = (int)Math.Floor(totalRamGb * 0.75) * 1024;
        return Math.Clamp(mb, 2048, 16384);
    }

    private static string ReadCpuName()
    {
        try
        {
            using var s = new ManagementObjectSearcher("SELECT Name FROM Win32_Processor");
            foreach (var o in s.Get())
                return (o["Name"]?.ToString() ?? "CPU").Trim();
        }
        catch { }
        return "CPU";
    }

    private static double ReadTotalRamGb()
    {
        try
        {
            using var s = new ManagementObjectSearcher(
                "SELECT TotalPhysicalMemory FROM Win32_ComputerSystem");
            foreach (var o in s.Get())
            {
                double bytes = Convert.ToDouble(o["TotalPhysicalMemory"]);
                return Math.Round(bytes / 1024 / 1024 / 1024, 1);
            }
        }
        catch { }
        return 0;
    }
}
