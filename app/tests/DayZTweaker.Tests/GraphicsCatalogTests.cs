using DayZTweaker.Profile.Graphics;
using Xunit;

namespace DayZTweaker.Tests;

public class GraphicsCatalogTests
{
    [Fact]
    public void Keys_are_unique()
    {
        var keys = GraphicsCatalog.All.Select(d => d.Key).ToList();
        Assert.Equal(keys.Count, keys.Distinct().Count());
    }

    [Fact]
    public void Enum_options_and_values_line_up()
    {
        foreach (var d in GraphicsCatalog.All.Where(x => x.OptionValues is not null))
            Assert.Equal(d.Options!.Count, d.OptionValues!.Count);
    }

    [Fact]
    public void Slider_defaults_are_within_range()
    {
        foreach (var d in GraphicsCatalog.All.Where(x => x.Kind == SettingKind.Slider && x.Key != "fov"))
        {
            Assert.True(d.Default >= d.Min, $"{d.Key}: default below min");
            Assert.True(d.Default <= d.Max, $"{d.Key}: default above max");
            Assert.True(d.Step > 0, $"{d.Key}: step must be positive");
        }
    }

    [Fact]
    public void Service_read_overlays_catalog_and_falls_back_to_defaults()
    {
        // Point at non-existent files so the service uses the catalog defaults.
        var missingSettings = Path.Combine(Path.GetTempPath(), "dz_no_settings_" + Guid.NewGuid() + ".DayZProfile");
        var missingCfg = Path.Combine(Path.GetTempPath(), "dz_no_cfg_" + Guid.NewGuid() + ".cfg");

        var items = new GraphicsSettingsService().Read(missingSettings, missingCfg);

        // Same keys, same order as the catalog (single source of truth).
        Assert.Equal(GraphicsCatalog.All.Select(d => d.Key), items.Select(i => i.Key));

        foreach (var item in items)
        {
            if (item.Key == "fov")
            {
                Assert.InRange(item.Value, item.Min, item.Max);   // computed from radians
                continue;
            }
            Assert.Equal(item.Default, item.Value);               // missing file → default value
        }
    }
}
