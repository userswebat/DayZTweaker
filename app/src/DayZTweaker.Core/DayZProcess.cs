using System.Diagnostics;

namespace DayZTweaker.Core;

public static class DayZProcess
{
    public static readonly string[] Names = { "DayZ_x64", "DayZDiag_x64", "DayZ_BE", "DayZ" };

    public static IEnumerable<Process> GetRunning() =>
        Names.SelectMany(n =>
        {
            try { return Process.GetProcessesByName(n); }
            catch { return Array.Empty<Process>(); }
        });

    public static bool AnyRunning() => GetRunning().Any();

    public static IntPtr AllCoresMask()
    {
        int n = Math.Min(Environment.ProcessorCount, 64);
        return unchecked((IntPtr)(long)(n >= 64 ? ~0UL : (((ulong)1 << n) - 1)));
    }
}
