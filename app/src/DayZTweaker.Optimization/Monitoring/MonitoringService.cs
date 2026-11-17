namespace DayZTweaker.Optimization.Monitoring;

public sealed record MonitoringReport(
    CpuInfo Cpu,
    GpuInfo? Gpu,
    RamInfo Ram,
    DiskInfo Disk,
    OsInfo Os,
    SensorReadout Sensors,
    IReadOnlyList<MonitoringResult> Sections,
    DateTime CapturedUtc);

public sealed class MonitoringService : IDisposable
{
    private readonly SystemMonitor _info = new();
    private readonly HardwareSensors _sensors = new();

    public async Task<MonitoringReport> CaptureAsync(string? gameInstallDir, CancellationToken ct = default)
    {
        var snap = _info.Capture();
        var sensors = _sensors.Read();

        var monitors = new IMonitoring[]
        {
            new TemperatureMonitoring(_sensors),
            new RamMonitoring(),
            new DiskMonitoring(gameInstallDir),
        };

        var sections = new List<MonitoringResult>(monitors.Length);
        foreach (var m in monitors)
            sections.Add(await m.GetAsync(ct).ConfigureAwait(false));

        return new MonitoringReport(snap.Cpu, snap.Gpu, snap.Ram, snap.Disk, snap.Os,
            sensors, sections, DateTime.UtcNow);
    }

    /// <summary>Разовое чтение датчиков (без WMI-снимка) — для трекера сессий.</summary>
    public SensorReadout ReadSensors() => _sensors.Read();

    public void Dispose() => _sensors.Dispose();
}
