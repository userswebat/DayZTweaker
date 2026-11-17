using System.Text.Json;
using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization;

public static class RegistryHelper
{
    public static RegistryValueSnapshot Capture(RegistryKey hive, string subKey, string name)
    {
        using var key = hive.OpenSubKey(subKey);
        var value = key?.GetValue(name);
        var existed = value is not null;
        // GetValueKind throws "The specified registry key does not exist." when the value
        // is absent, so only query it for a value that actually exists.
        var kind = existed ? key!.GetValueKind(name).ToString() : nameof(RegistryValueKind.None);
        return new RegistryValueSnapshot(hive.Name, subKey, name, value, kind, existed);
    }

    public static void Write(RegistryKey hive, string subKey, string name, object value, RegistryValueKind kind)
    {
        using var key = hive.CreateSubKey(subKey, writable: true);
        key.SetValue(name, value, kind);
    }

    public static void RestoreFrom(RegistryValueSnapshot snap)
    {
        var hive = snap.Hive.StartsWith("HKEY_CURRENT_USER", StringComparison.OrdinalIgnoreCase)
            ? Registry.CurrentUser
            : Registry.LocalMachine;

        using var key = hive.CreateSubKey(snap.SubKey, writable: true);
        if (snap.Existed && snap.Value is not null &&
            Enum.TryParse<RegistryValueKind>(snap.ValueKind, out var kind))
        {
            key.SetValue(snap.Name, Coerce(snap.Value, kind), kind);
        }
        else if (!snap.Existed)
        {
            key.DeleteValue(snap.Name, throwOnMissingValue: false);
        }
    }

    private static object Coerce(object value, RegistryValueKind kind)
    {
        if (value is not JsonElement je) return value;

        return kind switch
        {
            RegistryValueKind.DWord => je.ValueKind == JsonValueKind.Number ? je.GetInt32() : Convert.ToInt32(je.GetString()),
            RegistryValueKind.QWord => je.ValueKind == JsonValueKind.Number ? je.GetInt64() : Convert.ToInt64(je.GetString()),
            RegistryValueKind.MultiString => je.ValueKind == JsonValueKind.Array
                ? je.EnumerateArray().Select(e => e.GetString() ?? string.Empty).ToArray()
                : new[] { je.GetString() ?? string.Empty },
            RegistryValueKind.Binary => je.ValueKind == JsonValueKind.String
                ? je.GetBytesFromBase64()
                : je.ValueKind == JsonValueKind.Array
                    ? je.EnumerateArray().Select(e => checked((byte)e.GetInt32())).ToArray()
                    : throw new InvalidDataException("Неверный двоичный снимок реестра."),
            _ => je.GetString() ?? string.Empty
        };
    }
}
