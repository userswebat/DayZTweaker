using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

public sealed record RegistryTweakEntry(
    RegistryKey Hive, string SubKey, string Name, object Value, RegistryValueKind Kind,
    object? DisabledValue = null, bool HasDisabledValue = false);

public sealed record RegistryTweakSpec(OptimizationId Id, IReadOnlyList<RegistryTweakEntry> Entries);

public static class RegistryTweakCatalog
{
    private const string SysProfile =
        @"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile";

    private static RegistryTweakEntry D(RegistryKey hive, string sub, string name, int value) =>
        new(hive, sub, name, value, RegistryValueKind.DWord);
    // An explicitly supplied null removes the value (Not Configured); omission disables no fallback.
    private static RegistryTweakEntry D(RegistryKey hive, string sub, string name, int value, int? disabledValue) =>
        new(hive, sub, name, value, RegistryValueKind.DWord, disabledValue, HasDisabledValue: true);
    private static RegistryTweakEntry S(RegistryKey hive, string sub, string name, string value) =>
        new(hive, sub, name, value, RegistryValueKind.String);

    public static readonly IReadOnlyList<RegistryTweakSpec> All = new List<RegistryTweakSpec>
    {
        new(OptimizationId.DisableXboxGameBar, new[]
        {
            // Выключение твика = вернуть функции (off-значение 1 — включённое состояние по умолчанию Windows).
            D(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_Enabled", 0, 1),
            D(Registry.CurrentUser, @"Software\Microsoft\GameBar", "UseNexusForGameBarEnabled", 0, 1),
        }),

        new(OptimizationId.DisableGameDvr, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\GameDVR", "AppCaptureEnabled", 0, 1),
        }),

        new(OptimizationId.EnableGameMode, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\GameBar", "AutoGameModeEnabled", 1, 0),
        }),

        new(OptimizationId.DisableVisualEffects, new[]
        {
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects", "VisualFXSetting", 2),
        }),

