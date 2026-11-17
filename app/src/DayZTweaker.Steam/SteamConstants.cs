namespace DayZTweaker.Steam;

public static class SteamConstants
{
    public const int DayZAppId = 221100;

    public const int DayZExperimentalAppId = 1024020;

    public static class Registry
    {
        public static readonly string[] InstallPathKeys =
        {
            @"HKEY_LOCAL_MACHINE\SOFTWARE\Wow6432Node\Valve\Steam",
            @"HKEY_LOCAL_MACHINE\SOFTWARE\Valve\Steam"
        };

        public const string InstallPathValue = "InstallPath";
    }

    public static class Paths
    {
        public static readonly string[] LibraryFoldersLocations =
        {
            @"steamapps\libraryfolders.vdf",
            @"config\libraryfolders.vdf"
        };

        public const string SteamAppsFolder = "steamapps";
        public const string CommonFolder = "common";
        public const string AppManifestTemplate = "appmanifest_{0}.acf";
        public const string UserDataFolder = "userdata";
        public const string LocalConfigRelative = @"config\localconfig.vdf";
    }

    public static class VdfKeys
    {
        public const string Path = "path";
        public const string InstallDir = "installdir";
        public const string AppId = "appid";
        public const string Name = "name";
    }

    public static class Patterns
    {
        public const string PathPattern = "\"path\"\\s+\"([^\"]+)\"";
        public const string InstallDirPattern = "\"installdir\"\\s+\"([^\"]+)\"";
    }
}
