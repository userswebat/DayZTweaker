using DayZTweaker.Optimization;
using Xunit;

namespace DayZTweaker.Tests;

public class PowerManagerTests
{
    private const string Sample =
        "Существующие схемы управления питанием (* - активная):\n" +
        "-----------------------------------------------------\n" +
        "Схема питания GUID: 381b4222-f694-41f0-9685-ff5bb260df2e  (Сбалансированная)\n" +
        "Схема питания GUID: 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c  (Высокая производительность) *\n" +
        "Схема питания GUID: a1841308-3541-4fab-bc81-f71556f20b4a  (Экономия энергии)\n";

    [Fact]
    public void ParseSchemes_reads_guids_names_and_active_flag()
    {
        var list = PowerManager.ParseSchemes(Sample);
        Assert.Equal(3, list.Count);
        Assert.Equal("381b4222-f694-41f0-9685-ff5bb260df2e", list[0].Guid);
        Assert.Equal("Сбалансированная", list[0].Name);
        Assert.False(list[0].Active);

        var active = Assert.Single(list, s => s.Active);
        Assert.Equal("Высокая производительность", active.Name);
    }

    [Fact]
    public void ParseSchemes_handles_english_output_and_crlf()
    {
        var en = "Power Scheme GUID: 11111111-2222-3333-4444-555555555555  (High performance) *\r\n";
        var list = PowerManager.ParseSchemes(en);
        var s = Assert.Single(list);
        Assert.Equal("High performance", s.Name);
        Assert.True(s.Active);
    }

    // Real powercfg on this machine always has at least one scheme, exactly one active.
    [Fact]
    public void ListSchemes_returns_one_active_scheme()
    {
        var list = PowerManager.ListSchemes();
        Assert.NotEmpty(list);
        Assert.Equal(1, list.Count(s => s.Active));
    }

    [Theory]
    [InlineData(true, "/hibernate on")]
    [InlineData(false, "/hibernate off")]
    public void SetHibernation_uses_powercfg_and_checks_exit_code(bool enabled, string expected)
    {
        PowerManager.SetHibernation(enabled, (file, args) =>
        {
            Assert.Equal("powercfg", file);
            Assert.Equal(expected, args);
            return (0, "", "");
        });
        var error = Assert.Throws<InvalidOperationException>(() =>
            PowerManager.SetHibernation(enabled, (_, _) => (5, "", "access denied")));
        Assert.Contains("access denied", error.Message);
        Assert.Contains("5", error.Message);
    }
}
