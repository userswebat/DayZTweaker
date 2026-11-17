using System.Management;
using Microsoft.Win32;

namespace DayZTweaker.Optimization.Monitoring;

public sealed class SystemMonitor
{
    public SystemSnapshot Capture()
    {
        var cpu = GetCpu();
        var gpu = GetGpu();
        var ram = GetRam();
        var disk = GetDisk();
        var os = GetOs();
        var temp = GetTemperature();

        var health = new List<ComponentHealth>
        {
            Evaluate("Температура", temp.CpuC, 80, 90, "°C"),
            RamHealth(ram),
            DiskHealth(disk),
        };

        return new SystemSnapshot(cpu, gpu, ram, disk, os, temp, health, DateTime.UtcNow);
    }

    private static CpuInfo GetCpu()
    {
        using var s = new ManagementObjectSearcher(
            "SELECT Name, NumberOfCores, NumberOfLogicalProcessors, LoadPercentage FROM Win32_Processor");
        foreach (var o in s.Get())
        {
            return new CpuInfo(
                Name: (o["Name"]?.ToString() ?? "CPU").Trim(),
                Cores: ToInt(o["NumberOfCores"]),
                LogicalProcessors: ToInt(o["NumberOfLogicalProcessors"]),
                LoadPercent: ToInt(o["LoadPercentage"]));
        }
        return new CpuInfo("CPU", 0, 0, 0);
    }

    private static GpuInfo? GetGpu()
    {
        using var s = new ManagementObjectSearcher(
            "SELECT Name, AdapterRAM, DriverVersion FROM Win32_VideoController");
        GpuInfo? best = null;
        foreach (var o in s.Get())
        {
            var name = o["Name"]?.ToString() ?? "GPU";

            double? vram = ReadVramGbFromRegistry(name)
                ?? (o["AdapterRAM"] is not null
                    ? Math.Round(Convert.ToInt64(o["AdapterRAM"]) / 1024d / 1024 / 1024, 1)
                    : null);

            var gpu = new GpuInfo(name, vram, o["DriverVersion"]?.ToString());
            if (best is null || name.Contains("NVIDIA", StringComparison.OrdinalIgnoreCase)
                             || name.Contains("Radeon", StringComparison.OrdinalIgnoreCase))
                best = gpu;
        }
        return best;
    }

    private const string DisplayClassKey =
        @"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}";

    private static double? ReadVramGbFromRegistry(string gpuName)
    {
        try
        {
            using var cls = Registry.LocalMachine.OpenSubKey(DisplayClassKey);
            if (cls is null) return null;

            foreach (var subName in cls.GetSubKeyNames())
            {
                if (subName.Length != 4 || !subName.All(char.IsDigit)) continue;

                using var k = cls.OpenSubKey(subName);
                if (k?.GetValue("DriverDesc") is not string desc) continue;
                if (!NamesMatch(desc, gpuName)) continue;

                long bytes = ReadQword(k, "HardwareInformation.qwMemorySize");
                if (bytes > 0) return Math.Round(bytes / 1024d / 1024 / 1024, 1);
            }
        }
        catch { }
        return null;
    }

    private static bool NamesMatch(string a, string b) =>
        string.Equals(a, b, StringComparison.OrdinalIgnoreCase)
        || a.Contains(b, StringComparison.OrdinalIgnoreCase)
        || b.Contains(a, StringComparison.OrdinalIgnoreCase);

    private static long ReadQword(RegistryKey key, string name) =>
        key.GetValue(name) switch
        {
            long l => l,
            int i => i,
            byte[] b when b.Length >= 8 => BitConverter.ToInt64(b, 0),
            _ => 0
        };

    private static RamInfo GetRam()
    {
        using var s = new ManagementObjectSearcher(
            "SELECT TotalVisibleMemorySize, FreePhysicalMemory FROM Win32_OperatingSystem");
        foreach (var o in s.Get())
        {
            double totalKb = Convert.ToDouble(o["TotalVisibleMemorySize"]);
            double freeKb = Convert.ToDouble(o["FreePhysicalMemory"]);
            double totalGb = Math.Round(totalKb / 1024 / 1024, 1);
            double usedGb = Math.Round((totalKb - freeKb) / 1024 / 1024, 1);
            return new RamInfo(totalGb, usedGb);
        }
        return new RamInfo(0, 0);
    }

    private static DiskInfo GetDisk()
    {
        var sys = Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\";
        var d = new DriveInfo(sys);
        if (!d.IsReady) return new DiskInfo(sys, 0, 0);
        return new DiskInfo(
            d.Name,
            Math.Round(d.TotalSize / 1024d / 1024 / 1024, 1),
            Math.Round(d.AvailableFreeSpace / 1024d / 1024 / 1024, 1));
    }

    private static OsInfo GetOs()
    {
        try
        {
            using var s = new ManagementObjectSearcher(
                "SELECT Caption, Version, BuildNumber FROM Win32_OperatingSystem");
            foreach (var o in s.Get())
                return new OsInfo(
                    (o["Caption"]?.ToString() ?? "Windows").Trim(),
                    o["Version"]?.ToString() ?? "",
                    o["BuildNumber"]?.ToString() ?? "");
        }
        catch { }
        return new OsInfo("Windows", Environment.OSVersion.Version.ToString(), "");
    }

    private static TemperatureInfo GetTemperature()
    {
        try
        {
            using var s = new ManagementObjectSearcher(
                @"root\WMI", "SELECT CurrentTemperature FROM MSAcpi_ThermalZoneTemperature");
            foreach (var o in s.Get())
            {
                var kelvinTenths = Convert.ToDouble(o["CurrentTemperature"]);
                return new TemperatureInfo(Math.Round(kelvinTenths / 10 - 273.15, 1), null);
            }
        }
        catch { }
        return new TemperatureInfo(null, null);
    }

    private static ComponentHealth Evaluate(string name, double? value, double warn, double crit, string unit)
    {
        if (value is null) return new ComponentHealth(name, HealthLevel.Unknown, "Нет данных датчика");
        var level = value >= crit ? HealthLevel.Critical
                  : value >= warn ? HealthLevel.Warn
                  : HealthLevel.Ok;
        var msg = level == HealthLevel.Ok
            ? "Всё в порядке, никаких действий не требуется"
            : $"{value}{unit} — обратите внимание";
        return new ComponentHealth(name, level, msg);
    }

    private static ComponentHealth RamHealth(RamInfo ram)
    {
        var level = ram.UsedPercent >= 90 ? HealthLevel.Critical
                  : ram.UsedPercent >= 80 ? HealthLevel.Warn
                  : HealthLevel.Ok;
        return new ComponentHealth("Оперативная память", level,
            level == HealthLevel.Ok ? "Всё в порядке, никаких действий не требуется"
                                    : $"Занято {ram.UsedPercent}%");
    }

    private static ComponentHealth DiskHealth(DiskInfo disk)
    {
        var level = disk.FreeGb < 10 ? HealthLevel.Critical
                  : disk.FreeGb < 25 ? HealthLevel.Warn
                  : HealthLevel.Ok;
        return new ComponentHealth("Диск", level,
            level == HealthLevel.Ok ? "Всё в порядке, никаких действий не требуется"
                                    : $"Свободно {disk.FreeGb} ГБ");
    }

    private static int ToInt(object? o) => o is null ? 0 : Convert.ToInt32(o);
}
