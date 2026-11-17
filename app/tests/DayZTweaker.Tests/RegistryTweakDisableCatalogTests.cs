using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class RegistryTweakDisableCatalogTests : IDisposable
{
    private readonly string _subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dz-disable-catalog-" + Guid.NewGuid().ToString("N"));

    public static IEnumerable<object[]> Specs =>
        RegistryTweakCatalog.All.Select(s => new object[] { s.Id, false })
            .Concat(AdditionalTweakCatalog.All.Select(s => new object[] { s.Spec.Id, true }));

    [Theory]
    [MemberData(nameof(Specs))]
    public async Task Catalog_fallback_is_complete_honest_and_reversible_using_only_isolated_keys(OptimizationId id, bool guarded)
    {
        var original = guarded ? AdditionalTweakCatalog.All.Single(s => s.Spec.Id == id).Spec
            : RegistryTweakCatalog.All.Single(s => s.Id == id);
        var entries = original.Entries.Select((e, i) => e with
        {
            Hive = Registry.CurrentUser, SubKey = _subKey, Name = "Value" + i
        }).ToArray();
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            foreach (var entry in entries) key.SetValue(entry.Name, entry.Value, entry.Kind);

        var spec = new RegistryTweakSpec(id, entries);
        var store = new FileSnapshotStore(_root);
        IOptimization Create() => guarded ? new GuardedRegistryOptimization(spec, store, () => null)
            : RegistryTweakCatalog.Build(spec, store);
        var tweak = Create();
        var available = entries.All(e => e.HasDisabledValue);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.Equal(available, await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();
        Assert.Equal(available, result.Success);
        Assert.Equal(available ? OptimizationState.NotApplied : OptimizationState.Applied, result.State);
        Assert.Equal(result.State, await tweak.GetStateAsync());

        using (var key = Registry.CurrentUser.OpenSubKey(_subKey))
            foreach (var entry in entries)
                Assert.Equal(available ? entry.DisabledValue : entry.Value, key!.GetValue(entry.Name));
        Assert.Equal(available ? entries.Length : 0, (await store.KeysAsync(id)).Count);
        if (available)
        {
            // Restore the BEFORE-disable state from disk, not a manufactured default.
            var restored = await Create().RestoreAsync();
            Assert.True(restored.Success);
            Assert.Equal(OptimizationState.Applied, restored.State);
            using var key = Registry.CurrentUser.OpenSubKey(_subKey);
            foreach (var entry in entries)
            {
                Assert.Equal(entry.Value, key!.GetValue(entry.Name));
                Assert.Equal(entry.Kind, key.GetValueKind(entry.Name));
            }
            Assert.Empty(await store.KeysAsync(id));
        }
    }

    [Fact]
    public async Task Guard_blocks_fallback_but_allows_saved_originals_after_support_changes()
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey)) key.SetValue("Setting", 1);
        var spec = new RegistryTweakSpec(OptimizationId.HideStartRecommendations,
            [new(Registry.CurrentUser, _subKey, "Setting", 1, RegistryValueKind.DWord, null, true)]);
        bool supported = false;
        var store = new FileSnapshotStore(_root);
        var tweak = new GuardedRegistryOptimization(spec, store, () => supported ? null : "unsupported");
        Assert.False(await tweak.CanRestoreAsync());
        var blocked = await tweak.RestoreAsync();
        Assert.False(blocked.Success);
        Assert.Equal(OptimizationState.Unsupported, blocked.State);
        Assert.Empty(await store.KeysAsync(spec.Id));
        using (var key = Registry.CurrentUser.OpenSubKey(_subKey)) Assert.Equal(1, key!.GetValue("Setting"));

        supported = true;
        Assert.True((await tweak.RestoreAsync()).Success);
        supported = false;
        Assert.True(await tweak.CanRestoreAsync());
        Assert.True((await tweak.RestoreAsync()).Success);
        using (var key = Registry.CurrentUser.OpenSubKey(_subKey)) Assert.Equal(1, key!.GetValue("Setting"));
        Assert.Empty(await store.KeysAsync(spec.Id));
    }

    public void Dispose()
    {
        Registry.CurrentUser.DeleteSubKeyTree(_subKey, throwOnMissingSubKey: false);
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
    }
}
