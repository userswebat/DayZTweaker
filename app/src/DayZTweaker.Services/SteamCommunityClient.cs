using System.Net.Http;
using System.Xml.Linq;

namespace DayZTweaker.Services;

public sealed record SteamCommunityProfile(
    string? Persona,
    string? AvatarFull,
    bool Public,
    bool VacBanned,
    string? TradeBanState,
    string? MemberSince,
    double? Hours2Weeks);

public sealed class SteamCommunityClient
{
    private readonly HttpClient _http;

    public SteamCommunityClient(HttpClient? http = null)
    {
        _http = http ?? new HttpClient { Timeout = TimeSpan.FromSeconds(12) };
        if (!_http.DefaultRequestHeaders.UserAgent.Any())
            _http.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 DayZTweaker");
    }

    public async Task<SteamCommunityProfile?> GetAsync(string steamId64, CancellationToken ct = default)
    {
        var url = $"https://steamcommunity.com/profiles/{steamId64}?xml=1";
        using var res = await _http.GetAsync(url, ct);
        if (!res.IsSuccessStatusCode) return null;

        var text = await res.Content.ReadAsStringAsync(ct);
        if (string.IsNullOrWhiteSpace(text) || !text.Contains("<profile"))
            return null;

        XDocument doc;
        try { doc = XDocument.Parse(text); } catch { return null; }
        var root = doc.Root;
        if (root is null) return null;

        string? S(string n) => root.Element(n)?.Value?.Trim() is { Length: > 0 } v ? v : null;
        bool B(string n) => (root.Element(n)?.Value?.Trim()) == "1";

        double? hours2w = null;
        if (double.TryParse(S("hoursPlayed2Wk"),
                System.Globalization.NumberStyles.Any,
                System.Globalization.CultureInfo.InvariantCulture, out var h)) hours2w = Math.Round(h, 1);

        return new SteamCommunityProfile(
            Persona: S("steamID"),
            AvatarFull: S("avatarFull"),
            Public: (S("privacyState") ?? "") == "public",
            VacBanned: B("vacBanned"),
            TradeBanState: S("tradeBanState"),
            MemberSince: S("memberSince"),
            Hours2Weeks: hours2w);
    }
}
