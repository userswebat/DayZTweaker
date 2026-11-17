using System.Management;

namespace DayZTweaker.Optimization.Monitoring;

public sealed class DiskMonitoring : IMonitoring
{
    private readonly string? _gameDir;
    public string Id => "disk-monitoring";

    public DiskMonitoring(string? gameInstallDir) => _gameDir = gameInstallDir;

    public Task<MonitoringResult> GetAsync(CancellationToken ct = default) =>
        Task.Run(Core, ct);

    private MonitoringResult Core()
    {
        var messages = new List<string>();
        var metrics = new List<Metric>();
        var level = MonitoringLevel.Good;

        if (string.IsNullOrEmpty(_gameDir) || !Directory.Exists(_gameDir))
        {
            return new MonitoringResult(Id, "Диск", MonitoringLevel.Unknown,
                new[] { "Папка с игрой DayZ не найдена" }, metrics);
        }

        var sysRoot = Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\";
        var gameRoot = Path.GetPathRoot(Path.GetFullPath(_gameDir)) ?? sysRoot;

        try
        {
            var d = new DriveInfo(sysRoot);
            if (d.IsReady && d.TotalSize > 0)
            {
                var freePct = d.AvailableFreeSpace * 100.0 / d.TotalSize;
                metrics.Add(new Metric($"Свободно на {sysRoot}",
                    $"{Math.Round(d.AvailableFreeSpace / 1024d / 1024 / 1024, 0)} ГБ ({Math.Round(freePct)}%)"));
                if (freePct < 10) { messages.Add("Мало места на системном диске (<10%)"); level = Worst(level, MonitoringLevel.Bad); }
            }
        }
        catch { }

        var sysSsd = TryIsSsd(sysRoot);
        var gameSsd = TryIsSsd(gameRoot);
        metrics.Add(new Metric("Системный диск", DriveType(sysSsd)));
        metrics.Add(new Metric("Диск с игрой", $"{gameRoot} · {DriveType(gameSsd)}"));

        if (gameSsd == false) { messages.Add("DayZ установлена на HDD — долгие загрузки и фризы"); level = Worst(level, MonitoringLevel.Middle); }
        if (sysSsd == false) { messages.Add("Система на HDD — медленная работа ОС"); level = Worst(level, MonitoringLevel.Middle); }

        if (messages.Count == 0) messages.Add("Всё в порядке, никаких действий не требуется");
        return new MonitoringResult(Id, "Диск", level, messages, metrics);
    }

    private static string DriveType(bool? ssd) => ssd switch { true => "SSD", false => "HDD", _ => "неизвестно" };
    private static MonitoringLevel Worst(MonitoringLevel a, MonitoringLevel b) => (MonitoringLevel)Math.Max((int)a, (int)b);

    private static bool? TryIsSsd(string driveRoot)
    {
        try
        {
            var letter = driveRoot.TrimEnd('\\');
            if (!TryGetDiskNumber(letter, out var disk)) return null;

            var scope = new ManagementScope(@"\\.\root\Microsoft\Windows\Storage");
            scope.Connect();
            using var searcher = new ManagementObjectSearcher(scope,
                new ObjectQuery($"SELECT MediaType, SpindleSpeed FROM MSFT_PhysicalDisk WHERE DeviceId = {disk}"));
            foreach (ManagementBaseObject o in searcher.Get())
            {
                var media = o["MediaType"] as ushort?;
                if (media == 4) return true;
                if (media == 3) return false;
                var spindle = o["SpindleSpeed"] as uint?;
                if (spindle is > 0) return false;
                return null;
            }
        }
        catch { }
        return null;
    }

    private static bool TryGetDiskNumber(string driveLetter, out uint diskNumber)
    {
        diskNumber = 0;
        try
        {
            using var partSearcher = new ManagementObjectSearcher(
                $"ASSOCIATORS OF {{Win32_LogicalDisk.DeviceID='{driveLetter}'}} WHERE AssocClass=Win32_LogicalDiskToPartition");
            var part = partSearcher.Get().OfType<ManagementObject>().FirstOrDefault();
            var partId = part?["DeviceID"]?.ToString();
            if (string.IsNullOrEmpty(partId)) return false;

            using var driveSearcher = new ManagementObjectSearcher(
                $"ASSOCIATORS OF {{Win32_DiskPartition.DeviceID='{partId}'}} WHERE AssocClass=Win32_DiskDriveToDiskPartition");
            var drive = driveSearcher.Get().OfType<ManagementObject>().FirstOrDefault();
            if (drive?["Index"] is { } idx) { diskNumber = Convert.ToUInt32(idx); return true; }
        }
        catch { }
        return false;
    }
}
