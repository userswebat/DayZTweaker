using System.Diagnostics;
using DayZTweaker.Optimization.Monitoring;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    public Task<string> getHardwareAnalysis() => Task.Run(() =>
    {
        try { return Ok(new HardwareAnalysisService().Read()); }
        catch (Exception ex) { return Err(ex.Message); }
    });

    // Only explicit UI clicks open these Windows pages. No arbitrary URI or command execution.
    public string openDiagnosticSettings(string page)
    {
        var uri = page switch
        {
            "graphics" => "ms-settings:display-advancedgraphics",
            "network" => "ms-settings:network-advancedsettings",
            "diagnostics" => "ms-settings:privacy-feedback",
            "start" => "ms-settings:personalization-start",
            "data" => "ms-settings:datausage",
            "apps" => "ms-settings:appsfeatures",
            _ => null
        };
        if (uri is null) return Err("Неизвестная страница настроек.");
        try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); return Ok(new { opened = true }); }
        catch (Exception ex) { return Err(ex.Message); }
    }
}
