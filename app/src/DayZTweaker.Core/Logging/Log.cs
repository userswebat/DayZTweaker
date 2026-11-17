namespace DayZTweaker.Core.Logging;

public static class Log
{
    private static readonly object Gate = new();

    public static void Info(string message) => Write("INFO", message);
    public static void Warn(string message) => Write("WARN", message);
    public static void Error(string message) => Write("ERROR", message);

    public static void Error(Exception ex, string? context = null) =>
        Write("ERROR", context is null ? ex.ToString() : $"{context}: {ex}");

    /// <summary>
    /// Writes a standalone crash report file under <see cref="AppPaths.Crashes"/> and a
    /// one-line summary into the daily log. Returns the crash file path, or null if it
    /// could not be written. Best-effort: never throws.
    /// </summary>
    public static string? Crash(string context, Exception? ex = null, string? detail = null)
    {
        Write("ERROR", $"CRASH: {context}{(detail is null ? "" : $" — {detail}")}"
            + (ex is null ? "" : $" ({ex.GetType().Name}: {ex.Message})"));
        try
        {
            Directory.CreateDirectory(AppPaths.Crashes);
            var now = DateTime.Now;
            var file = Path.Combine(AppPaths.Crashes, $"crash-{now:yyyyMMdd-HHmmss-fff}.log");

            var sb = new System.Text.StringBuilder();
            sb.AppendLine($"DayZTweaker crash report");
            sb.AppendLine($"Time        : {now:yyyy-MM-dd HH:mm:ss.fff} (local)");
            sb.AppendLine($"Context     : {context}");
            if (!string.IsNullOrWhiteSpace(detail)) sb.AppendLine($"Detail      : {detail}");
            try
            {
                var asm = System.Reflection.Assembly.GetEntryAssembly()?.GetName();
                sb.AppendLine($"App version : {asm?.Version?.ToString() ?? "n/a"}");
            }
            catch { }
            sb.AppendLine($"OS          : {Environment.OSVersion} ({(Environment.Is64BitOperatingSystem ? "x64" : "x86")})");
            sb.AppendLine($".NET        : {Environment.Version}");
            sb.AppendLine();
            if (ex is not null)
            {
                sb.AppendLine("Exception:");
                sb.AppendLine(ex.ToString());
            }
            else
            {
                sb.AppendLine("No exception object (handled failure).");
            }

            lock (Gate) File.WriteAllText(file, sb.ToString());
            return file;
        }
        catch { return null; }
    }

    private static void Write(string level, string message)
    {
        try
        {
            Directory.CreateDirectory(AppPaths.Logs);
            var file = Path.Combine(AppPaths.Logs, $"dayztweaker-{DateTime.Now:yyyyMMdd}.log");
            var line = $"{DateTime.Now:HH:mm:ss.fff} [{level}] {message}{Environment.NewLine}";
            lock (Gate) File.AppendAllText(file, line);
        }
        catch { }
    }
}
