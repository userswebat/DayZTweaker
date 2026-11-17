using Microsoft.Win32;

namespace DayZTweaker.Services;

public sealed record StartupEntry(
    string Id, string Name, string Command, string Source, string Scope, bool Enabled);

/// <summary>
/// Manages Windows startup entries from the registry Run keys (HKCU/HKLM, 64- and 32-bit)
/// and the per-user / all-users Startup folders. Enable/disable is done the same way Task
/// Manager does it — via the Explorer\StartupApproved blobs — so the two stay in sync and
/// disabling never loses the original command.
/// </summary>
public sealed class StartupManagerService
{
    private const string RunPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ApprovedRun = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    private const string ApprovedRun32 = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32";
    private const string ApprovedFolder = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder";

    private sealed record RegLoc(RegistryHive Hive, RegistryView RunView, string ApprovedPath, string Scope);
    private sealed record FolderLoc(string Path, RegistryHive ApprovedHive, string ApprovedPath, string Scope);

    // Approved keys are never WOW-redirected, so they are always read/written in the 64-bit view.
    private static readonly RegLoc[] RegLocs =
    {
        new(RegistryHive.CurrentUser,  RegistryView.Registry64, ApprovedRun,   "Пользователь"),
        new(RegistryHive.LocalMachine, RegistryView.Registry64, ApprovedRun,   "Система"),
        new(RegistryHive.LocalMachine, RegistryView.Registry32, ApprovedRun32, "Система (32-бит)"),
    };

    private static FolderLoc[] FolderLocs() => new[]
    {
        new FolderLoc(Environment.GetFolderPath(Environment.SpecialFolder.Startup),
            RegistryHive.CurrentUser, ApprovedFolder, "Пользователь"),
        new FolderLoc(Environment.GetFolderPath(Environment.SpecialFolder.CommonStartup),
            RegistryHive.LocalMachine, ApprovedFolder, "Система"),
    };

    public IReadOnlyList<StartupEntry> List()
    {
        var list = new List<StartupEntry>();

        for (int i = 0; i < RegLocs.Length; i++)
        {
            var loc = RegLocs[i];
            try
            {
                using var baseKey = RegistryKey.OpenBaseKey(loc.Hive, loc.RunView);
                using var run = baseKey.OpenSubKey(RunPath, false);
                if (run is null) continue;
                foreach (var name in run.GetValueNames())
                {
                    if (string.IsNullOrEmpty(name)) continue;
                    var cmd = run.GetValue(name)?.ToString() ?? "";
                    var enabled = ReadApprovedEnabled(loc.Hive, loc.ApprovedPath, name);
                    list.Add(new StartupEntry($"reg|{i}|{name}", name, cmd, "Реестр", loc.Scope, enabled));
                }
            }
            catch { }
        }

        var folders = FolderLocs();
        for (int i = 0; i < folders.Length; i++)
        {
            var fl = folders[i];
            try
            {
                if (string.IsNullOrEmpty(fl.Path) || !Directory.Exists(fl.Path)) continue;
                foreach (var file in Directory.EnumerateFiles(fl.Path))
                {
                    var fn = Path.GetFileName(file);
                    if (fn.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;
                    var enabled = ReadApprovedEnabled(fl.ApprovedHive, fl.ApprovedPath, fn);
                    list.Add(new StartupEntry($"folder|{i}|{fn}", Path.GetFileNameWithoutExtension(fn),
                        file, "Папка автозагрузки", fl.Scope, enabled));
                }
            }
            catch { }
        }

        return list;
    }

    public void SetEnabled(string id, bool enabled)
    {
        var (kind, idx, name) = ParseTrusted(id);
        if (kind == "reg")
        {
            var loc = RegLocs[idx];
            WriteApproved(loc.Hive, loc.ApprovedPath, name, enabled);
        }
        else
        {
            var fl = FolderLocs()[idx];
            WriteApproved(fl.ApprovedHive, fl.ApprovedPath, name, enabled);
        }
    }

    public void Delete(string id)
    {
        var (kind, idx, name) = ParseTrusted(id);
        if (kind == "reg")
        {
            var loc = RegLocs[idx];
            using (var baseKey = RegistryKey.OpenBaseKey(loc.Hive, loc.RunView))
            using (var run = baseKey.OpenSubKey(RunPath, true))
                run?.DeleteValue(name, false);
            DeleteApproved(loc.Hive, loc.ApprovedPath, name);
        }
        else
        {
            var fl = FolderLocs()[idx];
            // name is already validated to be a bare file name within fl.Path (see ParseTrusted),
            // but re-check containment before deleting to be safe against traversal.
            var path = Path.Combine(fl.Path, name);
            var full = Path.GetFullPath(path);
            var rootFull = Path.GetFullPath(fl.Path).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
            if (!full.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase))
                throw new ArgumentException("Недопустимый путь записи автозагрузки.");
            try { if (File.Exists(full)) File.Delete(full); } catch { }
            DeleteApproved(fl.ApprovedHive, fl.ApprovedPath, name);
        }
    }

    // Parses the id AND verifies it corresponds to a real entry from List(), so a crafted id
    // (path traversal in the file name, out-of-range index, etc.) coming from the JS bridge
    // is rejected instead of being acted on.
    private (string Kind, int Index, string Name) ParseTrusted(string id)
    {
        if (!List().Any(e => e.Id == id))
            throw new ArgumentException("Запись автозагрузки не найдена.");

        var (kind, idx, name) = Parse(id);
        var count = kind == "reg" ? RegLocs.Length : FolderLocs().Length;
        if (idx < 0 || idx >= count)
            throw new ArgumentException("Некорректный индекс записи автозагрузки.");
        if (kind == "folder" && (string.IsNullOrEmpty(name) || name != Path.GetFileName(name)))
            throw new ArgumentException("Некорректное имя файла автозагрузки.");
        return (kind, idx, name);
    }

    private static (string Kind, int Index, string Name) Parse(string id)
    {
        var parts = id.Split('|', 3);
        if (parts.Length != 3 || !int.TryParse(parts[1], out var idx)
            || (parts[0] != "reg" && parts[0] != "folder"))
            throw new ArgumentException("Некорректный идентификатор записи автозагрузки.");
        return (parts[0], idx, parts[2]);
    }

    // StartupApproved blob: 12 bytes, byte[0] low bit clear = enabled, set = disabled.
    private static bool ReadApprovedEnabled(RegistryHive hive, string approvedPath, string name)
    {
        try
        {
            using var baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
            using var k = baseKey.OpenSubKey(approvedPath, false);
            return k?.GetValue(name) is not byte[] v || v.Length == 0 || (v[0] & 1) == 0;
        }
        catch { return true; }
    }

    private static void WriteApproved(RegistryHive hive, string approvedPath, string name, bool enabled)
    {
        var blob = new byte[12];
        blob[0] = (byte)(enabled ? 2 : 3);
        using var baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
        using var k = baseKey.CreateSubKey(approvedPath, true);
        k.SetValue(name, blob, RegistryValueKind.Binary);
    }

    private static void DeleteApproved(RegistryHive hive, string approvedPath, string name)
    {
        try
        {
            using var baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
            using var k = baseKey.OpenSubKey(approvedPath, true);
            k?.DeleteValue(name, false);
        }
        catch { }
    }
}
