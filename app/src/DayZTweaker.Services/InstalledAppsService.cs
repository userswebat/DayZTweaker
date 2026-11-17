using Microsoft.Win32;

namespace DayZTweaker.Services;

public sealed record InstalledApp(string Name, string? Version, string? Publisher, long? EstimatedBytes);
public sealed record InstalledAppsReport(IReadOnlyList<InstalledApp> Items, int UnreadableSources);
public sealed class InstalledAppsService
{
    // Read uninstall metadata only. Win32_Product is deliberately not queried.
    public InstalledAppsReport Read()
    {
        var apps = new List<InstalledApp>(); int errors = 0;
        foreach (var hive in new[] { RegistryHive.LocalMachine, RegistryHive.CurrentUser })
        foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
        {
            try
            {
                using var root = RegistryKey.OpenBaseKey(hive, view);
                using var uninstall = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall");
                if (uninstall is null) continue;
                foreach (var id in uninstall.GetSubKeyNames())
                {
                    try
                    {
                        using var key = uninstall.OpenSubKey(id);
                        if (key?.GetValue("DisplayName") is not string name || string.IsNullOrWhiteSpace(name)) continue;
                        if (key.GetValue("SystemComponent") is int hidden && hidden == 1) continue;
                        long? size = key.GetValue("EstimatedSize") is int kb && kb > 0 ? (long)kb * 1024 : null;
                        apps.Add(new(name, key.GetValue("DisplayVersion")?.ToString(), key.GetValue("Publisher")?.ToString(), size));
                    }
                    catch { errors++; }
                }
            }
            catch { errors++; }
        }
        return new(apps.DistinctBy(x => (x.Name, x.Version, x.Publisher)).OrderBy(x => x.Name, StringComparer.CurrentCultureIgnoreCase).ToArray(), errors);
    }
}
