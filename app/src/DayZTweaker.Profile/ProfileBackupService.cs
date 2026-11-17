using DayZTweaker.Core;

namespace DayZTweaker.Profile;

public sealed class ProfileBackupService
{
    private readonly string _root;

    public ProfileBackupService(string? rootOverride = null)
    {
        _root = rootOverride ?? AppPaths.Sub("ProfileBackups");
        Directory.CreateDirectory(_root);
    }

    public string Root => _root;

    public string CreateBackup(IEnumerable<string> files)
    {
        var stamp = DateTime.UtcNow.ToString("yyyyMMddHHmmss");
        var dir = Path.Combine(_root, stamp);
        Directory.CreateDirectory(dir);

        foreach (var f in files)
        {
            if (!File.Exists(f)) continue;
            File.Copy(f, Path.Combine(dir, Path.GetFileName(f)), overwrite: true);
        }
        return dir;
    }

    public IReadOnlyList<string> ListBackups() =>
        Directory.Exists(_root)
            ? Directory.GetDirectories(_root).OrderDescending().ToList()
            : Array.Empty<string>();

    public void Restore(string backupDir, string targetFolder)
    {
        foreach (var f in Directory.EnumerateFiles(backupDir))
            File.Copy(f, Path.Combine(targetFolder, Path.GetFileName(f)), overwrite: true);
    }
}
