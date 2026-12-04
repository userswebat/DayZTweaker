using System.Text.RegularExpressions;

namespace DayZTweaker.Steam;

public sealed class SteamUserLocator
{
    private readonly SteamPathResolver _resolver;

    public SteamUserLocator(SteamPathResolver resolver) => _resolver = resolver;

    public IReadOnlyList<SteamUser> GetUsers()
    {
        var steam = _resolver.GetSteamInstallPath();
        if (steam is null) return Array.Empty<SteamUser>();

        var vdf = Path.Combine(steam, "config", "loginusers.vdf");
        if (!File.Exists(vdf)) return Array.Empty<SteamUser>();

        var text = File.ReadAllText(vdf);
        var users = new List<SteamUser>();

        foreach (Match block in Regex.Matches(text,
            "\"(7656\\d{13})\"\\s*\\{(.*?)\\}", RegexOptions.Singleline))
        {
            var id = block.Groups[1].Value;
            var body = block.Groups[2].Value;

            string Field(string name)
            {
                var m = Regex.Match(body, $"\"{name}\"\\s*\"([^\"]*)\"", RegexOptions.IgnoreCase);
                return m.Success ? m.Groups[1].Value : "";
            }

            _ = long.TryParse(Field("Timestamp"), out var ts);
            users.Add(new SteamUser(
                SteamId64: id,
                PersonaName: Field("PersonaName"),
                AccountName: Field("AccountName"),
                MostRecent: Field("MostRecent") == "1",
                Timestamp: ts,
                AvatarPath: FindAvatar(steam, id)));
        }

        return users;
    }

    public SteamUser? GetCurrentUser()
    {
        var users = GetUsers();
        return users.FirstOrDefault(u => u.MostRecent)
            ?? users.OrderByDescending(u => u.Timestamp).FirstOrDefault();
    }

    private static string? FindAvatar(string steamRoot, string id64)
    {
        foreach (var candidate in new[]
        {
            Path.Combine(steamRoot, "config", "avatarcache", id64 + ".png"),
            Path.Combine(steamRoot, "config", "avatarcache", id64 + ".jpg"),
        })
            if (File.Exists(candidate)) return candidate;
        return null;
    }
}
