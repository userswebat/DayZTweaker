// The installer project is outside the solution and absent on a clean checkout
// (e.g. CI). These tests compile only when it is present on disk; the test
// project defines HAS_INSTALLER in that case.
#if HAS_INSTALLER
using DTweaker.Setup.Core;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class InstallerSafetyTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dz-installer-tests-" + Guid.NewGuid());
    public InstallerSafetyTests() => Directory.CreateDirectory(_root);

    [Fact]
    public void Rejects_drive_root_and_relative_path()
    {
        Assert.NotNull(InstallService.ValidateTarget(Path.GetPathRoot(_root)!));
        Assert.NotNull(InstallService.ValidateTarget("relative-target"));
    }

    [Fact]
    public void Rejects_common_folders_and_windows_subdirectories()
    {
        foreach(var special in new[]{Environment.SpecialFolder.Windows,Environment.SpecialFolder.UserProfile,
            Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.MyDocuments})
        {
            var path=Environment.GetFolderPath(special);
            if(!string.IsNullOrWhiteSpace(path))Assert.NotNull(InstallService.ValidateTarget(path));
        }
        Assert.NotNull(InstallService.ValidateTarget(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"DayZTweakerTestFolder")));
    }

    [Fact]
    public void Rejects_existing_folder_with_foreign_files()
    {
        File.WriteAllText(Path.Combine(_root, "personal.txt"), "keep");
        Assert.NotNull(InstallService.ValidateTarget(_root));
        Assert.Equal("keep", File.ReadAllText(Path.Combine(_root, "personal.txt")));
    }

    [Fact]
    public void Payload_cannot_escape_to_sibling_folder()
    {
        using var zip = new MemoryStream();
        using (var archive = new System.IO.Compression.ZipArchive(zip, System.IO.Compression.ZipArchiveMode.Create, true))
        {
            using var writer = new StreamWriter(archive.CreateEntry("../" + Path.GetFileName(_root) + "-escape.txt").Open());
            writer.Write("escape");
        }
        zip.Position = 0;
        Assert.Throws<InvalidDataException>(() => InstallationFiles.Extract(zip, _root));
        Assert.Empty(Directory.GetFileSystemEntries(_root));
    }

    [Fact]
    public void Uninstaller_only_removes_manifest_files()
    {
        using var zip = new MemoryStream();
        using (var archive = new System.IO.Compression.ZipArchive(zip, System.IO.Compression.ZipArchiveMode.Create, true))
        {
            using var writer = new StreamWriter(archive.CreateEntry("owned.txt").Open()); writer.Write("app");
        }
        zip.Position = 0; InstallationFiles.Extract(zip, _root);
        File.WriteAllText(Path.Combine(_root, "foreign.txt"), "keep");
        var writeUninstaller = typeof(InstallService).GetMethod("WriteUninstaller", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static)!;
        writeUninstaller.Invoke(null, [_root, Path.Combine(_root, "DayZTweaker.exe")]);
        var info = new System.Diagnostics.ProcessStartInfo("powershell.exe") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true };
        foreach (var arg in new[] { "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(_root, "uninstall.ps1"), "-FilesOnly" }) info.ArgumentList.Add(arg);
        using var process = System.Diagnostics.Process.Start(info)!;
        var error = process.StandardError.ReadToEnd(); process.WaitForExit();
        Assert.True(process.ExitCode == 0, error);
        Assert.Equal("keep", File.ReadAllText(Path.Combine(_root, "foreign.txt")));
        Assert.False(File.Exists(Path.Combine(_root, "owned.txt")));
    }

    public void Dispose()
    {
        Assert.StartsWith(Path.GetFullPath(Path.GetTempPath()), Path.GetFullPath(_root));
        Directory.Delete(_root, true);
    }
}

#endif
