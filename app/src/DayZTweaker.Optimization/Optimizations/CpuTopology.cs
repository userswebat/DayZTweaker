using System.Numerics;
using System.Runtime.InteropServices;

namespace DayZTweaker.Optimization.Optimizations;

public static class CpuTopology
{
    private const int RelationProcessorCore = 0;
    private const int RelationCache = 2;

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetLogicalProcessorInformationEx(
        int relationshipType, IntPtr buffer, ref uint returnedLength);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetSystemCpuSetInformation(
        IntPtr information, uint bufferLength, out uint returnedLength, IntPtr process, uint flags);

    public sealed record Core(ulong Mask, byte EfficiencyClass);
    public sealed record Plan(ulong Mask, int LogicalCount, string Description);

    public sealed record LaunchCpu(int PhysicalCores, int RecommendedCores, int LogicalThreads, string Description);

    private static int PopCount(ulong m) => BitOperations.PopCount(m);

    private static (List<Core> cores, List<ulong> l3) Read()
    {
        var cores = new List<Core>();
        var l3 = new List<ulong>();
        foreach (var rel in new[] { RelationProcessorCore, RelationCache })
        {
            uint len = 0;
            GetLogicalProcessorInformationEx(rel, IntPtr.Zero, ref len);
            if (len == 0) continue;
            IntPtr buf = Marshal.AllocHGlobal((int)len);
            try
            {
                if (!GetLogicalProcessorInformationEx(rel, buf, ref len)) continue;
                long off = 0;
                while (off < len)
                {
                    IntPtr rec = buf + (int)off;
                    int size = Marshal.ReadInt32(rec, 4);
                    if (size <= 0) break;
                    if (rel == RelationProcessorCore)
                    {
                        byte eff = Marshal.ReadByte(rec, 9);
                        ulong mask = (ulong)Marshal.ReadInt64(rec, 32);
                        if (mask != 0) cores.Add(new Core(mask, eff));
                    }
                    else
                    {
                        byte level = Marshal.ReadByte(rec, 8);
                        if (level == 3)
                        {
                            ulong mask = (ulong)Marshal.ReadInt64(rec, 40);
                            if (mask != 0) l3.Add(mask);
                        }
                    }
                    off += size;
                }
            }
            finally { Marshal.FreeHGlobal(buf); }
        }
        return (cores, l3);
    }

    public static Plan Recommend()
    {
        var (cores, l3) = Read();
        ulong allCores = 0; foreach (var c in cores) allCores |= c.Mask;
        if (allCores == 0) allCores = ((ulong)1 << Math.Min(Environment.ProcessorCount, 64)) - 1;

        if (l3.Count >= 2)
        {
            ulong best = l3[0];
            foreach (var g in l3) if (PopCount(g) > PopCount(best)) best = g;
            return new Plan(best, PopCount(best), $"Один CCD (группа L3), {PopCount(best)} потоков");
        }

        if (cores.Count > 0)
        {
            byte maxEff = 0; foreach (var c in cores) if (c.EfficiencyClass > maxEff) maxEff = c.EfficiencyClass;
            byte minEff = byte.MaxValue; foreach (var c in cores) if (c.EfficiencyClass < minEff) minEff = c.EfficiencyClass;
            if (maxEff != minEff)
            {
                ulong perf = 0; foreach (var c in cores) if (c.EfficiencyClass == maxEff) perf |= c.Mask;
                if (PopCount(perf) >= 2)
                    return new Plan(perf, PopCount(perf), $"P-ядра (без E-ядер), {PopCount(perf)} потоков");
            }
        }

        return new Plan(allCores, PopCount(allCores), $"Все ядра, {PopCount(allCores)} потоков");
    }

    public static LaunchCpu DescribeForLaunch()
    {
        var (cores, l3) = Read();
        int physical = cores.Count;
        int logical = 0; foreach (var c in cores) logical += PopCount(c.Mask);

        if (physical == 0)
        {
            int lp = Math.Max(1, Environment.ProcessorCount);
            return new LaunchCpu(lp, lp, lp, $"{lp} логических ядер");
        }

        if (l3.Count >= 2)
        {
            ulong best = l3[0];
            foreach (var g in l3) if (PopCount(g) > PopCount(best)) best = g;
            int ccdCores = 0;
            foreach (var c in cores) if (c.Mask != 0 && (c.Mask & best) == c.Mask) ccdCores++;
            if (ccdCores < 1) ccdCores = physical;
            return new LaunchCpu(physical, ccdCores, logical,
                $"Один CCD: {ccdCores} из {physical} ядер");
        }

        byte maxEff = 0, minEff = byte.MaxValue;
        foreach (var c in cores) { if (c.EfficiencyClass > maxEff) maxEff = c.EfficiencyClass; if (c.EfficiencyClass < minEff) minEff = c.EfficiencyClass; }
        if (maxEff != minEff)
        {
            int pCores = 0;
            foreach (var c in cores) if (c.EfficiencyClass == maxEff) pCores++;
            if (pCores >= 2)
                return new LaunchCpu(physical, pCores, logical,
                    $"P-ядра: {pCores} из {physical}");
        }

        return new LaunchCpu(physical, physical, logical, $"{physical} ядер / {logical} потоков");
    }

    public static bool IsHeterogeneous()
    {
        var (cores, _) = Read();
        if (cores.Count == 0) return false;
        byte first = cores[0].EfficiencyClass;
        foreach (var c in cores) if (c.EfficiencyClass != first) return true;
        return false;
    }

    public static uint[] RecommendedCpuSetIds()
    {
        ulong mask = Recommend().Mask;
        uint len = 0;
        GetSystemCpuSetInformation(IntPtr.Zero, 0, out len, IntPtr.Zero, 0);
        if (len == 0) return Array.Empty<uint>();
        IntPtr buf = Marshal.AllocHGlobal((int)len);
        try
        {
            if (!GetSystemCpuSetInformation(buf, len, out len, IntPtr.Zero, 0)) return Array.Empty<uint>();
            var ids = new List<uint>();
            long off = 0;
            while (off < len)
            {
                IntPtr rec = buf + (int)off;
                int size = Marshal.ReadInt32(rec, 0);
                if (size <= 0) break;
                int type = Marshal.ReadInt32(rec, 4);
                if (type == 0)
                {
                    uint id = (uint)Marshal.ReadInt32(rec, 8);
                    ushort group = (ushort)Marshal.ReadInt16(rec, 12);
                    byte lpIndex = Marshal.ReadByte(rec, 14);
                    if (group == 0 && lpIndex < 64 && (mask & (1UL << lpIndex)) != 0)
                        ids.Add(id);
                }
                off += size;
            }
            return ids.ToArray();
        }
        finally { Marshal.FreeHGlobal(buf); }
    }
}
