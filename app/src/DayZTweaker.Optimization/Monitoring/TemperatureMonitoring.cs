namespace DayZTweaker.Optimization.Monitoring;

public sealed class TemperatureMonitoring : IMonitoring
{
    private readonly HardwareSensors _sensors;
    public string Id => "temperature-monitoring";

    public TemperatureMonitoring(HardwareSensors sensors) => _sensors = sensors;

    public Task<MonitoringResult> GetAsync(CancellationToken ct = default) => Task.Run(Core, ct);

    private MonitoringResult Core()
    {
        var r = _sensors.Read();
        var messages = new List<string>();
        var metrics = new List<Metric>();

        if (!r.Available)
            return new MonitoringResult(Id, "Температура", MonitoringLevel.Unknown,
                new[] { r.Error ?? "Датчики недоступны (нужны права администратора)" }, metrics);

        var level = MonitoringLevel.Good;
        level = Check("CPU", r.CpuTempC, 80, 90, metrics, messages, level);
        level = Check("GPU", r.GpuTempC, 75, 85, metrics, messages, level);
        level = Check("ОЗУ", r.RamTempC, 55, 75, metrics, messages, level);

        if (r.CpuLoad is { } cl) metrics.Add(new Metric("Загрузка CPU", $"{cl}%"));
        if (r.GpuLoad is { } gl) metrics.Add(new Metric("Загрузка GPU", $"{gl}%"));

        if (metrics.Count == 0)
            return new MonitoringResult(Id, "Температура", MonitoringLevel.Unknown,
                new[] { "Ни один датчик температуры не доступен" }, metrics);

        if (messages.Count == 0) messages.Add("Температуры в норме");
        return new MonitoringResult(Id, "Температура", level, messages, metrics);
    }

    private static MonitoringLevel Check(string name, double? value, double warn, double crit,
        List<Metric> metrics, List<string> messages, MonitoringLevel level)
    {
        if (value is null) return level;
        metrics.Add(new Metric(name, $"{value} °C"));
        if (value >= crit) { messages.Add($"{name}: перегрев ({value} °C)"); return MonitoringLevel.Bad; }
        if (value >= warn) { messages.Add($"{name}: высокая температура ({value} °C)"); return (MonitoringLevel)Math.Max((int)level, (int)MonitoringLevel.Middle); }
        return level;
    }
}
