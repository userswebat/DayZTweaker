namespace DayZTweaker.Steam;

public sealed record SteamUser(
    string SteamId64,
    string PersonaName,
    string AccountName,
    bool MostRecent,
    long Timestamp,
    string? AvatarPath)
{
    public const long SteamIdBase = 76561197960265728L;

    public string DisplayName => string.IsNullOrWhiteSpace(PersonaName) ? $"User {SteamId64}" : PersonaName;
    public bool HasAvatar => !string.IsNullOrEmpty(AvatarPath) && File.Exists(AvatarPath);
}
