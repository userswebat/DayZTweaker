using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization;

public sealed record PowerScheme(string Guid, string Name, bool Active);
public sealed record PowerSettings(bool Hibernation, bool PowerThrottlingDisabled);

/// <summary>
/// Thin wrapper over <c>powercfg</c> and the Power registry keys: list / activate /
/// delete power schemes and toggle hibernation and Power Throttling.
/// </summary>
public static partial class PowerManager
{
    private const string PowerKey = @"SYSTEM\CurrentControlSet\Control\Power";
    private const string ThrottleKey = @"SYSTEM\CurrentControlSet\Control\Power\PowerThrottling";

    // Matches the GUID + "(Name)" + optional "*" regardless of the localized label before it
    // ("Power Scheme GUID:" in EN, "GUID схемы питания:" in RU).
    [GeneratedRegex(@"([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\s*\((.*?)\)\s*(\*)?\s*$")]
    private static partial Regex SchemeRegex();

    // powercfg prints in the console OEM codepage; force UTF-8 via chcp so Cyrillic names
    // come through correctly, and read the stream as UTF-8. Uses the shared ProcessRunner,
    // which drains the pipes asynchronously and honours the timeout even on a hang.
    private static (int Code, string Out) RunPowercfg(string args)
    {
        var (code, o, e) = ProcessRunner.Run("cmd.exe", $"/c chcp 65001>nul & powercfg {args}", 15000, Encoding.UTF8);
        return (code, string.IsNullOrWhiteSpace(o) ? e : o);
    }

    /// <summary>Parses the text of <c>powercfg /list</c>. Exposed for testing.</summary>
    public static IReadOnlyList<PowerScheme> ParseSchemes(string output)
    {
        var list = new List<PowerScheme>();
        foreach (var raw in output.Replace("\r", "").Split('\n'))
        {
            var m = SchemeRegex().Match(raw.Trim());
            if (m.Success)
                list.Add(new PowerScheme(m.Groups[1].Value.ToLowerInvariant(),
                    m.Groups[2].Value.Trim(), m.Groups[3].Success));
        }
        return list;
    }

    public static IReadOnlyList<PowerScheme> ListSchemes()
    {
        var (code, outp) = RunPowercfg("/list");
        return code == 0 ? ParseSchemes(outp) : Array.Empty<PowerScheme>();
    }

    public static bool SetActive(string guid)
    {
        if (!IsGuid(guid)) return false;
        var (code, _) = RunPowercfg($"/setactive {guid}");
        return code == 0;
    }

    public static (bool Ok, string Message) Delete(string guid)
    {
        if (!IsGuid(guid)) return (false, "Некорректный GUID схемы.");
        var (code, outp) = RunPowercfg($"/delete {guid}");
        if (code == 0) return (true, "Схема удалена.");
        return (false, string.IsNullOrWhiteSpace(outp)
            ? "Не удалось удалить схему (возможно, она активна)."
            : outp.Trim());
    }

    public static PowerSettings ReadSettings() =>
        new(HibernationEnabled(), PowerThrottlingDisabled());

    public static bool HibernationEnabled()
    {
        try
        {
            using var k = Registry.LocalMachine.OpenSubKey(PowerKey);
            var v = k?.GetValue("HibernateEnabled");
            return v is not null && Convert.ToInt32(v) != 0;
        }
        catch { return false; }
    }

    public static void SetHibernation(bool on) =>
        SetHibernation(on, (file, args) => ProcessRunner.Run(file, args, 15000));

    internal static void SetHibernation(bool on, WindowsCommand run)
    {
        var args = on ? "/hibernate on" : "/hibernate off";
        var result = run("powercfg", args);
        if (result.Code != 0)
            throw new InvalidOperationException(ProcessRunner.Failure("powercfg " + args, result));
    }

    public static bool PowerThrottlingDisabled()
    {
        try
        {
            using var k = Registry.LocalMachine.OpenSubKey(ThrottleKey);
            var v = k?.GetValue("PowerThrottlingOff");
            return v is not null && Convert.ToInt32(v) == 1;
        }
        catch { return false; }
    }

    public static void SetPowerThrottlingDisabled(bool disabled) =>
        RegistryHelper.Write(Registry.LocalMachine, ThrottleKey, "PowerThrottlingOff",
            disabled ? 1 : 0, RegistryValueKind.DWord);

    private static bool IsGuid(string s) => Guid.TryParse(s, out _);
}
