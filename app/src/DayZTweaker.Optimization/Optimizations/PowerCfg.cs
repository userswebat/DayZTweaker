using System.Globalization;
using System.Text.RegularExpressions;

namespace DayZTweaker.Optimization.Optimizations;

public sealed record PowerSettingSnapshot(string SchemeGuid, uint Ac, uint Dc);

internal static class PowerCfg
{
    public const string SubProcessor = "54533251-82be-4824-96c1-47b60b740d00";
    public static string? ActiveScheme(WindowsCommand run)
    {
        var (code, text, _) = run("powercfg", "/getactivescheme");
        var match = Regex.Match(text, @"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}");
        return code == 0 && match.Success ? match.Value.ToLowerInvariant() : null;
    }
    public static PowerSettingSnapshot? Read(WindowsCommand run, string subgroup, string setting, string? scheme = null)
    {
        scheme ??= ActiveScheme(run);
        if (!Guid.TryParse(scheme, out _)) return null;
        var (code, text, _) = run("powercfg", $"/query {scheme} {subgroup} {setting}");
        var hex = Regex.Matches(text, @"0x([0-9a-fA-F]{1,8})");
        if (code != 0 || hex.Count < 2) return null;
        return new(scheme!, uint.Parse(hex[^2].Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture),
            uint.Parse(hex[^1].Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture));
    }
    public static bool Write(WindowsCommand run, string subgroup, string setting, PowerSettingSnapshot value)
    {
        if (!Guid.TryParse(value.SchemeGuid, out _)) return false;
        var (ac, _, _) = run("powercfg", $"/setacvalueindex {value.SchemeGuid} {subgroup} {setting} {value.Ac}");
        var (dc, _, _) = run("powercfg", $"/setdcvalueindex {value.SchemeGuid} {subgroup} {setting} {value.Dc}");
        // Do not activate a different scheme merely to restore its stored settings.
        var active = ActiveScheme(run);
        var activated = 0;
        if (string.Equals(active, value.SchemeGuid, StringComparison.OrdinalIgnoreCase))
            (activated, _, _) = run("powercfg", $"/setactive {value.SchemeGuid}");
        return ac == 0 && dc == 0 && activated == 0 && Read(run, subgroup, setting, value.SchemeGuid) == value;
    }
}
