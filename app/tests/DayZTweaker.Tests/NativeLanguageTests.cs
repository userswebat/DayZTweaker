using DayZTweaker.Core.Localization;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class NativeLanguageTests
{
    [Theory]
    [InlineData("ru", "Открыть", "Выход")]
    [InlineData("en", "Open", "Exit")]
    public void Tray_uses_selected_language(string lang,string open,string exit)
    {
        Assert.Equal(open,AppLanguage.Text("tray.open",lang));
        Assert.Equal(exit,AppLanguage.Text("tray.exit",lang));
        Assert.DoesNotContain("Произошла",AppLanguage.Text("error.report","en"));
    }
    [Fact]
    public void Unsupported_language_falls_back_to_Russian()
    {
        Assert.Equal("ru",AppLanguage.Normalize("unknown"));
        Assert.Equal("en",AppLanguage.Normalize("EN"));
    }
}
