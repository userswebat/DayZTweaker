using System.Management;

namespace DayZTweaker.Optimization.Monitoring;

public sealed class RamMonitoring : IMonitoring
{
    public string Id => "ram-monitoring";

    public Task<MonitoringResult> GetAsync(CancellationToken ct = default) => Task.Run(Core, ct);

    private MonitoringResult Core()
    {
        var messages = new List<string>();
        var metrics = new List<Metric>();
        var level = MonitoringLevel.Good;

        int modules = 0;
        uint ratedSpeed = 0, runningSpeed = 0;
        try
        {
            using var s = new ManagementObjectSearcher(
                "SELECT Capacity, Speed, ConfiguredClockSpeed FROM Win32_PhysicalMemory");
            foreach (ManagementBaseObject o in s.Get())
            {
                modules++;
                if (o["Speed"] is { } sp) ratedSpeed = Math.Max(ratedSpeed, Convert.ToUInt32(sp));
                if (o["ConfiguredClockSpeed"] is { } cc) runningSpeed = Math.Max(runningSpeed, Convert.ToUInt32(cc));
            }
        }
        catch { }

        double usedPct = 0, totalGb = 0;
        try
        {
            using var s = new ManagementObjectSearcher(
                "SELECT TotalVisibleMemorySize, FreePhysicalMemory FROM Win32_OperatingSystem");
            foreach (ManagementBaseObject o in s.Get())
            {
                double total = Convert.ToDouble(o["TotalVisibleMemorySize"]);
                double free = Convert.ToDouble(o["FreePhysicalMemory"]);
                totalGb = Math.Round(total / 1024 / 1024, 1);
                usedPct = Math.Round((total - free) / total * 100, 1);
            }
        }
        catch { }

        if (totalGb > 0) metrics.Add(new Metric("Объём", $"{totalGb} ГБ · занято {usedPct}%"));
        if (modules > 0) metrics.Add(new Metric("Модули", $"{modules} шт · {(modules >= 2 ? "двухканальный" : "одноканальный")}"));
        if (runningSpeed > 0)
            metrics.Add(new Metric("Частота", ratedSpeed > runningSpeed
                ? $"{runningSpeed} МГц (заявлено {ratedSpeed})" : $"{runningSpeed} МГц"));

        if (usedPct > 99) { messages.Add("Критическая нехватка памяти"); level = Worst(level, MonitoringLevel.Bad); }
        else if (usedPct > 90) { messages.Add("Мало свободной памяти"); level = Worst(level, MonitoringLevel.Middle); }

        if (modules == 1) { messages.Add("Одноканальный режим — поставьте вторую планку для +FPS"); level = Worst(level, MonitoringLevel.Middle); }

        if (ratedSpeed > 0 && runningSpeed > 0 && runningSpeed + runningSpeed * 0.01 < ratedSpeed)
        { messages.Add($"ОЗУ работает ниже заявленной частоты — включите XMP/EXPO в BIOS"); level = Worst(level, MonitoringLevel.Middle); }

        if (messages.Count == 0) messages.Add("Всё в порядке, никаких действий не требуется");
        return new MonitoringResult(Id, "Оперативная память", level, messages, metrics);
    }

    private static MonitoringLevel Worst(MonitoringLevel a, MonitoringLevel b) => (MonitoringLevel)Math.Max((int)a, (int)b);
}
