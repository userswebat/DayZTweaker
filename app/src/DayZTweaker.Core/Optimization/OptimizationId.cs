namespace DayZTweaker.Core.Optimization;

public enum OptimizationId
{
    DisableHags,
    EnableGameMode,
    DisableExclusiveFullscreen,
    AutoCpuAffinity,
    AutoPagefile,
    WindowsPowerPlan,
    DisablePcieLpm,
    DisableUnusedServices,
    DisableHvci,
    DisableDrtp,
    DisableXboxGameBar,
    AutoGcBuffer,
    DisableGameDvr,
    DisableVisualEffects,
    DisableSysMain,
    DayZProcessPriority,
    CleanStartup,
    CpuSets,
    DisableCoreParking,
    HeterogeneousScheduling,
    DisableUsbSelectiveSuspend,
    DisableMouseAcceleration,
    GamingResponsiveness,
    Win32PrioritySeparation,
    DisableNagle,
    DefenderExclusion,
    SteamLaunchOptions,

    // --- Сеть ---
    TcpOptimization,
    QosReservableBandwidth,

    // --- Приватность и телеметрия ---
    DisableTelemetryPolicy,
    DisableActivityHistory,
    DisableLocationService,
    DisableBackgroundApps,
    DisableTipsSuggestions,
    DisableAdvertisingId,
    DisableTailoredExperiences,
    DisableWindowsErrorReporting,
    DisableCeip,
    DisableCompatAppraiser,
    DisableFeedback,
    DisableWebSearchInStart,
    DisableCloudContent,
    DisableInputCollection,
    DisableOnlineSpeech,

    // --- Система и питание ---
    DisableStorageSense,
    DisableDeliveryOptP2P,

    // --- Службы ---
    DisableXboxServices,
    DisableWindowsSearch,
    DisableSensorServices,
    DisableBiometrics,

    // --- Проводник и безопасность ---
    ExplorerThisPc,
    DisableRemoteDesktop,

    // Optional additions; append to preserve persisted numeric identifiers.
    DisableOfficeDiagnostics,
    DisablePowerShellTelemetry,
    HideStartRecommendations,
    DisableExplorerAds,
    DisableStartAccountNotifications,
    DisablePaintAI,
    DisableEdgeSidebar,
    DisableEdgeAIWriting,
    BlockDeviceMetadata,
    DisableMapUpdates,
    HideSettingsHome,
    DataUsageOnDemand,
    NetworkDns,
    DisableHibernation,
    DisablePowerThrottling,
}
