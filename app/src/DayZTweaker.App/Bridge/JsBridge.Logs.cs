using System.Diagnostics;
using System.IO;
using System.Text;
using DayZTweaker.Core;
using CrashLog = DayZTweaker.Core.Logging.Log;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    /// <summary>
    /// Writes a human-readable report of everything the app did into the logs folder as a
    /// UTF-8 .txt (BOM, so Notepad shows Cyrillic), then opens that folder in Explorer.
    /// </summary>
    public string openLogsFolder()
    {
        try
        {
            Directory.CreateDirectory(AppPaths.Logs);
            var file = Path.Combine(AppPaths.Logs, "отчёт-действий.txt");
            // Writing the report is best-effort — the folder must open even if it fails.
            try { File.WriteAllText(file, _log.BuildReadableReport(), new UTF8Encoding(true)); } catch { }
            RevealFolder(AppPaths.Logs);
            return Ok(new { path = file });
        }
        catch (Exception ex)
        {
            CrashLog.Crash("Не удалось открыть папку логов", ex);
            return Err(ex.Message);
        }
    }

    // ShellExecute of the folder itself opens it reliably even from an elevated process,
    // unlike launching explorer.exe (which can silently no-op across integrity levels).
    private static void RevealFolder(string folder)
    {
        try { Process.Start(new ProcessStartInfo { FileName = folder, UseShellExecute = true }); }
        catch
        {
            try { Process.Start(new ProcessStartInfo("explorer.exe", $"\"{folder}\"") { UseShellExecute = true }); }
            catch { }
        }
    }
}
