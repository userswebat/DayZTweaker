namespace DayZTweaker.Profile;

public sealed class DayZProfileLocator
{
    public const string FolderName = "DayZ";

    public IReadOnlyList<string> GetCandidateFolders(string? launcherProfilesArg = null)
    {
        var candidates = new List<string>();

        if (!string.IsNullOrWhiteSpace(launcherProfilesArg))
            candidates.Add(launcherProfilesArg!);

        var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        if (!string.IsNullOrEmpty(docs))
            candidates.Add(Path.Combine(docs, FolderName));

        var oneDrive = Environment.GetEnvironmentVariable("OneDrive");
        if (!string.IsNullOrEmpty(oneDrive))
            candidates.Add(Path.Combine(oneDrive, "Documents", FolderName));

        var userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        if (!string.IsNullOrEmpty(userProfile))
            candidates.Add(Path.Combine(userProfile, "Documents", FolderName));

        return candidates
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public string? ResolveActiveFolder(string? launcherProfilesArg = null)
    {
        foreach (var folder in GetCandidateFolders(launcherProfilesArg))
        {
            if (Directory.Exists(folder) &&
                (Directory.EnumerateFiles(folder, "*.DayZProfile").Any() ||
                 File.Exists(Path.Combine(folder, "dayz.cfg"))))
                return folder;
        }
        return null;
    }

    public IEnumerable<(string ProfileFile, string? VarsFile)> EnumerateProfiles(string folder)
    {
        if (!Directory.Exists(folder)) yield break;

        foreach (var profile in Directory.EnumerateFiles(folder, "*.DayZProfile"))
        {
            if (profile.EndsWith(".vars.DayZProfile", StringComparison.OrdinalIgnoreCase))
                continue;

            var name = Path.GetFileNameWithoutExtension(profile);
            var vars = Path.Combine(folder, name + ".vars.DayZProfile");
            yield return (profile, File.Exists(vars) ? vars : null);
        }
    }
}
