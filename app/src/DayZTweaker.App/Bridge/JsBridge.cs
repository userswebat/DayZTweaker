using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Serialization;
using DayZTweaker.Benchmark;
using DayZTweaker.Core;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Monitoring;
using DayZTweaker.Profile;
using DayZTweaker.Profile.Binds;
using DayZTweaker.Profile.Graphics;
using DayZTweaker.Profile.Stats;
using DayZTweaker.Services;
using DayZTweaker.Steam;

namespace DayZTweaker.App.Bridge;

[ComVisible(true)]
[ClassInterface(ClassInterfaceType.AutoDual)]
public sealed partial class JsBridge
{
    private readonly SteamPathResolver _steam = new();
    private readonly DayZLocator _locator;
    private readonly DayZProfileLocator _profiles = new();
    private readonly FileSnapshotStore _snapshots = new();
    private readonly OptimizationRegistry _optimizations;
    private readonly DayZWatcher _watcher;
    private readonly FpsBenchmarkService _benchmark;
    private readonly FpsOverlayController _overlay;
    private readonly SystemMonitor _monitor = new();
    private readonly MonitoringService _monitoring = new();
    private readonly SessionTracker _sessions;
    private readonly BindsViewService _binds = new();
    private readonly DayZBindsParser _bindsParser = new();
    private readonly GraphicsSettingsService _graphics = new();
    private readonly ProfileStatsService _stats = new();
    private readonly AutostartService _autostart = new();
    private readonly SteamUserLocator _steamUsers;
    private readonly SteamLocalPlaytime _localPlaytime;
    private readonly SteamCommunityClient _steamCommunity = new();
    private readonly AppSettingsService _settings = new();

    private const string OverlayCornerKey = "overlayCorner";
    private const string OverlayColorKey = "overlayColor";
    private const string OverlaySizeKey = "overlaySize";

    public JsBridge(FpsBenchmarkService benchmark, FpsOverlayController overlay)
    {
        _benchmark = benchmark;
        _overlay = overlay;
        _locator = new DayZLocator(_steam);
        _optimizations = new OptimizationRegistry(_snapshots,
            () => _locator.Locate()?.InstallDir);
        _watcher = new DayZWatcher(_snapshots);
        _watcher.Start();
        _sessions = new SessionTracker(
            sampleTemps: () => { var s = _monitoring.ReadSensors(); return (s.CpuTempC, s.GpuTempC); },
            sampleFps: () =>
            {
                var s = _benchmark.Summarize();
                return s.SampleCount > 0 ? new SessionFps(s.AvgFps, s.OnePercentLow) : null;
            });
        _sessions.Start();
        _steamUsers = new SteamUserLocator(_steam);
        _localPlaytime = new SteamLocalPlaytime(_steam);

        var savedCorner = _settings.Get(OverlayCornerKey);
        if (!string.IsNullOrEmpty(savedCorner) && Enum.TryParse<OverlayCorner>(savedCorner, true, out var sc))
            _overlay.SetCorner(sc);
        var savedColor = _settings.Get(OverlayColorKey);
        if (!string.IsNullOrEmpty(savedColor)) _overlay.SetColor(savedColor);
        var savedSize = _settings.Get(OverlaySizeKey);
        if (!string.IsNullOrEmpty(savedSize) &&
            double.TryParse(savedSize, System.Globalization.NumberStyles.Float,
                System.Globalization.CultureInfo.InvariantCulture, out var ss))
            _overlay.SetScale(ss);
    }

    [ComVisible(false)]
    public Task StopAsync() => Task.WhenAll(_sessions.StopAsync(), _watcher.StopAsync());

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() }
    };
    private static string Ok(object? data) => JsonSerializer.Serialize(new { ok = true, data }, JsonOpts);
    private static string Err(string message) => JsonSerializer.Serialize(new { ok = false, error = message }, JsonOpts);

    private string? ProfileFolder() => _profiles.ResolveActiveFolder();
    private string SettingsPath(string folder) =>
        Directory.EnumerateFiles(folder, "*_settings.DayZProfile").FirstOrDefault()
        ?? Path.Combine(folder, "settings.DayZProfile");
    private string CfgPath(string folder) => Path.Combine(folder, "DayZ.cfg");
    private static string BackupDir(string sub) => AppPaths.Sub(sub);


    public string findDayZ()
    {
        try { var g = _locator.Locate(); return g is null ? Err("DayZ не найдена") : Ok(g); }
        catch (Exception ex) { return Err(ex.Message); }
    }


    public async Task<string> getMonitoring()
    {
        try
        {
            var game = _locator.Locate()?.InstallDir;
            return Ok(await _monitoring.CaptureAsync(game));
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string getSessions()
    {
        try { return Ok(_sessions.GetRecent(50)); }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string getProfileStats()
    {
        try
        {
            var folder = ProfileFolder();
            if (folder is null) return Err("Папка профиля DayZ не найдена");
            return Ok(_stats.Read(SettingsPath(folder)));
        }
        catch (Exception ex) { return Err(ex.Message); }
    }


    public string getAutostart()
    {
        try { return Ok(new { enabled = _autostart.IsEnabled() }); }
        catch (Exception ex) { return Err(ex.Message); }
    }

    public string setAutostart(bool enabled)
    {
        try { _autostart.SetEnabled(enabled); return Ok(new { enabled }); }
        catch (Exception ex) { return Err(ex.Message); }
    }
}
