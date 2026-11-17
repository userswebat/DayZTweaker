namespace DayZTweaker.Core.Models;

public sealed record InstalledGame(
    int AppId,
    string Name,
    string InstallDir,
    string? Executable);

public sealed record DayZPaths(
    string? InstallDir,
    string? Executable,
    string ProfileFolder,
    string? ProfileFile,
    string? VarsFile,
    string? LocalConfigVdf);
