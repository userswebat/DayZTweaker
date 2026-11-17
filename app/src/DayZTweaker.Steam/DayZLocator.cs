using System.Text.RegularExpressions;
using DayZTweaker.Core.Models;

namespace DayZTweaker.Steam;

public sealed class DayZLocator
{
    private readonly SteamPathResolver _resolver;

    public DayZLocator(SteamPathResolver resolver) => _resolver = resolver;

    public InstalledGame? Locate(int appId = SteamConstants.DayZAppId)
    {
        var root = _resolver.GetSteamInstallPath();
        if (root is null) return null;

        foreach (var lib in _resolver.GetLibraryFolders(root))
        {
            var steamApps = Path.Combine(lib, SteamConstants.Paths.SteamAppsFolder);
            var manifest = Path.Combine(
                steamApps,
                string.Format(SteamConstants.Paths.AppManifestTemplate, appId));

            if (!File.Exists(manifest)) continue;

            var text = File.ReadAllText(manifest);
            var m = Regex.Match(text, SteamConstants.Patterns.InstallDirPattern);
            if (!m.Success) continue;

            var installDir = Path.Combine(
                steamApps, SteamConstants.Paths.CommonFolder, m.Groups[1].Value);
            if (!Directory.Exists(installDir)) continue;

            var exe = FindExecutable(installDir);
            return new InstalledGame(appId, "DayZ", installDir, exe);
        }

        return null;
    }

    private static string? FindExecutable(string installDir)
    {
        foreach (var name in new[] { "DayZ_x64.exe", "DayZ.exe" })
        {
            var p = Path.Combine(installDir, name);
            if (File.Exists(p)) return p;
        }
        return null;
    }
}
