using System.Globalization;
using System.Text.Json;
using DayZTweaker.Benchmark;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    public async Task<string> startBenchmark(int processId)
    {
        await _benchmark.StartAsync(processId);
        return Ok(new { running = _benchmark.IsRunning });
    }

    public async Task<string> stopBenchmark()
    {
        await _benchmark.StopAsync();
        return Ok(_benchmark.Summarize());
    }

    private const string FpsBaselineKey = "fpsBaseline";

    // Текущая сводка фреймтайма без остановки замера — для раздела «Статистика».
    public string getFpsLive()
    {
        try { return Ok(new { running = _benchmark.IsRunning, summary = _benchmark.Summarize() }); }
        catch (Exception ex) { return Err(ex.Message); }
    }

    // Запомнить текущую сводку как замер «ДО» (для сравнения эффекта твиков).
    public string markFpsBaseline()
    {
        try
        {
            var summary = _benchmark.Summarize();
            if (summary.SampleCount == 0)
                return Err("Нет данных о кадрах — запусти оверлей и поиграй немного");
            _settings.Set(FpsBaselineKey, JsonSerializer.Serialize(summary, JsonOpts));
            return Ok(summary);
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    // Сохранённый замер «ДО» (или null, если его ещё нет).
    public string getFpsBaseline()
    {
        try
        {
            var raw = _settings.Get(FpsBaselineKey);
            if (string.IsNullOrEmpty(raw)) return Ok(null);
            var baseline = JsonSerializer.Deserialize<BenchmarkSummary>(raw, JsonOpts);
            return Ok(baseline);
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string clearFpsBaseline()
    {
        try { _settings.Set(FpsBaselineKey, null); return Ok(new { cleared = true }); }
        catch (Exception ex) { return Err(ex.Message); }
    }


    public string isDayZRunning()
    {
        try
        {
            var game = FpsOverlayController.FindDayZ();
            return Ok(new { running = game is not null, pid = game?.Pid });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string startFpsOverlay()
    {
        try
        {
            var game = FpsOverlayController.FindDayZ();
            if (game is null) return Err("DayZ не запущена — сначала запусти игру");

            _overlay.Start(game.Value.Pid, game.Value.Hwnd);
            return Ok(new { active = true, pid = game.Value.Pid });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string stopFpsOverlay()
    {
        try
        {
            _overlay.Stop();
            return Ok(new { active = false });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string getOverlaySettings()
    {
        try
        {
            var corner = _settings.Get(OverlayCornerKey) ?? "TopRight";
            var color = _settings.Get(OverlayColorKey) ?? "#FFFFFF";
            double size = 1.0;
            var savedSize = _settings.Get(OverlaySizeKey);
            if (!string.IsNullOrEmpty(savedSize))
                double.TryParse(savedSize, NumberStyles.Float, CultureInfo.InvariantCulture, out size);
            return Ok(new { corner, color, size });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string setOverlayCorner(string corner)
    {
        try
        {
            if (!Enum.TryParse<OverlayCorner>(corner, true, out var c))
                return Err("Неизвестный угол: " + corner);
            _overlay.SetCorner(c);
            _settings.Set(OverlayCornerKey, c.ToString());
            return Ok(new { corner = c.ToString() });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string setOverlayColor(string hex)
    {
        try
        {
            _overlay.SetColor(hex);
            _settings.Set(OverlayColorKey, hex);
            return Ok(new { color = hex });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string setOverlaySize(double scale)
    {
        try
        {
            _overlay.SetScale(scale);
            _settings.Set(OverlaySizeKey, scale.ToString(CultureInfo.InvariantCulture));
            return Ok(new { scale });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }
}
