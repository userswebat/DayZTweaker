using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DayZTweaker.Core;

namespace DayZTweaker.Services;

public sealed class AppSettingsService
{
    private const string DpapiPrefix = "dpapi:";

    private readonly string _path;
    private Dictionary<string, string> _data;

    // These are stored DPAPI-encrypted (CurrentUser) on disk, not in plain text.
    private static readonly HashSet<string> SecretKeys = new();

    public AppSettingsService(string? pathOverride = null)
    {
        _path = pathOverride ?? AppPaths.Sub("app.json");
        _data = Load();
    }

    private Dictionary<string, string> Load()
    {
        try
        {
            if (File.Exists(_path))
                return JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(_path))
                       ?? new();
        }
        catch { }
        return new();
    }

    public string? Get(string key)
    {
        if (!_data.TryGetValue(key, out var v)) return null;
        return SecretKeys.Contains(key) ? Unprotect(v) : v;
    }

    public void Set(string key, string? value)
    {
        if (string.IsNullOrEmpty(value)) _data.Remove(key);
        else _data[key] = SecretKeys.Contains(key) ? Protect(value) : value;
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_path)!);
            File.WriteAllText(_path, JsonSerializer.Serialize(_data));
        }
        catch { }
    }

    private static string Protect(string plain)
    {
        try
        {
            var enc = ProtectedData.Protect(Encoding.UTF8.GetBytes(plain), null, DataProtectionScope.CurrentUser);
            return DpapiPrefix + Convert.ToBase64String(enc);
        }
        catch { return plain; } // fall back to plain text if DPAPI is unavailable
    }

    private static string? Unprotect(string stored)
    {
        if (!stored.StartsWith(DpapiPrefix, StringComparison.Ordinal))
            return stored; // legacy plain-text value; will be re-encrypted on next Set
        try
        {
            var dec = ProtectedData.Unprotect(
                Convert.FromBase64String(stored[DpapiPrefix.Length..]), null, DataProtectionScope.CurrentUser);
            return Encoding.UTF8.GetString(dec);
        }
        catch { return null; }
    }

    public const string LastRestorePointUtc = "lastRestorePointUtc";
}
