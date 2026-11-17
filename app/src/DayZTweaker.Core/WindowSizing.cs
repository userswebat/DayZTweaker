namespace DayZTweaker.Core;

/// <summary>Расчёт начального размера окна (в DIP) по рабочей области монитора.</summary>
public static class WindowSizing
{
    public const double DefaultWidth = 1440, DefaultHeight = 900;
    public const double MinWidthLimit = 1000, MinHeightLimit = 640;
    public const double MaxWorkAreaShare = 0.9;

    public readonly record struct Result(double Width, double Height, double MinWidth, double MinHeight);

    public static Result Calculate(double workAreaWidth, double workAreaHeight)
    {
        if (!double.IsFinite(workAreaWidth) || !double.IsFinite(workAreaHeight) || workAreaWidth <= 0 || workAreaHeight <= 0)
            return new Result(DefaultWidth, DefaultHeight, MinWidthLimit, MinHeightLimit);
        var w = Math.Max(0, workAreaWidth); var h = Math.Max(0, workAreaHeight);
        var minW = Math.Min(MinWidthLimit, w); var minH = Math.Min(MinHeightLimit, h);
        var width = Math.Max(minW, Math.Min(DefaultWidth, w * MaxWorkAreaShare));
        var height = Math.Max(minH, Math.Min(DefaultHeight, h * MaxWorkAreaShare));
        return new Result(Math.Floor(width), Math.Floor(height), Math.Floor(minW), Math.Floor(minH));
    }
}
