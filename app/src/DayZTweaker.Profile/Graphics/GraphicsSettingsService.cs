namespace DayZTweaker.Profile.Graphics;

public enum SettingFile { Cfg, Settings }
public enum SettingKind { Slider, Enum, Toggle }

public sealed record GraphicsSetting(
    string Key,
    string Label,
    string Group,
    SettingFile File,
    SettingKind Kind,
    double Value,
    double Default,
    double Min,
    double Max,
    double Step,
    string FpsHint,
    string QualityHint,
    IReadOnlyList<string>? Options = null,
    IReadOnlyList<double>? OptionValues = null);

public sealed class GraphicsSettingsService
{

    private static double Aspect(KeyValueConfig cfg)
    {
        var w = cfg.GetNumber("WindowWidth") ?? 1920;
        var h = cfg.GetNumber("WindowHeight") ?? 1080;
        return (w > 0 && h > 0) ? w / h : 16.0 / 9.0;
    }
    private static double FovRadToHDeg(double rad, double a) =>
        2 * Math.Atan(Math.Tan(rad / 2) * a) * 180.0 / Math.PI;
    private static double FovHDegToRad(double deg, double a) =>
        2 * Math.Atan(Math.Tan(deg / 2 * Math.PI / 180.0) / a);

    public IReadOnlyList<GraphicsSetting> Read(string settingsProfilePath, string dayzCfgPath)
    {
        var s = File.Exists(settingsProfilePath) ? KeyValueConfig.Load(settingsProfilePath) : KeyValueConfig.Parse("");
        var c = File.Exists(dayzCfgPath) ? KeyValueConfig.Load(dayzCfgPath) : KeyValueConfig.Parse("");

        double aspect = Aspect(c);

        double ValueOf(GraphicsSettingDef def)
        {
            if (def.Key == "fov")
                return Math.Round(FovRadToHDeg(s.GetNumber("fov") ?? GraphicsCatalog.FovRawDefault, aspect));
            var cfg = def.File == SettingFile.Settings ? s : c;
            return cfg.GetNumber(def.Key) ?? def.Default;
        }

        return GraphicsCatalog.All.Select(def => new GraphicsSetting(
            def.Key, def.Label, def.Group, def.File, def.Kind,
            ValueOf(def), def.Default, def.Min, def.Max, def.Step,
            def.FpsHint, def.QualityHint, def.Options, def.OptionValues)).ToList();
    }

    public void Write(
        string settingsProfilePath, string dayzCfgPath,
        IEnumerable<(string Key, SettingFile File, double Value)> changes,
        string? backupDir = null)
    {
        var s = KeyValueConfig.Load(settingsProfilePath);
        var c = KeyValueConfig.Load(dayzCfgPath);
        double aspect = Aspect(c);

        foreach (var (key, file, value) in changes)
        {
            if (key == "fov") { s.SetNumber(key, FovHDegToRad(value, aspect)); continue; }
            if (file == SettingFile.Settings) s.SetNumber(key, value);
            else c.SetNumber(key, value);
        }

        string? Backup(string p) =>
            backupDir is null ? null
            : Path.Combine(Directory.CreateDirectory(backupDir).FullName,
                Path.GetFileName(p) + "." + DateTime.UtcNow.ToString("yyyyMMddHHmmssfffffff") + "." + Guid.NewGuid().ToString("N") + ".bak");

        KeyValueConfig.SaveTogether((s, settingsProfilePath, Backup(settingsProfilePath)),
            (c, dayzCfgPath, Backup(dayzCfgPath)));
    }
}
