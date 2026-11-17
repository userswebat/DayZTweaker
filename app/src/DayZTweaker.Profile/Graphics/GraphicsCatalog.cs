namespace DayZTweaker.Profile.Graphics;

public sealed record GraphicsSettingDef(
    string Key,
    string Label,
    string Group,
    SettingFile File,
    SettingKind Kind,
    double Default,
    double Min,
    double Max,
    double Step,
    string FpsHint,
    string QualityHint,
    IReadOnlyList<string>? Options = null,
    IReadOnlyList<double>? OptionValues = null);

public static class GraphicsCatalog
{
    public const string GDist  = "Дальность прорисовки";
    public const string GQual  = "Качество графики";
    public const string GFx    = "Сглаживание и эффекты";
    public const string GImage = "Изображение";

    public const double FovRawDefault = 0.95993;

    public static readonly string[] Qual5   = { "Очень низкое", "Низкое", "Среднее", "Высокое", "Очень высокое" };
    public static readonly string[] Shadow5 = { "Отключены", "Низкие", "Обычные", "Высокие", "Очень высокие" };
    public static readonly string[] Ao5     = { "Выкл", "Низкое", "Среднее", "Высокое", "Очень высокое" };
    public static readonly string[] Post5   = { "Выкл", "Низкая", "Средняя", "Высокая", "Очень высокая" };
    public static readonly string[] Aniso5  = { "Выкл", "Низкая", "Средняя", "Высокая", "Очень высокая" };
    public static readonly string[] Water2  = { "Низкое", "Высокое" };

    public static readonly string[] MsaaOpts = { "Выкл", "2x", "4x", "8x" };
    public static readonly double[] MsaaVals  = { 0, 2, 4, 8 };

    public static readonly string[] FxaaOpts =
        { "Выкл", "FXAA низкое", "FXAA стандарт", "FXAA высокое",
          "SMAA низкое", "SMAA стандарт", "SMAA высокое", "SMAA ультра" };

    public static readonly string[] AtocOpts = { "Выкл", "Трава", "Деревья", "Деревья + трава" };
    public static readonly double[] AtocVals  = { 0, 1, 2, 3 };

    public static readonly string[] GridOpts = { "Очень низкая", "Низкая", "Средняя", "Высокая", "Очень высокая" };
    public static readonly double[] GridVals  = { 50, 25, 12.5, 6.25, 3.125 };

    public static readonly IReadOnlyList<GraphicsSettingDef> All = new List<GraphicsSettingDef>
    {
        new("viewDistance", "Дальность видимости", GDist, SettingFile.Settings, SettingKind.Slider,
            1600, 500, 5000, 100,
            "Высокое влияние на FPS", "Как далеко прорисовывается ландшафт (м). Экстрим ≈ 3800"),

        new("preferredObjectViewDistance", "Дальность объектов", GDist, SettingFile.Settings, SettingKind.Slider,
            1200, 500, 3200, 100,
            "Высокое влияние на FPS", "Дистанция прорисовки строений и объектов (м). Экстрим ≈ 3200"),

        new("sceneComplexity", "Детализация объектов", GDist, SettingFile.Settings, SettingKind.Slider,
            400000, 100000, 1000000, 25000,
            "Высокое влияние на FPS", "Плотность объектов и растительности в кадре. Экстрим = 1 000 000"),

        new("shadowZDistance", "Дальность теней", GDist, SettingFile.Settings, SettingKind.Slider,
            100, 0, 250, 10,
            "Среднее влияние на FPS", "Как далеко отрисовываются тени (м)"),

        new("TexQuality", "Качество текстур", GQual, SettingFile.Settings, SettingKind.Enum,
            3, 0, 4, 1,
            "Низкое влияние на FPS", "Чёткость текстур поверхностей. Выше — нужно больше видеопамяти",
            Qual5),

        new("shadowQuality", "Качество теней", GQual, SettingFile.Settings, SettingKind.Enum,
            2, 0, 4, 1,
            "Высокое влияние на FPS", "Чёткость и детализация теней",
            Shadow5),

        new("TerrainDetail", "Детализация поверхности", GQual, SettingFile.Cfg, SettingKind.Enum,
            2, 0, 4, 1,
            "Среднее влияние на FPS", "Рельефность земли (параллакс) и дальность травы",
            Qual5),

        new("terrainGrid", "Сетка рельефа", GQual, SettingFile.Settings, SettingKind.Enum,
            12.5, 0, 4, 1,
            "Среднее влияние на FPS", "Плотность сетки ландшафта (мельче = детальнее)",
            GridOpts, GridVals),

        new("WaterQuality", "Качество воды", GQual, SettingFile.Settings, SettingKind.Enum,
            0, 0, 1, 1,
            "Низкое влияние на FPS", "Детализация и отражения воды",
            Water2),

        new("AnisoFilter", "Анизотропная фильтрация", GQual, SettingFile.Cfg, SettingKind.Enum,
            2, 0, 4, 1,
            "Низкое влияние на FPS", "Чёткость текстур под углом (дорога, земля)",
            Aniso5),

        new("MSAA", "Аппаратное сглаживание (MSAA)", GFx, SettingFile.Cfg, SettingKind.Enum,
            0, 0, 8, 1,
            "Высокое влияние на FPS", "Сглаживание зубцов на гранях геометрии",
            MsaaOpts, MsaaVals),

        new("FXAA", "Сглаживание (пост)", GFx, SettingFile.Cfg, SettingKind.Enum,
            0, 0, 7, 1,
            "Низкое влияние на FPS", "Пост-сглаживание краёв. SMAA чётче, FXAA мягче (мылит)",
            FxaaOpts),

        new("AToC", "Сглаживание листвы (AToC)", GFx, SettingFile.Cfg, SettingKind.Enum,
            1, 0, 3, 1,
            "Низкое влияние на FPS", "Сглаживает края травы и деревьев",
            AtocOpts, AtocVals),

        new("FXAO", "Ambient Occlusion", GFx, SettingFile.Cfg, SettingKind.Enum,
            2, 0, 4, 1,
            "Среднее влияние на FPS", "Мягкие тени в углах и стыках объектов",
            Ao5),

        new("PostFX", "Постобработка", GFx, SettingFile.Cfg, SettingKind.Enum,
            2, 0, 4, 1,
            "Среднее влияние на FPS", "Bloom, глубина резкости, размытие в движении",
            Post5),

        new("VSync", "Вертикальная синхронизация", GFx, SettingFile.Cfg, SettingKind.Toggle,
            1, 0, 1, 1,
            "Ограничивает FPS", "Синхронизация с частотой монитора: убирает разрывы кадра, добавляет задержку ввода"),

        new("fov", "Поле зрения (FOV)", GImage, SettingFile.Settings, SettingKind.Slider,
            100, 60, 110, 1,
            "Не влияет на FPS", "Горизонтальный обзор. Хранится как вертикальный FOV в радианах: fov = 2·atan(tan(°/2)/соотношение). 100° → 1.181, 110° → 1.354 (16:9)."),

        new("brightness", "Яркость", GImage, SettingFile.Settings, SettingKind.Slider,
            1, 0.5, 1.5, 0.05,
            "Не влияет на FPS", "Общая яркость картинки"),

        new("gamma", "Гамма", GImage, SettingFile.Settings, SettingKind.Slider,
            1, 0.5, 2.0, 0.05,
            "Не влияет на FPS", "Контраст тёмных и светлых участков"),
    };
}
