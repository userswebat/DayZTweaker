using Microsoft.Win32;

namespace DayZTweaker.Steam;

public sealed class SteamPathResolver
{
    public string? GetSteamInstallPath()
    {
        foreach (var key in new[]
        {
            @"SOFTWARE\Wow6432Node\Valve\Steam",
            @"SOFTWARE\Valve\Steam"
        })
        {
            using var hklm = Registry.LocalMachine.OpenSubKey(key);
            if (hklm?.GetValue(SteamConstants.Registry.InstallPathValue) is string p
                && Directory.Exists(p))
                return p;
        }

        using var hkcu = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Valve\Steam");
        if (hkcu?.GetValue("SteamPath") is string cu && Directory.Exists(cu))
            return cu.Replace('/', '\\');

        return null;
    }

    public IReadOnlyList<string> GetLibraryFolders(string steamRoot)
    {
        var result = new List<string> { steamRoot };

        foreach (var rel in SteamConstants.Paths.LibraryFoldersLocations)
        {
            var vdf = Path.Combine(steamRoot, rel);
            if (!File.Exists(vdf)) continue;

            var text = File.ReadAllText(vdf);
            foreach (System.Text.RegularExpressions.Match m in
                     System.Text.RegularExpressions.Regex.Matches(
                         text, SteamConstants.Patterns.PathPattern))
            {
                var p = m.Groups[1].Value.Replace(@"\\", @"\");
                if (Directory.Exists(p) && !result.Contains(p, StringComparer.OrdinalIgnoreCase))
                    result.Add(p);
            }
            break;
        }

        return result;
    }

    public IEnumerable<string> EnumerateLocalConfigs(string steamRoot)
    {
        var userData = Path.Combine(steamRoot, SteamConstants.Paths.UserDataFolder);
        if (!Directory.Exists(userData)) yield break;

        foreach (var userDir in Directory.EnumerateDirectories(userData))
        {
            var cfg = Path.Combine(userDir, SteamConstants.Paths.LocalConfigRelative);
            if (File.Exists(cfg)) yield return cfg;
        }
    }
}
