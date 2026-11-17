namespace DayZTweaker.Core.Localization;

/// <summary>Shared language for the native shell; web content uses the same saved preference.</summary>
public static class AppLanguage
{
    public const string SettingsKey = "language";
    private static string _current = "ru";
    public static string Current { get => Volatile.Read(ref _current); set => Volatile.Write(ref _current, Normalize(value)); }
    public static string Normalize(string? language) => string.Equals(language, "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ru";
    private static readonly IReadOnlyDictionary<string, (string Ru, string En)> Strings =
        new Dictionary<string, (string, string)>
        {
            ["tray.open"] = ("Открыть", "Open"),
            ["tray.exit"] = ("Выход", "Exit"),
            ["tray.hidden"] = ("Приложение свёрнуто в трей. Правый клик по значку — «Выход».", "The app is in the system tray. Right-click its icon and choose Exit to close it."),
            ["error.session"] = ("Не удалось сохранить сессию. Проверьте доступ к папке данных и повторите выход.", "Could not save the session. Check access to the data folder and try exiting again."),
            ["error.folder"] = ("папку logs в %APPDATA%\\DayZTweaker", "the logs folder in %APPDATA%\\DayZTweaker"),
            ["error.report"] = ("Произошла ошибка. Отчёт сохранён:\n{0}", "An error occurred. Report saved:\n{0}"),
            ["error.language"] = ("Неподдерживаемый язык.", "Unsupported language."),
            ["error.languageSave"] = ("Не удалось сохранить язык приложения.", "Could not save the application language.")
        };
    public static string Text(string key, string? language = null)
    {
        if (!Strings.TryGetValue(key, out var text)) throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown native text key");
        return Normalize(language ?? Current) == "en" ? text.En : text.Ru;
    }
}