        // Отключить полноэкранную оптимизацию / эксклюзивный полноэкранный режим для игр.
        new(OptimizationId.DisableExclusiveFullscreen, new[]
        {
            D(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_FSEBehaviorMode", 2),
            D(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_HonorUserFSEBehaviorMode", 1),
            D(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_DXGIHonorFSEWindowsCompatible", 1),
            D(Registry.CurrentUser, @"System\GameConfigStore", "GameDVR_EFSEFeatureFlags", 0),
        }),

        new(OptimizationId.DisableHvci, new[]
        {
            D(Registry.LocalMachine,
                @"SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity", "Enabled", 0),
        }),

        new(OptimizationId.DisableMouseAcceleration, new[]
        {
            S(Registry.CurrentUser, @"Control Panel\Mouse", "MouseSpeed", "0"),
            S(Registry.CurrentUser, @"Control Panel\Mouse", "MouseThreshold1", "0"),
            S(Registry.CurrentUser, @"Control Panel\Mouse", "MouseThreshold2", "0"),
        }),

        new(OptimizationId.GamingResponsiveness, new[]
        {
            D(Registry.LocalMachine, SysProfile, "SystemResponsiveness", 0),
            D(Registry.LocalMachine, SysProfile + @"\Tasks\Games", "GPU Priority", 8),
            D(Registry.LocalMachine, SysProfile + @"\Tasks\Games", "Priority", 6),
            S(Registry.LocalMachine, SysProfile + @"\Tasks\Games", "Scheduling Category", "High"),
            S(Registry.LocalMachine, SysProfile + @"\Tasks\Games", "SFIO Priority", "High"),
        }),

        new(OptimizationId.Win32PrioritySeparation, new[]
        {
            D(Registry.LocalMachine,
                @"SYSTEM\CurrentControlSet\Control\PriorityControl", "Win32PrioritySeparation", 0x26),
        }),

        // === Сеть ===
        // QoS: «Ограничить резервируемую пропускную способность» = 0%
        new(OptimizationId.QosReservableBandwidth, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\Psched", "NonBestEffortLimit", 0, null),
        }),

        // === Приватность и телеметрия ===
        // Телеметрия: минимальный (Security) уровень сбора данных
        new(OptimizationId.DisableTelemetryPolicy, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\DataCollection", "AllowTelemetry", 0, null),
        }),

        // Журнал действий (Activity History)
        new(OptimizationId.DisableActivityHistory, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\System", "EnableActivityFeed", 0, null),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\System", "PublishUserActivities", 0, null),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\System", "UploadUserActivities", 0, null),
        }),

        // Служба определения местоположения
        new(OptimizationId.DisableLocationService, new[]
        {
            S(Registry.LocalMachine,
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location",
                "Value", "Deny"),
        }),

        // Фоновая работа приложений
        new(OptimizationId.DisableBackgroundApps, new[]
        {
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications", "GlobalUserDisabled", 1),
            D(Registry.LocalMachine,
                @"SOFTWARE\Policies\Microsoft\Windows\AppPrivacy", "LetAppsRunInBackground", 2),
        }),

        // Советы, подсказки и предложения Windows
        new(OptimizationId.DisableTipsSuggestions, new[]
        {
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SubscribedContent-338389Enabled", 0),
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SubscribedContent-338388Enabled", 0),
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SystemPaneSuggestionsEnabled", 0),
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SilentInstalledAppsEnabled", 0),
        }),

        // Рекламный идентификатор
        new(OptimizationId.DisableAdvertisingId, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\AdvertisingInfo", "Enabled", 0),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\AdvertisingInfo", "DisabledByGroupPolicy", 1),
        }),

        // Персонализация на основе диагностических данных (Tailored Experiences)
        new(OptimizationId.DisableTailoredExperiences, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\Privacy", "TailoredExperiencesWithDiagnosticDataEnabled", 0),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\CloudContent", "DisableTailoredExperiencesWithDiagnosticData", 1),
        }),

        // Отчёты об ошибках Windows (WER)
        new(OptimizationId.DisableWindowsErrorReporting, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows\Windows Error Reporting", "Disabled", 1, 0),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\Windows Error Reporting", "Disabled", 1, null),
        }),

        // Программа улучшения качества ПО (CEIP)
        new(OptimizationId.DisableCeip, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\SQMClient\Windows", "CEIPEnable", 0, null),
        }),

        // Оценка совместимости приложений (Compatibility Appraiser / Inventory)
        new(OptimizationId.DisableCompatAppraiser, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\AppCompat", "AITEnable", 0, null),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\AppCompat", "DisableInventory", 1, null),
        }),

        // Запросы обратной связи Windows
        new(OptimizationId.DisableFeedback, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Siuf\Rules", "NumberOfSIUFInPeriod", 0),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\DataCollection", "DoNotShowFeedbackNotifications", 1),
        }),

        // Результаты из интернета в Поиске (Bing / web suggestions)
        new(OptimizationId.DisableWebSearchInStart, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Windows\CurrentVersion\Search", "BingSearchEnabled", 0),
            D(Registry.CurrentUser, @"Software\Policies\Microsoft\Windows\Explorer", "DisableSearchBoxSuggestions", 1),
        }),

        // Рекламный и «облачный» контент Windows (Consumer Features, Spotlight suggestions)
        new(OptimizationId.DisableCloudContent, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\CloudContent", "DisableWindowsConsumerFeatures", 1, null),
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\CloudContent", "DisableSoftLanding", 1, null),
        }),

        // Сбор рукописного и текстового ввода
        new(OptimizationId.DisableInputCollection, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\InputPersonalization", "RestrictImplicitTextCollection", 1),
            D(Registry.CurrentUser, @"Software\Microsoft\InputPersonalization", "RestrictImplicitInkCollection", 1),
            D(Registry.CurrentUser, @"Software\Microsoft\Personalization\Settings", "AcceptedPrivacyPolicy", 0),
        }),

        // Облачное распознавание речи
        new(OptimizationId.DisableOnlineSpeech, new[]
        {
            D(Registry.CurrentUser, @"Software\Microsoft\Speech_OneCore\Settings\OnlineSpeechPrivacy", "HasAccepted", 0),
        }),

        // === Система и питание ===
        new(OptimizationId.DisablePowerThrottling, new[]
        {
            D(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\Power\PowerThrottling", "PowerThrottlingOff", 1, 0),
        }),

        // Контроль памяти (Storage Sense)
        new(OptimizationId.DisableStorageSense, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\StorageSense", "AllowStorageSenseGlobal", 0, null),
        }),

        // Оптимизация доставки: запрет загрузки с других компьютеров
        new(OptimizationId.DisableDeliveryOptP2P, new[]
        {
            D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization", "DODownloadMode", 0, null),
        }),

        // === Проводник и безопасность ===
        // Проводник открывается в «Этот компьютер», без недавних/частых файлов
        new(OptimizationId.ExplorerThisPc, new[]
        {
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", "LaunchTo", 1),
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\Explorer", "ShowRecent", 0),
            D(Registry.CurrentUser,
                @"Software\Microsoft\Windows\CurrentVersion\Explorer", "ShowFrequent", 0),
        }),

        // Удалённый рабочий стол: запретить подключения к этому компьютеру
        new(OptimizationId.DisableRemoteDesktop, new[]
        {
            D(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\Terminal Server", "fDenyTSConnections", 1),
        }),
    };

    public static IOptimization Build(RegistryTweakSpec spec, ISnapshotStore snap)
    {
        if (spec.Entries.All(e => e.Kind == RegistryValueKind.DWord))
            return new RegistryTweak(spec.Id, snap,
                spec.Entries.Select(e =>
                    new RegistryTweakValue(e.Hive, e.SubKey, e.Name, Convert.ToInt32(e.Value),
                        e.DisabledValue is null ? null : Convert.ToInt32(e.DisabledValue), e.HasDisabledValue)).ToArray());

        return new TypedRegistryTweak(spec.Id, snap,
            spec.Entries.Select(e =>
                new TypedRegistryValue(e.Hive, e.SubKey, e.Name, e.Value, e.Kind,
                    e.DisabledValue, e.HasDisabledValue)).ToArray());
    }
}
