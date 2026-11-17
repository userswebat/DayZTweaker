using System.Diagnostics;
using System.Text;
using System.Runtime.InteropServices;

namespace DayZTweaker.Optimization.Optimizations;

public delegate (int Code, string Out, string Err) WindowsCommand(string file, string args);

internal static class ProcessRunner
{
    public static (int Code, string Out, string Err) Execute(string file, string args) =>
        Run(file, args, 20000, OutputEncodingFor(file));

    internal static Encoding? OutputEncodingFor(string file)
    {
        var tool = Path.GetFileNameWithoutExtension(file);
        if (tool.Equals("powershell", StringComparison.OrdinalIgnoreCase)) return Encoding.UTF8;
        if (!tool.Equals("sc", StringComparison.OrdinalIgnoreCase)) return null;
        Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
        return Encoding.GetEncoding((int)GetOEMCP());
    }

    [DllImport("kernel32.dll", ExactSpelling = true)]
    private static extern uint GetOEMCP();

    public static (int Code, string Out, string Err) PowerShell(WindowsCommand run, string command) =>
        run("powershell", "-NoProfile -NonInteractive -EncodedCommand " +
            Convert.ToBase64String(Encoding.Unicode.GetBytes(
                "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; " + command)));

    internal static string Failure(string command, (int Code, string Out, string Err) result)
    {
        var parts = new[] { result.Err, result.Out }.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).Distinct();
        var detail = string.Join(Environment.NewLine, parts);
        return $"{command} (код {result.Code}): " +
            (detail.Length > 0 ? detail : result.Code == -1 ? "Время ожидания команды истекло." : "Команда не вернула описание ошибки.");
    }

    public static (int Code, string Out, string Err) Run(string file, string args, int timeoutMs = 15000)
        => Run(file, args, timeoutMs, null);

    /// <summary>
    /// Runs a process and captures stdout/stderr. Streams are read asynchronously so the
    /// <paramref name="timeoutMs"/> is honoured even if the child hangs (and there is no
    /// stdout/stderr buffer deadlock); on timeout the process is killed and partial output
    /// returned. Pass <paramref name="outputEncoding"/> for tools that emit a specific codepage.
    /// </summary>
    public static (int Code, string Out, string Err) Run(string file, string args, int timeoutMs, Encoding? outputEncoding)
    {
        var psi = new ProcessStartInfo(file, args)
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        if (outputEncoding is not null)
        {
            psi.StandardOutputEncoding = outputEncoding;
            psi.StandardErrorEncoding = outputEncoding;
        }

        using var p = Process.Start(psi)!;

        // Drain both pipes concurrently so neither blocks the other or the timeout.
        var outTask = p.StandardOutput.ReadToEndAsync();
        var errTask = p.StandardError.ReadToEndAsync();

        if (!p.WaitForExit(timeoutMs))
        {
            try { p.Kill(true); } catch { }
        }

        // After exit/kill the pipes close, so these complete quickly; bound the wait anyway.
        var o = SafeResult(outTask);
        var e = SafeResult(errTask);
        return (p.HasExited ? p.ExitCode : -1, o, e);
    }

    private static string SafeResult(Task<string> t)
    {
        try { return t.Wait(2000) ? t.Result : ""; }
        catch { return ""; }
    }
}
