namespace DayZTweaker.Profile.Binds;

public static class VanillaBinds
{
    public static readonly IReadOnlyDictionary<string, string[]> Defaults =
        new Dictionary<string, string[]>(StringComparer.Ordinal)
    {
        ["UAMoveForward"]   = new[] { "kW" },
        ["UAMoveBack"]      = new[] { "kS" },
        ["UAMoveLeft"]      = new[] { "kA" },
        ["UAMoveRight"]     = new[] { "kD" },
        ["UATurbo"]         = new[] { "kLShift" },
        ["UAWalkRunToggle"] = new[] { "kLControl" },
        ["UAGetOver"]       = new[] { "kSpace" },
        ["UAStance"]        = new[] { "kC" },
        ["UALeanLeft"]      = new[] { "kQ" },
        ["UALeanRight"]     = new[] { "kE" },

        ["UAFire"]           = new[] { "mBLeft" },
        ["UAADSToggle"]      = new[] { "mBRight" },
        ["UAReloadMagazine"] = new[] { "kR" },
        ["UAZeroingUp"]      = new[] { "kPrior" },
        ["UAZeroingDown"]    = new[] { "kNext" },

        ["UAGear"]          = new[] { "kTab" },
        ["UADefaultAction"] = new[] { "kF" },
        ["UAToggleHeadlight"] = new[] { "kL" },
        ["UAItem1"] = new[] { "k1" },
        ["UAItem2"] = new[] { "k2" },
        ["UAItem3"] = new[] { "k3" },
        ["UAItem4"] = new[] { "k4" },
        ["UAItem5"] = new[] { "k5" },
        ["UAItem0"] = new[] { "k0" },

        ["UALookAround"] = new[] { "kLMenu" },
        ["UAMapToggle"]  = new[] { "kM" },
        ["UAUIBack"]     = new[] { "kEscape" },

        ["UACarForward"]   = new[] { "kW" },
        ["UACarBack"]      = new[] { "kS" },
        ["UACarLeft"]      = new[] { "kA" },
        ["UACarRight"]     = new[] { "kD" },
        ["UACarHandbrake"] = new[] { "kSpace" },
    };
}
