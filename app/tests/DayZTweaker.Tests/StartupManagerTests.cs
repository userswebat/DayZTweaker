using DayZTweaker.Services;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public class StartupManagerTests
{
    private const string Run = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string Approved = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

    // Exercises the real registry path (HKCU Run) with a uniquely-named throwaway entry
    // that is removed again in the finally block.
    [Fact]
    public void Enable_disable_delete_roundtrip_in_hkcu()
    {
        var svc = new StartupManagerService();
        var name = "DZT_Test_" + System.Guid.NewGuid().ToString("N");
        var id = $"reg|0|{name}";
        try
        {
            using (var k = Registry.CurrentUser.CreateSubKey(Run))
                k!.SetValue(name, "\"C:\\\\nothing.exe\"");

            Assert.Contains(svc.List(), e => e.Id == id && e.Enabled);

            svc.SetEnabled(id, false);
            Assert.Contains(svc.List(), e => e.Id == id && !e.Enabled);

            svc.SetEnabled(id, true);
            Assert.Contains(svc.List(), e => e.Id == id && e.Enabled);

            svc.Delete(id);
            Assert.DoesNotContain(svc.List(), e => e.Id == id);
        }
        finally
        {
            try { using var k = Registry.CurrentUser.OpenSubKey(Run, true); k?.DeleteValue(name, false); } catch { }
            try { using var a = Registry.CurrentUser.OpenSubKey(Approved, true); a?.DeleteValue(name, false); } catch { }
        }
    }

    [Fact]
    public void List_does_not_throw()
    {
        var svc = new StartupManagerService();
        var ex = Record.Exception(() => svc.List());
        Assert.Null(ex);
    }

    // Security: a crafted id (path traversal in the file name) must be rejected, never acted on,
    // because it does not correspond to any entry returned by List().
    [Fact]
    public void Delete_rejects_path_traversal_id()
    {
        var svc = new StartupManagerService();
        var id = @"folder|0|..\..\..\..\Windows\System32\drivers\etc\hosts";
        Assert.Throws<System.ArgumentException>(() => svc.Delete(id));
    }

    [Fact]
    public void SetEnabled_rejects_unknown_id()
    {
        var svc = new StartupManagerService();
        Assert.Throws<System.ArgumentException>(() => svc.SetEnabled("folder|99|whatever.lnk", true));
    }
}
