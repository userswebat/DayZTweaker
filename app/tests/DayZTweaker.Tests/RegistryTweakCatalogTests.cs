using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public class RegistryTweakCatalogTests
{
    private static ISnapshotStore Store() =>
        new FileSnapshotStore(Path.Combine(Path.GetTempPath(), "dz_snaps_" + Guid.NewGuid()));

    [Fact]
    public void Ids_are_unique()
    {
        var ids = RegistryTweakCatalog.All.Select(s => s.Id).ToList();
        Assert.Equal(ids.Count, ids.Distinct().Count());
    }

    [Theory]
    [InlineData("DisableHibernation")]
    [InlineData("DisablePowerThrottling")]
    public void Power_tweaks_are_implemented_and_registered(string name)
    {
        Assert.True(Enum.TryParse<OptimizationId>(name, out var id));
        var info = Assert.Single(WindowsTweakCatalog.All, t => t.Id == name);
        Assert.True(info.Implemented);
        Assert.NotNull(new OptimizationRegistry(Store()).Get(id));
    }

    [Fact]
    public void Power_throttling_has_explicit_default_and_is_covered_by_isolated_fallback_theory()
    {
        var spec = Assert.Single(RegistryTweakCatalog.All, s => s.Id.ToString() == "DisablePowerThrottling");
        var entry = Assert.Single(spec.Entries);
        Assert.Same(Registry.LocalMachine, entry.Hive);
        Assert.Equal(@"SYSTEM\CurrentControlSet\Control\Power\PowerThrottling", entry.SubKey);
        Assert.Equal("PowerThrottlingOff", entry.Name);
        Assert.Equal(RegistryValueKind.DWord, entry.Kind);
        Assert.Equal(1, entry.Value);
        Assert.True(entry.HasDisabledValue);
        Assert.Equal(0, entry.DisabledValue);
        Assert.Contains(RegistryTweakDisableCatalogTests.Specs,
            row => (OptimizationId)row[0] == spec.Id && !(bool)row[1]);
    }

    [Fact]
    public void Covers_the_expected_registry_tweaks()
    {
        var ids = RegistryTweakCatalog.All.Select(s => s.Id).ToHashSet();
        foreach (var expected in new[]
        {
            OptimizationId.DisableXboxGameBar, OptimizationId.DisableGameDvr, OptimizationId.EnableGameMode,
            OptimizationId.DisableVisualEffects, OptimizationId.DisableHvci, OptimizationId.DisableMouseAcceleration,
            OptimizationId.GamingResponsiveness, OptimizationId.Win32PrioritySeparation,
        })
            Assert.Contains(expected, ids);
    }

    [Fact]
    public void Privacy_additions_are_present_and_registered()
    {
        var ids = RegistryTweakCatalog.All.Select(s => s.Id).ToHashSet();
        foreach (var expected in new[]
        {
            OptimizationId.DisableAdvertisingId, OptimizationId.DisableTailoredExperiences,
            OptimizationId.DisableWindowsErrorReporting, OptimizationId.DisableCeip,
            OptimizationId.DisableCompatAppraiser, OptimizationId.DisableFeedback,
            OptimizationId.DisableWebSearchInStart, OptimizationId.DisableCloudContent,
            OptimizationId.DisableInputCollection, OptimizationId.DisableOnlineSpeech,
        })
            Assert.Contains(expected, ids);

        // Each privacy addition must also have a user-facing catalog entry.
        var uiIds = WindowsTweakCatalog.All.Where(t => t.Implemented).Select(t => t.Id).ToHashSet();
        Assert.Contains(nameof(OptimizationId.DisableAdvertisingId), uiIds);
        Assert.Contains(nameof(OptimizationId.DisableOnlineSpeech), uiIds);
    }

    [Fact]
    public void Every_entry_is_well_formed()
    {
        foreach (var spec in RegistryTweakCatalog.All)
        {
            Assert.NotEmpty(spec.Entries);
            foreach (var e in spec.Entries)
            {
                Assert.False(string.IsNullOrWhiteSpace(e.SubKey), $"{spec.Id}: empty subkey");
                Assert.False(string.IsNullOrWhiteSpace(e.Name), $"{spec.Id}: empty value name");
                Assert.NotNull(e.Value);
            }
        }
    }

    [Fact]
    public void Build_preserves_id_and_picks_the_right_implementation()
    {
        var snap = Store();
        foreach (var spec in RegistryTweakCatalog.All)
        {
            var opt = RegistryTweakCatalog.Build(spec, snap);
            Assert.Equal(spec.Id, opt.Id);

            var allDword = spec.Entries.All(e => e.Kind == RegistryValueKind.DWord);
            if (allDword) Assert.IsType<RegistryTweak>(opt);
            else Assert.IsType<TypedRegistryTweak>(opt);
        }
    }

    [Fact]
    public void Mixed_kind_tweaks_are_typed()
    {
        var snap = Store();
        var mouse = RegistryTweakCatalog.All.First(s => s.Id == OptimizationId.DisableMouseAcceleration);
        var mmcss = RegistryTweakCatalog.All.First(s => s.Id == OptimizationId.GamingResponsiveness);
        Assert.IsType<TypedRegistryTweak>(RegistryTweakCatalog.Build(mouse, snap));
        Assert.IsType<TypedRegistryTweak>(RegistryTweakCatalog.Build(mmcss, snap));
    }
}
