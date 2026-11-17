using DayZTweaker.Core.Localization;
using DayZTweaker.Services;

namespace DayZTweaker.App.Bridge;

public sealed partial class JsBridge
{
    public string getLanguage()
    {
        var saved = _settings.Get(AppLanguage.SettingsKey);
        return Ok(new { language = saved is null ? null : AppLanguage.Normalize(saved) });
    }

    public string setLanguage(string language)
    {
        if (language is not ("ru" or "en")) return Err(AppLanguage.Text("error.language"));
        _settings.Set(AppLanguage.SettingsKey, language);
        // Existing settings writes are best-effort; do not claim a language was saved if it was not.
        if (new AppSettingsService().Get(AppLanguage.SettingsKey) != language)
            return Err(AppLanguage.Text("error.languageSave"));
        AppLanguage.Current = language;
        return Ok(new { language });
    }
}
