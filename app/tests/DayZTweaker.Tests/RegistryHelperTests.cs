using DayZTweaker.Optimization;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public class RegistryHelperTests
{
    // Capture used to call GetValueKind on absent values, which throws
    // "The specified registry key does not exist." — breaking any tweak that
    // writes a brand-new value (e.g. DisableNagle on a fresh interface).
    [Fact]
    public void Capture_absent_value_reports_not_existed_without_throwing()
    {
        var subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
        try
        {
            using (Registry.CurrentUser.CreateSubKey(subKey)) { } // key exists, value does not

            var snap = RegistryHelper.Capture(Registry.CurrentUser, subKey, "Missing");

            Assert.False(snap.Existed);
            Assert.Null(snap.Value);
            Assert.Equal(nameof(RegistryValueKind.None), snap.ValueKind);
        }
        finally
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(subKey, throwOnMissingSubKey: false); } catch { }
        }
    }

    [Fact]
    public void Capture_existing_value_records_kind_and_value()
    {
        var subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
        try
        {
            using (var k = Registry.CurrentUser.CreateSubKey(subKey))
                k!.SetValue("Answer", 42, RegistryValueKind.DWord);

            var snap = RegistryHelper.Capture(Registry.CurrentUser, subKey, "Answer");

            Assert.True(snap.Existed);
            Assert.Equal(42, System.Convert.ToInt32(snap.Value));
            Assert.Equal(nameof(RegistryValueKind.DWord), snap.ValueKind);
        }
        finally
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(subKey, throwOnMissingSubKey: false); } catch { }
        }
    }

    // Round-trip: an absent value captured, overwritten, then restored, is removed again.
    [Fact]
    public void Write_then_restore_removes_a_value_that_did_not_exist()
    {
        var subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
        try
        {
            using (Registry.CurrentUser.CreateSubKey(subKey)) { }

            var before = RegistryHelper.Capture(Registry.CurrentUser, subKey, "TcpAckFrequency");
            RegistryHelper.Write(Registry.CurrentUser, subKey, "TcpAckFrequency", 1, RegistryValueKind.DWord);
            RegistryHelper.RestoreFrom(before);

            using var k = Registry.CurrentUser.OpenSubKey(subKey);
            Assert.Null(k!.GetValue("TcpAckFrequency"));
        }
        finally
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(subKey, throwOnMissingSubKey: false); } catch { }
        }
    }

    [Fact]
    public void Binary_snapshot_survives_json_roundtrip()
    {
        var subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
        byte[] original = [2, 0, 17, 255, 4, 0, 0, 0, 8, 9, 10, 11];
        try
        {
            using (var key = Registry.CurrentUser.CreateSubKey(subKey)) key.SetValue("Blob", original, RegistryValueKind.Binary);
            var snapshot = RegistryHelper.Capture(Registry.CurrentUser, subKey, "Blob");
            snapshot = System.Text.Json.JsonSerializer.Deserialize<DayZTweaker.Core.Optimization.RegistryValueSnapshot>(
                System.Text.Json.JsonSerializer.Serialize(snapshot))!;
            RegistryHelper.Write(Registry.CurrentUser, subKey, "Blob", new byte[] { 3 }, RegistryValueKind.Binary);
            RegistryHelper.RestoreFrom(snapshot);
            using var check = Registry.CurrentUser.OpenSubKey(subKey);
            Assert.Equal(original, Assert.IsType<byte[]>(check!.GetValue("Blob")));
        }
        finally { Registry.CurrentUser.DeleteSubKeyTree(subKey, false); }
    }
}
