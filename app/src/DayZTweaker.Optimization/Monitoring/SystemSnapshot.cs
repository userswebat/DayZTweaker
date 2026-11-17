namespace DayZTweaker.Optimization.Monitoring;

public sealed record CpuInfo(string Name, int Cores, int LogicalProcessors, double LoadPercent);

public sealed record GpuInfo(string Name, double? VramGb, string? DriverVersion);

public sealed record RamInfo(double TotalGb, double UsedGb)
{
    public double UsedPercent => TotalGb > 0 ? Math.Round(UsedGb / TotalGb * 100, 1) : 0;
}

public sealed record DiskInfo(string Drive, double TotalGb, double FreeGb)
{
    public double UsedPercent => TotalGb > 0 ? Math.Round((TotalGb - FreeGb) / TotalGb * 100, 1) : 0;
}

public sealed record TemperatureInfo(double? CpuC, double? GpuC);

public sealed record OsInfo(string Caption, string Version, string Build);

public enum HealthLevel { Ok, Warn, Critical, Unknown }

public sealed record ComponentHealth(string Component, HealthLevel Level, string Message);

public sealed record SystemSnapshot(
    CpuInfo Cpu,
    GpuInfo? Gpu,
    RamInfo Ram,
    DiskInfo Disk,
    OsInfo Os,
    TemperatureInfo Temperature,
    IReadOnlyList<ComponentHealth> Health,
    DateTime CapturedUtc);
