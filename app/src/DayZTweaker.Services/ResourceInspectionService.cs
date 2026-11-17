using System.Diagnostics;
using System.Runtime.InteropServices;

namespace DayZTweaker.Services;

public sealed record ProcessReading(int Id, string Name, long WorkingSetBytes, long PrivateBytes, double? CpuPercent,
    bool? SystemLocation, string? Priority, string? Path, bool IsGame, bool CanControl);
public sealed record ResourceReport(DateTimeOffset CapturedAt, ulong? TotalBytes, ulong? AvailableBytes,
    IReadOnlyList<ProcessReading> Processes, int UnreadableProcesses, int ObservedProcesses);

public sealed class ResourceInspectionService
{
    private readonly object _gate = new();
    private readonly Dictionary<int, (long Start, TimeSpan Cpu, long Timestamp)> _previous = new();
    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length, Load;
        public ulong TotalPhysical, AvailablePhysical, TotalPageFile, AvailablePageFile, TotalVirtual, AvailableVirtual, AvailableExtendedVirtual;
    }
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);

    public static double? CpuUsage(TimeSpan oldCpu, TimeSpan cpu, double elapsedSeconds, int logicalProcessors)
    {
        if (elapsedSeconds < .2 || logicalProcessors <= 0 || cpu < oldCpu) return null;
        return Math.Round(Math.Clamp((cpu - oldCpu).TotalSeconds / elapsedSeconds / logicalProcessors * 100, 0, 100), 1);
    }

    public ResourceReport Capture()
    {
        lock (_gate)
        {
            var memory = new MemoryStatus { Length = (uint)Marshal.SizeOf<MemoryStatus>() };
            bool hasMemory = GlobalMemoryStatusEx(ref memory);
            var readings = new List<ProcessReading>(); var next = new Dictionary<int, (long, TimeSpan, long)>();
            int denied = 0, observed = 0;
            foreach (var process in Process.GetProcesses())
            {
                using (process)
                {
                    observed++;
                    try
                    {
                        var id = process.Id; var name = process.ProcessName;
                        var working = process.WorkingSet64; var committed = process.PrivateMemorySize64;
                        double? cpu = null; bool? system = null;
                        string? path = null, priority = null;
                        try
                        {
                            var start = process.StartTime.ToUniversalTime().Ticks; var total = process.TotalProcessorTime;
                            var timestamp = Stopwatch.GetTimestamp();
                            if (_previous.TryGetValue(id, out var old) && old.Start == start)
                                cpu = CpuUsage(old.Cpu, total, (timestamp - old.Timestamp) / (double)Stopwatch.Frequency, Environment.ProcessorCount);
                            next[id] = (start, total, timestamp);
                        }
                        catch { }
                        try
                        {
                            path = process.MainModule?.FileName;
                            system = ProcessControlService.SystemLocation(path);
                        }
                        catch { }
                        try { priority = process.PriorityClass.ToString(); }
                        catch { }
                        readings.Add(new(id, name, working, committed, cpu, system, priority, path,
                            ProcessControlService.IsGame(name), !ProcessControlService.IsProtected(name, id, system, Environment.ProcessId)));
                    }
                    catch { denied++; }
                }
            }
            _previous.Clear(); foreach (var pair in next) _previous[pair.Key] = pair.Value;
            return new(DateTimeOffset.UtcNow, hasMemory ? memory.TotalPhysical : null, hasMemory ? memory.AvailablePhysical : null,
                readings.OrderByDescending(x => x.WorkingSetBytes).ToArray(), denied, observed);
        }
    }
}
