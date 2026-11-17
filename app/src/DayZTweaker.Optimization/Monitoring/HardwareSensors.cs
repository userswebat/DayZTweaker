using LibreHardwareMonitor.Hardware;

namespace DayZTweaker.Optimization.Monitoring;

public sealed record SensorReadout(
    bool Available,
    double? CpuTempC,
    double? GpuTempC,
    double? RamTempC,
    double? CpuLoad,
    double? GpuLoad,
    double? MemoryLoad,
    string? Error,
    double? CpuClockMhz = null,
    double? CpuPowerW = null,
    double? GpuClockMhz = null,
    double? GpuPowerW = null,
    double? GpuMemUsedMb = null,
    double? GpuMemTotalMb = null,
    double? MoboTempC = null,
    int? FanRpm = null,
    double? DiskActivityPercent = null);

public sealed class HardwareSensors : IDisposable
{
    private readonly Computer _computer;
    private readonly UpdateVisitor _visitor = new();
    private bool _opened;
    private string? _openError;
    private readonly object _lock = new();

    public HardwareSensors()
    {
        _computer = new Computer
        {
            IsCpuEnabled = true,
            IsGpuEnabled = true,
            IsMemoryEnabled = true,
            IsMotherboardEnabled = true,
            IsStorageEnabled = true,
        };
    }

    private void EnsureOpen()
    {
        if (_opened) return;
        try { _computer.Open(); _opened = true; }
        catch (Exception ex) { _openError = ex.Message; }
    }

    public SensorReadout Read()
    {
        lock (_lock)
        {
            EnsureOpen();
            if (!_opened)
                return new SensorReadout(false, null, null, null, null, null, null,
                    _openError ?? "LibreHardwareMonitor недоступен (нужны права администратора)");

            try
            {
                _computer.Accept(_visitor);
                double? cpuTemp = null, gpuTemp = null, ramTemp = null, cpuLoad = null, gpuLoad = null, memLoad = null;
                double? cpuClock = null, cpuPower = null, gpuClock = null, gpuPower = null;
                double? gpuMemUsed = null, gpuMemTotal = null, moboTemp = null, diskActivity = null;
                int? fanRpm = null;

                foreach (var hw in _computer.Hardware)
                {
                    switch (hw.HardwareType)
                    {
                        case HardwareType.Cpu:
                            cpuTemp = PickTemp(hw, "Package", "Tctl", "Tdie", "Core") ?? cpuTemp;
                            cpuLoad = PickSensor(hw, SensorType.Load, "CPU Total") ?? cpuLoad;
                            cpuClock = AvgCoreClock(hw) ?? cpuClock;
                            cpuPower = PickSensor(hw, SensorType.Power, "Package")
                                       ?? PickSensor(hw, SensorType.Power, "CPU") ?? cpuPower;
                            break;
                        case HardwareType.GpuNvidia:
                        case HardwareType.GpuAmd:
                        case HardwareType.GpuIntel:
                            gpuTemp = PickTemp(hw, "GPU Core", "Core", "Hot Spot") ?? gpuTemp;
                            gpuLoad = PickSensor(hw, SensorType.Load, "GPU Core") ?? gpuLoad;
                            gpuClock = PickSensor(hw, SensorType.Clock, "GPU Core") ?? gpuClock;
                            gpuPower = PickSensor(hw, SensorType.Power, "GPU Package")
                                       ?? PickSensor(hw, SensorType.Power, "GPU") ?? gpuPower;
                            gpuMemUsed = PickData(hw, "GPU Memory Used", "Memory Used") ?? gpuMemUsed;
                            gpuMemTotal = PickData(hw, "GPU Memory Total", "Memory Total") ?? gpuMemTotal;
                            break;
                        case HardwareType.Memory:
                            memLoad = PickSensor(hw, SensorType.Load, "Memory") ?? memLoad;
                            ramTemp = FirstOfType(hw, SensorType.Temperature) ?? ramTemp;
                            break;
                        case HardwareType.Motherboard:
                            moboTemp = PickSubTemp(hw) ?? moboTemp;
                            fanRpm = MaxFan(hw) ?? fanRpm;
                            break;
                        case HardwareType.Storage:
                            // Активность самого загруженного накопителя (%).
                            var act = PickSensor(hw, SensorType.Load, "Total Activity");
                            if (act is { } a && (diskActivity is null || a > diskActivity)) diskActivity = a;
                            break;
                    }
                }

                return new SensorReadout(true, cpuTemp, gpuTemp, ramTemp, cpuLoad, gpuLoad, memLoad, null,
                    cpuClock, cpuPower, gpuClock, gpuPower, gpuMemUsed, gpuMemTotal, moboTemp, fanRpm, diskActivity);
            }
            catch (Exception ex)
            {
                return new SensorReadout(false, null, null, null, null, null, null, ex.Message);
            }
        }
    }

