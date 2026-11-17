namespace DayZTweaker.Profile.Binds;

public sealed record ActionInfo(string Id, string Label, string Category, bool Core);

public static class DayZActionCatalog
{
    public static ActionInfo Resolve(string id) =>
        Map.TryGetValue(id, out var info) ? info : new ActionInfo(id, id, "Прочее", false);

    public static readonly string[] Categories =
    {
        "Движение", "Бой", "Инвентарь/Предметы", "Голос/Чат", "Обзор", "Транспорт", "Интерфейс", "Прочее"
    };

    private static ActionInfo A(string id, string label, string cat) => new(id, label, cat, true);

    private static readonly Dictionary<string, ActionInfo> Map = new(StringComparer.Ordinal)
    {
        ["UAMoveForward"]   = A("UAMoveForward", "Вперёд", "Движение"),
        ["UAMoveBack"]      = A("UAMoveBack", "Назад", "Движение"),
        ["UAMoveLeft"]      = A("UAMoveLeft", "Влево", "Движение"),
        ["UAMoveRight"]     = A("UAMoveRight", "Вправо", "Движение"),
        ["UATurbo"]         = A("UATurbo", "Бег (спринт)", "Движение"),
        ["UAWalkRunTemp"]   = A("UAWalkRunTemp", "Ходьба (удержание)", "Движение"),
        ["UAWalkRunToggle"] = A("UAWalkRunToggle", "Ходьба (переключение)", "Движение"),
        ["UAGetOver"]       = A("UAGetOver", "Перелезть / прыжок", "Движение"),
        ["UAStance"]        = A("UAStance", "Сменить стойку", "Движение"),
        ["UAProne"]         = A("UAProne", "Лёжа", "Движение"),
        ["UALeanLeft"]      = A("UALeanLeft", "Наклон влево", "Движение"),
        ["UALeanRight"]     = A("UALeanRight", "Наклон вправо", "Движение"),
        ["UAAutorunToggle"] = A("UAAutorunToggle", "Автобег", "Движение"),

        ["UAFire"]              = A("UAFire", "Огонь", "Бой"),
        ["UAADSToggle"]         = A("UAADSToggle", "Прицеливание", "Бой"),
        ["UAHoldBreath"]        = A("UAHoldBreath", "Задержать дыхание", "Бой"),
        ["UAReloadMagazine"]    = A("UAReloadMagazine", "Перезарядка", "Бой"),
        ["UAToggleWeapons"]     = A("UAToggleWeapons", "Сменить оружие", "Бой"),
        ["UAWeaponMeleeAttack"] = A("UAWeaponMeleeAttack", "Удар в ближнем бою", "Бой"),
        ["UATempRaiseWeapon"]   = A("UATempRaiseWeapon", "Поднять оружие", "Бой"),
        ["UAZeroingUp"]         = A("UAZeroingUp", "Прицел: дальше", "Бой"),
        ["UAZeroingDown"]       = A("UAZeroingDown", "Прицел: ближе", "Бой"),
        ["UAToggleAttScope"]    = A("UAToggleAttScope", "Переключить прицел", "Бой"),
        ["UAToggleBipod"]       = A("UAToggleBipod", "Сошки", "Бой"),

        ["UAGear"]       = A("UAGear", "Инвентарь", "Инвентарь/Предметы"),
        ["UAThrowitem"]  = A("UAThrowitem", "Бросить предмет", "Инвентарь/Предметы"),
        ["UADropitem"]   = A("UADropitem", "Выбросить предмет", "Инвентарь/Предметы"),
        ["UADefaultAction"] = A("UADefaultAction", "Действие", "Инвентарь/Предметы"),
        ["UAAction"]     = A("UAAction", "Взаимодействие", "Инвентарь/Предметы"),
        ["UAToggleNVG"]  = A("UAToggleNVG", "ПНВ (вкл/выкл)", "Инвентарь/Предметы"),
        ["UAToggleHeadlight"] = A("UAToggleHeadlight", "Фонарь", "Инвентарь/Предметы"),
        ["UAItem0"] = A("UAItem0", "Слот 0", "Инвентарь/Предметы"),
        ["UAItem1"] = A("UAItem1", "Слот 1", "Инвентарь/Предметы"),
        ["UAItem2"] = A("UAItem2", "Слот 2", "Инвентарь/Предметы"),
        ["UAItem3"] = A("UAItem3", "Слот 3", "Инвентарь/Предметы"),
        ["UAItem4"] = A("UAItem4", "Слот 4", "Инвентарь/Предметы"),
        ["UAItem5"] = A("UAItem5", "Слот 5", "Инвентарь/Предметы"),

        ["UAChat"]            = A("UAChat", "Чат", "Голос/Чат"),
        ["UAVoiceOverNet"]    = A("UAVoiceOverNet", "Голосовой чат (удержание)", "Голос/Чат"),
        ["UAVoiceOverNetToggle"] = A("UAVoiceOverNetToggle", "Голос (переключение)", "Голос/Чат"),
        ["UAVoiceDistanceUp"] = A("UAVoiceDistanceUp", "Дальность голоса +", "Голос/Чат"),
        ["UAVoiceDistanceDown"] = A("UAVoiceDistanceDown", "Дальность голоса −", "Голос/Чат"),

        ["UAPersonView"]       = A("UAPersonView", "Вид от 1/3 лица", "Обзор"),
        ["UALookAround"]       = A("UALookAround", "Осмотреться (Alt)", "Обзор"),
        ["UALookAroundToggle"] = A("UALookAroundToggle", "Осмотреться (переключение)", "Обзор"),
        ["UAZoomIn"]           = A("UAZoomIn", "Приблизить (зум)", "Обзор"),
        ["UAMapToggle"]        = A("UAMapToggle", "Карта", "Обзор"),

        ["UACarForward"]   = A("UACarForward", "Газ", "Транспорт"),
        ["UACarBack"]      = A("UACarBack", "Тормоз/задний", "Транспорт"),
        ["UACarLeft"]      = A("UACarLeft", "Руль влево", "Транспорт"),
        ["UACarRight"]     = A("UACarRight", "Руль вправо", "Транспорт"),
        ["UACarShiftGearUp"]   = A("UACarShiftGearUp", "Передача выше", "Транспорт"),
        ["UACarShiftGearDown"] = A("UACarShiftGearDown", "Передача ниже", "Транспорт"),
        ["UACarHorn"]      = A("UACarHorn", "Клаксон", "Транспорт"),
        ["UACarHandbrake"] = A("UACarHandbrake", "Ручник", "Транспорт"),

        ["UAUIBack"]   = A("UAUIBack", "Назад (меню)", "Интерфейс"),
        ["UAUISelect"] = A("UAUISelect", "Выбрать (меню)", "Интерфейс"),
        ["UAUIMenu"]   = A("UAUIMenu", "Меню", "Интерфейс"),
        ["UAUIQuickbarRadialOpen"] = A("UAUIQuickbarRadialOpen", "Радиальное меню", "Интерфейс"),
        ["UAUIGesturesOpen"]       = A("UAUIGesturesOpen", "Жесты", "Интерфейс"),
    };
}
