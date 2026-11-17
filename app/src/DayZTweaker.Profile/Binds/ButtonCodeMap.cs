namespace DayZTweaker.Profile.Binds;

public static class ButtonCodeMap
{
    public sealed record KeyInfo(string Label, string? KeyId, BindDevice Device);

    public static KeyInfo Resolve(string code, BindDevice device)
    {
        if (Map.TryGetValue(code, out var info)) return info;

        return device switch
        {
            BindDevice.Keyboard => new KeyInfo(code.StartsWith("k") ? code[1..] : code, null, device),
            BindDevice.Mouse    => new KeyInfo(code, null, device),
            _                   => new KeyInfo(code, null, device)
        };
    }

    private static readonly Dictionary<string, KeyInfo> Map = new(StringComparer.Ordinal)
    {
        ["kA"] = K("A"), ["kB"] = K("B"), ["kC"] = K("C"), ["kD"] = K("D"),
        ["kE"] = K("E"), ["kF"] = K("F"), ["kG"] = K("G"), ["kH"] = K("H"),
        ["kI"] = K("I"), ["kJ"] = K("J"), ["kK"] = K("K"), ["kL"] = K("L"),
        ["kM"] = K("M"), ["kN"] = K("N"), ["kO"] = K("O"), ["kP"] = K("P"),
        ["kQ"] = K("Q"), ["kR"] = K("R"), ["kS"] = K("S"), ["kT"] = K("T"),
        ["kU"] = K("U"), ["kV"] = K("V"), ["kW"] = K("W"), ["kX"] = K("X"),
        ["kY"] = K("Y"), ["kZ"] = K("Z"),

        ["k0"] = K("0"), ["k1"] = K("1"), ["k2"] = K("2"), ["k3"] = K("3"),
        ["k4"] = K("4"), ["k5"] = K("5"), ["k6"] = K("6"), ["k7"] = K("7"),
        ["k8"] = K("8"), ["k9"] = K("9"),

        ["kF1"] = K("F1"), ["kF2"] = K("F2"), ["kF3"] = K("F3"), ["kF4"] = K("F4"),
        ["kF5"] = K("F5"), ["kF6"] = K("F6"), ["kF7"] = K("F7"), ["kF8"] = K("F8"),
        ["kF9"] = K("F9"), ["kF10"] = K("F10"), ["kF11"] = K("F11"), ["kF12"] = K("F12"),

        ["kLShift"]   = new("Shift", "ShiftLeft", BindDevice.Keyboard),
        ["kLControl"] = new("Ctrl", "ControlLeft", BindDevice.Keyboard),
        ["kRControl"] = new("Ctrl", "ControlRight", BindDevice.Keyboard),
        ["kLMenu"]    = new("Alt", "AltLeft", BindDevice.Keyboard),
        ["kTab"]      = new("Tab", "Tab", BindDevice.Keyboard),
        ["kCapital"]  = new("Caps", "CapsLock", BindDevice.Keyboard),
        ["kSpace"]    = new("Space", "Space", BindDevice.Keyboard),
        ["kReturn"]   = new("Enter", "Enter", BindDevice.Keyboard),
        ["kEscape"]   = new("Esc", "Escape", BindDevice.Keyboard),
        ["kBackspace"]= new("Bksp", "Backspace", BindDevice.Keyboard),

        ["kGrave"]      = new("`", "Backquote", BindDevice.Keyboard),
        ["kMinus"]      = new("-", "Minus", BindDevice.Keyboard),
        ["kEquals"]     = new("=", "Equal", BindDevice.Keyboard),
        ["kLBracket"]   = new("[", "BracketLeft", BindDevice.Keyboard),
        ["kRBracket"]   = new("]", "BracketRight", BindDevice.Keyboard),
        ["kSemicolon"]  = new(";", "Semicolon", BindDevice.Keyboard),
        ["kApostrophe"] = new("'", "Quote", BindDevice.Keyboard),
        ["kComma"]      = new(",", "Comma", BindDevice.Keyboard),
        ["kPeriod"]     = new(".", "Period", BindDevice.Keyboard),

        ["kInsert"] = new("Ins", "Insert", BindDevice.Keyboard),
        ["kDelete"] = new("Del", "Delete", BindDevice.Keyboard),
        ["kHome"]   = new("Home", "Home", BindDevice.Keyboard),
        ["kEnd"]    = new("End", "End", BindDevice.Keyboard),
        ["kPrior"]  = new("PgUp", "PageUp", BindDevice.Keyboard),
        ["kNext"]   = new("PgDn", "PageDown", BindDevice.Keyboard),
        ["kUp"]     = new("↑", "ArrowUp", BindDevice.Keyboard),
        ["kDown"]   = new("↓", "ArrowDown", BindDevice.Keyboard),
        ["kLeft"]   = new("←", "ArrowLeft", BindDevice.Keyboard),
        ["kRight"]  = new("→", "ArrowRight", BindDevice.Keyboard),

        ["kNumpad0"]   = new("Num0", "Numpad0", BindDevice.Keyboard),
        ["kNumpad2"]   = new("Num2", "Numpad2", BindDevice.Keyboard),
        ["kNumpad4"]   = new("Num4", "Numpad4", BindDevice.Keyboard),
        ["kNumpad5"]   = new("Num5", "Numpad5", BindDevice.Keyboard),
        ["kNumpad6"]   = new("Num6", "Numpad6", BindDevice.Keyboard),
        ["kNumpad8"]   = new("Num8", "Numpad8", BindDevice.Keyboard),
        ["kNumpadEnter"] = new("NumEnter", "NumpadEnter", BindDevice.Keyboard),
        ["kAdd"]       = new("Num+", "NumpadAdd", BindDevice.Keyboard),
        ["kSubstract"] = new("Num-", "NumpadSubtract", BindDevice.Keyboard),

        ["mBLeft"]    = new("ЛКМ", null, BindDevice.Mouse),
        ["mBRight"]   = new("ПКМ", null, BindDevice.Mouse),
        ["mBMiddle"]  = new("СКМ", null, BindDevice.Mouse),
        ["mB4"]       = new("Мышь 4", null, BindDevice.Mouse),
        ["mB5"]       = new("Мышь 5", null, BindDevice.Mouse),
        ["mWheelUp"]  = new("Колесо ↑", null, BindDevice.Mouse),
        ["mWheelDown"]= new("Колесо ↓", null, BindDevice.Mouse),
        ["mUp"]       = new("Мышь ↑", null, BindDevice.Mouse),
        ["mDown"]     = new("Мышь ↓", null, BindDevice.Mouse),
        ["mLeft"]     = new("Мышь ←", null, BindDevice.Mouse),
        ["mRight"]    = new("Мышь →", null, BindDevice.Mouse),
    };

    private static KeyInfo K(string label) =>
        new(label, label.Length == 1 && char.IsLetter(label[0]) ? "Key" + label
            : (label.Length == 1 && char.IsDigit(label[0]) ? "Digit" + label : label),
            BindDevice.Keyboard);

    public static string? EventLabel(string? ev) => ev switch
    {
        "hold"        => "удержание",
        "doubleclick" => "двойное",
        "click"       => "клик",
        "clickorhold" => "клик/удерж.",
        "holdbegin"   => "начало удерж.",
        _             => null
    };
}
