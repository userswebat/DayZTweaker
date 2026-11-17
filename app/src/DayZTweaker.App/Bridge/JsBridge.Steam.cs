using System.IO;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{

    public async Task<string> getSteamProfile()
    {
        try
        {
            var user = _steamUsers.GetCurrentUser();
            if (user is null) return Err("Аккаунт Steam не найден (loginusers.vdf)");

            string? avatar = user.HasAvatar ? ToDataUri(user.AvatarPath!) : null;
            var persona = user.PersonaName;
            string? memberSince = null;
            double? hours2weeks = null;
            object? bans = null;
            bool? profilePublic = null;

            var comm = await _steamCommunity.GetAsync(user.SteamId64);
            if (comm is not null)
            {
                profilePublic = comm.Public;
                if (!string.IsNullOrEmpty(comm.Persona)) persona = comm.Persona;
                avatar ??= comm.AvatarFull;
                memberSince = comm.MemberSince;
                hours2weeks = comm.Hours2Weeks;

                var types = new List<string>();
                if (comm.VacBanned) types.Add("VAC");
                if (!string.IsNullOrEmpty(comm.TradeBanState) && comm.TradeBanState != "None") types.Add("торговля");
                bans = new { banned = types.Count > 0, types };
            }

            double? hours = _localPlaytime.GetHours(user.SteamId64);

            return Ok(new
            {
                steamId64 = user.SteamId64,
                personaName = persona,
                accountName = user.AccountName,
                avatar,
                hoursDayZ = hours,
                hours2weeks,
                memberSince,
                bans,
                profilePublic
            });
        }
        catch (Exception ex) { return Err(ex.Message); }
    }

    private static string ToDataUri(string path)
    {
        var bytes = File.ReadAllBytes(path);
        var mime = path.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase) ? "image/jpeg" : "image/png";
        return $"data:{mime};base64,{Convert.ToBase64String(bytes)}";
    }
}