    private static double? PickTemp(IHardware hw, params string[] nameHints)
    {
        var temps = hw.Sensors.Where(s => s.SensorType == SensorType.Temperature && s.Value.HasValue).ToList();
        if (temps.Count == 0) return null;
        foreach (var hint in nameHints)
        {
            var m = temps.FirstOrDefault(s => s.Name.Contains(hint, StringComparison.OrdinalIgnoreCase));
            if (m is not null) return Math.Round(m.Value!.Value, 1);
        }
        return Math.Round(temps.Max(s => s.Value!.Value), 1);
    }

    private static double? PickSensor(IHardware hw, SensorType type, string name)
    {
        var s = hw.Sensors.FirstOrDefault(x => x.SensorType == type &&
            x.Name.Contains(name, StringComparison.OrdinalIgnoreCase) && x.Value.HasValue);
        return s?.Value is { } v ? Math.Round(v, 1) : null;
    }

    private static double? FirstOfType(IHardware hw, SensorType type)
    {
        var s = hw.Sensors.FirstOrDefault(x => x.SensorType == type && x.Value.HasValue);
        return s?.Value is { } v ? Math.Round(v, 1) : null;
    }

    // Средняя частота ядер CPU (МГц): берём все Clock-сенсоры с «Core» в имени.
    private static double? AvgCoreClock(IHardware hw)
    {
        var clocks = hw.Sensors
            .Where(s => s.SensorType == SensorType.Clock && s.Value.HasValue
                        && s.Name.Contains("Core", StringComparison.OrdinalIgnoreCase)
                        && s.Value!.Value > 1) // отсекаем нулевые/служебные
            .Select(s => s.Value!.Value)
            .ToList();
        if (clocks.Count == 0) return null;
        return Math.Round(clocks.Average(), 0);
    }

    // Объём в МБ: GPU-память отдаётся как SmallData (МБ) или Data (ГБ).
    private static double? PickData(IHardware hw, params string[] nameHints)
    {
        foreach (var hint in nameHints)
        {
            var s = hw.Sensors.FirstOrDefault(x =>
                (x.SensorType == SensorType.SmallData || x.SensorType == SensorType.Data)
                && x.Value.HasValue && x.Name.Contains(hint, StringComparison.OrdinalIgnoreCase));
            if (s?.Value is { } v)
                return Math.Round(s.SensorType == SensorType.Data ? v * 1024 : v, 0);
        }
        return null;
    }

    // Температура матплаты/VRM и обороты кулеров живут в под-железе (чип SuperIO).
    private static double? PickSubTemp(IHardware hw)
    {
        foreach (var sub in hw.SubHardware)
        {
            var m = sub.Sensors
                .Where(s => s.SensorType == SensorType.Temperature && s.Value.HasValue)
                .OrderByDescending(s => s.Name.Contains("VRM", StringComparison.OrdinalIgnoreCase))
                .FirstOrDefault();
            if (m?.Value is { } v) return Math.Round(v, 1);
        }
        return null;
    }

    private static int? MaxFan(IHardware hw)
    {
        int? max = null;
        foreach (var sub in hw.SubHardware)
            foreach (var s in sub.Sensors.Where(s => s.SensorType == SensorType.Fan && s.Value is > 0))
            {
                var rpm = (int)Math.Round(s.Value!.Value);
                if (max is null || rpm > max) max = rpm;
            }
        return max;
    }

    public void Dispose()
    {
        try { if (_opened) _computer.Close(); } catch { }
    }

    private sealed class UpdateVisitor : IVisitor
    {
        public void VisitComputer(IComputer computer) => computer.Traverse(this);
        public void VisitHardware(IHardware hardware)
        {
            hardware.Update();
            foreach (var sub in hardware.SubHardware) sub.Accept(this);
        }
        public void VisitSensor(ISensor sensor) { }
        public void VisitParameter(IParameter parameter) { }
    }
}
