namespace DayZTweaker.Core;

public static class AppPaths
{
    public const string Name = "DayZTweaker";

    public static string Root { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Name);

    public static string Sub(params string[] parts) =>
        Path.Combine(new[] { Root }.Concat(parts).ToArray());

    public static string Logs => Sub("logs");
    public static string Crashes => Sub("logs", "crashes");
}
