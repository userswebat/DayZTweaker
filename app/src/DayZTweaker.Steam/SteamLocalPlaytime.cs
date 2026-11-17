using System.Globalization;
using System.Text.RegularExpressions;

namespace DayZTweaker.Steam;

public sealed class SteamLocalPlaytime
{
    private readonly SteamPathResolver _resolver;

    public SteamLocalPlaytime(SteamPathResolver resolver) => _resolver = resolver;

    public double? GetHours(string? steamId64 = null, int appId = SteamConstants.DayZAppId)
    {
        var steam = _resolver.GetSteamInstallPath();
        if (steam is null) return null;

        // Для залогиненного пользователя доверяем только его конфигу и не
        // подхватываем другой аккаунт, даже если у текущего наиграно 0 часов.
        if (!string.IsNullOrEmpty(steamId64) && long.TryParse(steamId64, out var id64))
        {
            var accountId = (id64 - SteamUser.SteamIdBase).ToString(CultureInfo.InvariantCulture);
            var cfg = Path.Combine(steam, SteamConstants.Paths.UserDataFolder,
                accountId, SteamConstants.Paths.LocalConfigRelative);
            if (File.Exists(cfg)) return ReadHours(cfg, appId);
        }

        foreach (var cfg in _resolver.EnumerateLocalConfigs(steam))
        {
            var h = ReadHours(cfg, appId);
            if (h is > 0) return h;
        }
        return null;
    }

    // null — блок приложения или ключ Playtime не найден; иначе часы (0, если наиграно нет).
    private static double? ReadHours(string cfg, int appId)
    {
        try
        {
            var body = ExtractBlock(File.ReadAllText(cfg), $"\"{appId}\"");
            if (body is null) return null;

            var m = Regex.Match(body, "\"Playtime\"\\s*\"(\\d+)\"", RegexOptions.IgnoreCase);
            if (m.Success && int.TryParse(m.Groups[1].Value, out var minutes))
                return Math.Round(minutes / 60.0, 1);
        }
        catch { }
        return null;
    }

    // Содержимое { ... } блока после ключа, с учётом вложенных скобок (VDF).
    private static string? ExtractBlock(string text, string key)
    {
        int k = text.IndexOf(key, StringComparison.Ordinal);
        while (k >= 0)
        {
            int open = text.IndexOf('{', k + key.Length);
            // Между ключом и '{' допустимы только пробелы — иначе это ключ со значением.
            if (open >= 0 && text[(k + key.Length)..open].Trim().Length == 0)
            {
                int depth = 0;
                for (int i = open; i < text.Length; i++)
                {
                    if (text[i] == '{') depth++;
                    else if (text[i] == '}' && --depth == 0) return text[(open + 1)..i];
                }
                return null;
            }
            k = text.IndexOf(key, k + key.Length, StringComparison.Ordinal);
        }
        return null;
    }
}
