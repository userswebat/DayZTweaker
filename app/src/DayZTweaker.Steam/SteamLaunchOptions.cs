using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using DayZTweaker.Core;
using DayZTweaker.Core.Logging;
using DayZTweaker.Core.Models;

namespace DayZTweaker.Steam;

public sealed class SteamLaunchOptions
{
    private const uint WM_CLOSE = 0x0010;
    private const int CloseTimeoutMs = 60_000;

    private readonly SteamPathResolver _resolver;
    private readonly SteamUserLocator _users;

    public SteamLaunchOptions(SteamPathResolver resolver, SteamUserLocator users)
    {
        _resolver = resolver;
        _users = users;
    }

    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    public sealed record ApplyResult(bool Written, bool SteamRestarted, string LaunchOptions, string ConfigPath);


    public string? GetConfigPathForCurrentUser()
    {
        var steamRoot = _resolver.GetSteamInstallPath();
        if (steamRoot is null) return null;

        var user = _users.GetCurrentUser();
        if (user is null || !long.TryParse(user.SteamId64, out var id64)) return null;

        var accountId = (id64 - SteamUser.SteamIdBase).ToString(CultureInfo.InvariantCulture);
        var path = Path.Combine(steamRoot, SteamConstants.Paths.UserDataFolder,
            accountId, SteamConstants.Paths.LocalConfigRelative);
        return File.Exists(path) ? path : null;
    }


    public DayZLaunchSettings ReadSettings(int appId = SteamConstants.DayZAppId)
    {
        var configPath = GetConfigPathForCurrentUser();
        if (configPath is null) return new DayZLaunchSettings();
        return LaunchOptionsText.Parse(ReadRawLaunchOptions(File.ReadAllText(configPath), appId));
    }

    public string ReadRawLaunchOptions(string content, int appId)
    {
        int softwareIdx = content.IndexOf("Software", StringComparison.Ordinal);
        if (softwareIdx < 0) softwareIdx = 0;

        var appTag = "\"" + appId.ToString(CultureInfo.InvariantCulture) + "\"";
        int appIdx = content.IndexOf(appTag, softwareIdx, StringComparison.Ordinal);
        if (appIdx < 0) return "";

        int closing = FindClosingBrace(content, appIdx);
        int loIdx = content.IndexOf("\"LaunchOptions\"", appIdx, StringComparison.Ordinal);
        if (loIdx < 0 || (closing >= 0 && loIdx > closing)) return "";

        int q1 = FindUnescapedQuote(content, loIdx + "\"LaunchOptions\"".Length);
        if (q1 < 0) return "";
        int q2 = FindUnescapedQuote(content, q1 + 1);
        if (q2 < 0) return "";

        return Unescape(content.Substring(q1 + 1, q2 - q1 - 1));
    }


    public async Task<ApplyResult> ApplyAsync(DayZLaunchSettings settings,
        int appId = SteamConstants.DayZAppId, bool restartSteam = true)
    {
        var configPath = GetConfigPathForCurrentUser()
            ?? throw new InvalidOperationException("Не найден localconfig.vdf текущего аккаунта Steam.");

        return await ApplyRawAsync(configPath, LaunchOptionsText.Build(settings), appId, restartSteam);
    }

    public async Task<ApplyResult> ApplyRawAsync(string configPath, string launchOptions,
        int appId = SteamConstants.DayZAppId, bool restartSteam = true)
    {
        bool steamWasRunning = SteamIsRunning();
        bool restarted = false;

        if (steamWasRunning && restartSteam)
        {
            if (!await CloseSteamAsync())
                throw new InvalidOperationException(
                    "Не удалось закрыть Steam. Закройте его вручную и попробуйте снова.");
        }

        WriteLaunchOptions(configPath, appId, launchOptions);

        if (steamWasRunning && restartSteam)
        {
            await Task.Delay(500);
            StartSteam();
            restarted = true;
        }

        return new ApplyResult(true, restarted, launchOptions, configPath);
    }

    public void WriteLaunchOptions(string configPath, int appId, string launchOptions)
    {
        if (!File.Exists(configPath))
            throw new FileNotFoundException("Файл localconfig.vdf не найден", configPath);

        var content = File.ReadAllText(configPath);
        int softwareIdx = content.IndexOf("Software", StringComparison.Ordinal);
        if (softwareIdx < 0)
            throw new InvalidOperationException("Секция 'Software' не найдена в localconfig.vdf");

        var appTag = "\"" + appId.ToString(CultureInfo.InvariantCulture) + "\"";
        int appIdx = content.IndexOf(appTag, softwareIdx, StringComparison.Ordinal);
        if (appIdx < 0)
        {
            content = AddAppSection(content, appTag);
            appIdx = content.IndexOf(appTag, softwareIdx, StringComparison.Ordinal);
        }

        content = SetLaunchOptions(content, appIdx, Escape(launchOptions));
        File.WriteAllText(configPath, content);
    }

