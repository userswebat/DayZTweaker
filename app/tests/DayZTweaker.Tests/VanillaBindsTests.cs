using DayZTweaker.Profile.Binds;
using Xunit;

namespace DayZTweaker.Tests;

public class VanillaBindsTests
{
    [Fact]
    public void Has_the_core_movement_and_combat_binds()
    {
        Assert.NotEmpty(VanillaBinds.Defaults);
        Assert.Equal(new[] { "kW" }, VanillaBinds.Defaults["UAMoveForward"]);
        Assert.Equal(new[] { "kS" }, VanillaBinds.Defaults["UAMoveBack"]);
        Assert.Equal(new[] { "kA" }, VanillaBinds.Defaults["UAMoveLeft"]);
        Assert.Equal(new[] { "kD" }, VanillaBinds.Defaults["UAMoveRight"]);
        Assert.Equal(new[] { "mBLeft" }, VanillaBinds.Defaults["UAFire"]);
        Assert.Equal(new[] { "mBRight" }, VanillaBinds.Defaults["UAADSToggle"]);
    }

    [Fact]
    public void Every_code_is_a_keyboard_or_mouse_code()
    {
        foreach (var (id, codes) in VanillaBinds.Defaults)
        {
            Assert.NotEmpty(codes);
            foreach (var code in codes)
            {
                Assert.False(string.IsNullOrWhiteSpace(code), $"{id}: empty code");
                Assert.True(code.StartsWith("k") || code.StartsWith("m"),
                    $"{id}: '{code}' is not a keyboard/mouse code");
            }
        }
    }

    [Fact]
    public void Every_action_is_a_known_core_action()
    {
        foreach (var id in VanillaBinds.Defaults.Keys)
        {
            var info = DayZActionCatalog.Resolve(id);
            Assert.True(info.Core, $"{id} is not a known core action in DayZActionCatalog");
        }
    }
}
