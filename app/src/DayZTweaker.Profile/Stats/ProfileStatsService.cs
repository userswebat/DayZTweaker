using DayZTweaker.Profile.Graphics;

namespace DayZTweaker.Profile.Stats;

public sealed record ProfileStats(
    string? Nick,
    string? LastServerName,
    string? LastServerIp,
    string? LastMission,
    double? HoursPlayed);

public sealed class ProfileStatsService
{
    public ProfileStats Read(string settingsProfilePath)
    {
        var cfg = File.Exists(settingsProfilePath)
            ? KeyValueConfig.Load(settingsProfilePath)
            : KeyValueConfig.Parse("");

        var nick = Path.GetFileName(settingsProfilePath);
        var cut = nick.IndexOf("_settings", StringComparison.OrdinalIgnoreCase);
        if (cut > 0) nick = nick[..cut];
        else nick = Path.GetFileNameWithoutExtension(nick);

        var raw = cfg.GetString("lastMPServer");
        string? ip = raw;
        if (!string.IsNullOrEmpty(raw))
        {
            var colon = raw.IndexOf(':');
            ip = colon > 0 ? raw[..colon] : raw;
        }

        return new ProfileStats(
            Nick: nick,
            LastServerName: cfg.GetString("lastMPServerName"),
            LastServerIp: ip,
            LastMission: cfg.GetString("lastMPMission"),
            HoursPlayed: null);
    }
}
