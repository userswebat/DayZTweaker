using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class AdditionalTweakTests
{
    [Fact]
    public void Additions_have_unique_ids_ui_entries_and_translations()
    {
        var catalog = WindowsTweakCatalog.All;
        Assert.Equal(catalog.Count, catalog.Select(x => x.Id).Distinct().Count());
        foreach (var item in AdditionalTweakCatalog.All)
        {
            Assert.Contains(catalog, x => x.Id == item.Spec.Id.ToString() && x.Implemented);
            Assert.NotEmpty(item.EnglishName); Assert.NotEmpty(item.EnglishDescription);
        }
    }

    [Fact]
    public async Task Every_new_policy_preserves_exact_originals_after_repeated_apply()
    {
        var root = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
        var directory = Path.Combine(Path.GetTempPath(), "dt_additions_" + Guid.NewGuid().ToString("N"));
        try
        {
            foreach (var item in AdditionalTweakCatalog.All)
            {
                var entries = item.Spec.Entries.Select((x, i) => x with { Hive = Registry.CurrentUser, SubKey = root, Name = item.Spec.Id + "_" + i }).ToArray();
                using (var key = Registry.CurrentUser.CreateSubKey(root))
                    foreach (var entry in entries)
                        key.SetValue(entry.Name, entry.Kind == RegistryValueKind.String ? "original" : 42, entry.Kind);
                var spec = new RegistryTweakSpec(item.Spec.Id, entries);
                GuardedRegistryOptimization Create() => new(spec, new FileSnapshotStore(directory), () => null);
                Assert.True((await Create().ApplyAsync()).Success);
                Assert.True((await Create().ApplyAsync()).Success);
                Assert.True((await Create().RestoreAsync()).Success);
                using var restored = Registry.CurrentUser.OpenSubKey(root);
                foreach (var entry in entries)
                {
                    Assert.Equal(entry.Kind == RegistryValueKind.String ? "original" : (object)42, restored!.GetValue(entry.Name));
                    Assert.Equal(entry.Kind, restored.GetValueKind(entry.Name));
                }
            }
        }
        finally
        {
            Registry.CurrentUser.DeleteSubKeyTree(root, false);
            if (Directory.Exists(directory)) Directory.Delete(directory, true);
        }
    }

    [Fact]
    public async Task Unsupported_policy_does_not_write_or_create_snapshots()
    {
        var directory = Path.Combine(Path.GetTempPath(), "dt_guard_" + Guid.NewGuid().ToString("N"));
        try
        {
            var store = new FileSnapshotStore(directory);
            var spec = AdditionalTweakCatalog.All[0].Spec;
            var tweak = new GuardedRegistryOptimization(spec, store, () => "unsupported");
            Assert.Equal(OptimizationState.Unsupported, await tweak.GetStateAsync());
            Assert.False((await tweak.ApplyAsync()).Success);
            Assert.Empty(await store.KeysAsync(spec.Id));
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, true); }
    }

    [Fact]
    public async Task Demand_startup_preserves_first_value_and_failed_restore_retains_snapshot()
    {
        var directory = Path.Combine(Path.GetTempPath(), "dt_demand_" + Guid.NewGuid().ToString("N"));
        try
        {
            int current = 2; bool fail = false;
            var store = new FileSnapshotStore(directory);
            var tweak = new DataUsageDemandOptimization(store, () => current, value =>
            { if (fail) return (5, "", "denied"); current = value; return (0, "", ""); });
            Assert.True((await tweak.ApplyAsync()).Success);
            Assert.True((await tweak.ApplyAsync()).Success); Assert.Equal(3, current);
            fail = true; Assert.False((await tweak.RestoreAsync()).Success);
            Assert.True(await store.ExistsAsync(tweak.Id, "startup"));
            fail = false; Assert.True((await tweak.RestoreAsync()).Success); Assert.Equal(2, current);
            Assert.False((await tweak.RestoreAsync()).Success);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, true); }
    }
}