    private static string AddAppSection(string content, string appTag)
    {
        int apps = content.IndexOf("\"apps\"", StringComparison.Ordinal);
        if (apps < 0)
            throw new InvalidOperationException("Секция 'apps' не найдена в localconfig.vdf");

        int brace = content.IndexOf('{', apps);
        if (brace < 0)
            throw new InvalidOperationException("Повреждённая секция 'apps' в localconfig.vdf");

        var block = "\n\t\t\t\t\t" + appTag +
                    "\n\t\t\t\t\t{\n\t\t\t\t\t\t\"LaunchOptions\"\t\t\"\"\n\t\t\t\t\t}\n";
        return content.Insert(brace + 1, block);
    }

    private static string SetLaunchOptions(string content, int appIdIndex, string escapedValue)
    {
        const string key = "\"LaunchOptions\"";
        int closing = FindClosingBrace(content, appIdIndex);
        int loIdx = content.IndexOf(key, appIdIndex, StringComparison.Ordinal);

        if (loIdx >= 0 && (closing < 0 || loIdx < closing))
        {
            int q1 = FindUnescapedQuote(content, loIdx + key.Length);
            int q2 = q1 >= 0 ? FindUnescapedQuote(content, q1 + 1) : -1;
            if (q1 >= 0 && q2 >= 0)
            {
                content = content.Remove(q1 + 1, q2 - q1 - 1);
                content = content.Insert(q1 + 1, escapedValue);
                return content;
            }
        }

        int at = closing >= 0 ? closing : content.Length;
        var insert = "\t\t\t\t\t\t\"LaunchOptions\"\t\t\"" + escapedValue + "\"\n\t\t\t\t\t";
        return content.Insert(at, insert);
    }


    private static int FindUnescapedQuote(string text, int startIndex)
    {
        int i = startIndex;
        while (true)
        {
            int q = text.IndexOf('"', i);
            if (q < 0) return -1;
            int backslashes = 0, j = q - 1;
            while (j >= 0 && text[j] == '\\') { backslashes++; j--; }
            if (backslashes % 2 == 0) return q;
            i = q + 1;
        }
    }

    private static int FindClosingBrace(string content, int startIndex)
    {
        int depth = 0;
        bool opened = false;
        for (int i = startIndex; i < content.Length; i++)
        {
            char c = content[i];
            if (c == '{') { opened = true; depth++; }
            else if (c == '}') { depth--; if (opened && depth == 0) return i; }
        }
        return -1;
    }

    private static string Escape(string value) =>
        (value ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");

    private static string Unescape(string value) =>
        (value ?? "").Replace("\\\"", "\"").Replace("\\\\", "\\");


    public bool SteamIsRunning() => Process.GetProcessesByName("steam").Length > 0;

    private void StartSteam()
    {
        var steamRoot = _resolver.GetSteamInstallPath();
        if (steamRoot is null) return;
        var exe = Path.Combine(steamRoot, "steam.exe");
        if (!File.Exists(exe)) return;
        Process.Start(new ProcessStartInfo(exe) { UseShellExecute = false });
    }

    private async Task<bool> CloseSteamAsync(int checkIntervalMs = 1000)
    {
        long deadline = Environment.TickCount64 + CloseTimeoutMs;

        foreach (var p in DayZProcess.GetRunning())
            TryKill(p);
        while (DayZProcess.AnyRunning() && Environment.TickCount64 < deadline)
            await Task.Delay(checkIntervalMs);

        if (SteamIsRunning())
        {
            try
            {
                Process.Start(new ProcessStartInfo("steam://exit") { UseShellExecute = true });
            }
            catch (Exception ex) { Log.Error(ex, "CloseSteam.steamExit"); }

            foreach (var p in Process.GetProcessesByName("steamwebhelper"))
            {
                var hwnd = p.MainWindowHandle;
                if (hwnd != IntPtr.Zero)
                    PostMessage(hwnd, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
            }

            await WaitForExitAsync("steam", checkIntervalMs, deadline);
        }

        return !SteamIsRunning();
    }

    private static async Task WaitForExitAsync(string processName, int checkIntervalMs, long deadline)
    {
        while (Process.GetProcessesByName(processName).Length > 0 &&
               Environment.TickCount64 < deadline)
        {
            await Task.Delay(checkIntervalMs);
        }
    }

    private static void TryKill(Process p)
    {
        try { p.Kill(); }
        catch (Exception ex) { Log.Error(ex, "CloseSteam.killGame"); }
    }
}
