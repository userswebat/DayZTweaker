using Microsoft.Win32;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization;

public sealed record AdditionalTweak(RegistryTweakSpec Spec, WindowsTweakCatalog.TweakInfo Info,
    string EnglishName, string EnglishDescription, int MinimumBuild = 10240, bool Professional = false,
    string? Product = null);

public static class AdditionalTweakCatalog
{
    private static RegistryTweakEntry D(RegistryKey hive, string path, string name, int value) => new(hive, path, name, value, RegistryValueKind.DWord);
    private static RegistryTweakEntry D(RegistryKey hive, string path, string name, int value, int? disabledValue) =>
        new(hive, path, name, value, RegistryValueKind.DWord, disabledValue, HasDisabledValue: true);
    private const string Advanced = @"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced";
    private const string Edge = @"SOFTWARE\Policies\Microsoft\Edge";
    private static AdditionalTweak Item(OptimizationId id, string ru, string en, string description, string english,
        RegistryTweakEntry[] entries, int build = 10240, bool pro = false, string? product = null) =>
        new(new(id, entries), new(id.ToString(), ru, description, "", true), en, english, build, pro, product);

    public static IReadOnlyList<AdditionalTweak> All { get; } = new[]
    {
        Item(OptimizationId.DisableOfficeDiagnostics, "Ограничить диагностику Office", "Limit Office diagnostics",
            "Отключает клиентскую диагностику Microsoft 365 Apps. Подключённые функции могут продолжать отправлять служебные данные; нужен перезапуск Office.",
            "Disables Microsoft 365 Apps client diagnostics. Connected features may still send service data; restart Office.",
            new[]{D(Registry.CurrentUser, @"Software\Policies\Microsoft\Office\Common\ClientTelemetry", "SendTelemetry", 3)}, product:"office"),
        Item(OptimizationId.DisablePowerShellTelemetry, "Отключить телеметрию PowerShell 7", "Disable PowerShell 7 telemetry",
            "Отключает телеметрию PowerShell 7 для текущего пользователя. Нужен повторный вход в Windows; PowerShell 5.1 не затрагивается.",
            "Disables PowerShell 7 telemetry for the current user. Sign out and back in; PowerShell 5.1 is unaffected.",
            new[]{new RegistryTweakEntry(Registry.CurrentUser, "Environment", "POWERSHELL_TELEMETRY_OPTOUT", "1", RegistryValueKind.String, null, true)}, product:"powershell"),
        Item(OptimizationId.HideStartRecommendations, "Скрыть раздел рекомендаций Пуска", "Hide Start recommendations",
            "Скрывает рекомендуемые приложения и файлы в «Пуске» Windows 11. Нужен повторный вход; поддержка зависит от сборки и редакции.",
            "Hides recommended apps and files in Windows 11 Start. Sign out and back in; support depends on the Windows build and edition.",
            new[]{D(Registry.CurrentUser, @"Software\Policies\Microsoft\Windows\Explorer", "HideRecommendedSection", 1, null)}, 22621, true),
        Item(OptimizationId.DisableExplorerAds, "Убрать уведомления поставщика в Проводнике", "Hide provider notifications in Explorer",
            "Убирает предложения поставщиков синхронизации в Проводнике, например уведомления о OneDrive.",
            "Hides sync provider suggestions in File Explorer, such as OneDrive notifications.",
            new[]{D(Registry.CurrentUser, Advanced, "ShowSyncProviderNotifications", 0)}),
        Item(OptimizationId.DisableStartAccountNotifications, "Убрать уведомления аккаунта в Пуске", "Hide Start account notifications",
            "Убирает уведомления об аккаунте в меню «Пуск» Windows 11. Может потребоваться повторный вход.",
            "Hides account notifications in Windows 11 Start. Signing out and back in may be required.",
            new[]{D(Registry.CurrentUser, Advanced, "Start_AccountNotifications", 0)}, 22621),
        Item(OptimizationId.DisablePaintAI, "Отключить генеративные функции Paint", "Disable Paint generative features",
            "Отключает Cocreator, создание изображений и генеративную заливку в поддерживаемом Paint.",
            "Disables Cocreator, Image Creator and Generative Fill in supported Paint versions.",
            new[]{D(Registry.LocalMachine, @"Software\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableCocreator", 1, null),
                D(Registry.LocalMachine, @"Software\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableImageCreator", 1, null),
                D(Registry.LocalMachine, @"Software\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableGenerativeFill", 1, null)}, 26100, true, "paint"),
        Item(OptimizationId.DisableEdgeSidebar, "Отключить боковую панель Edge", "Disable Edge sidebar",
            "Скрывает боковую панель Microsoft Edge. Применяется после перезапуска браузера.",
            "Hides the Microsoft Edge sidebar. Takes effect after restarting the browser.",
            new[]{D(Registry.CurrentUser, Edge, "HubsSidebarEnabled", 0, null)}, product:"edge"),
        Item(OptimizationId.DisableEdgeAIWriting, "Отключить ИИ-письмо Edge для рабочего аккаунта", "Disable Edge AI writing for work accounts",
            "Отключает переписывание текста с ИИ в Edge для рабочих аккаунтов Microsoft Entra. Для личных аккаунтов не действует.",
            "Disables AI text rewriting in Edge for Microsoft Entra work accounts. Does not apply to personal accounts.",
            new[]{D(Registry.CurrentUser, Edge, "ComposeInlineEnabled", 0, null)}, product:"edge-work"),
        Item(OptimizationId.BlockDeviceMetadata, "Блокировать загрузку метаданных устройств", "Block device metadata downloads",
            "Запрещает Windows загружать из интернета описания и оформление устройств. Может повлиять на установку сопутствующих приложений.",
            "Prevents Windows from downloading device descriptions and artwork. May affect installation of companion apps.",
            new[]{D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\Device Metadata", "PreventDeviceMetadataFromNetwork", 1, null)}, pro:true),
        Item(OptimizationId.DisableMapUpdates, "Отключить автоматическое обновление карт", "Disable automatic map updates",
            "Отключает автоматическую загрузку и обновление офлайн-карт Windows. Уже скачанные карты сохраняются.",
            "Disables automatic downloading and updating of Windows offline maps. Existing maps are retained.",
            new[]{D(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\Maps", "AutoDownloadAndUpdateMapData", 0, null)}, pro:true, product:"maps"),
        Item(OptimizationId.HideSettingsHome, "Скрыть домашнюю страницу настроек", "Hide Settings Home",
            "Скрывает домашнюю страницу «Параметров» Windows 11. Остальные разделы настроек остаются доступны.",
            "Hides the Windows 11 Settings home page. Other settings sections remain available.",
            new[]{new RegistryTweakEntry(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer", "SettingsPageVisibility", "hide:home", RegistryValueKind.String, null, true)}, 22631, true),
    };

    public static string? Unsupported(AdditionalTweak item)
    {
        if (!OperatingSystem.IsWindowsVersionAtLeast(10, 0, item.MinimumBuild)) return "Требуется более новая сборка Windows: " + item.MinimumBuild;
        using var windows = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion");
        if (item.Spec.Id == OptimizationId.DisablePaintAI && Environment.OSVersion.Version.Build == 26100 &&
            Convert.ToInt32(windows?.GetValue("UBR") ?? 0) < 3360)
            return "Политика Paint требует Windows 11 24H2 26100.3360 или новее.";
        var edition = windows?.GetValue("EditionID")?.ToString() ?? "";
        if (item.Professional && !(edition.StartsWith("Professional") || edition.StartsWith("Enterprise") || edition.StartsWith("Education") || edition.StartsWith("IoTEnterprise")))
            return "Политика требует Windows Pro, Enterprise или Education.";
        if (item.Spec.Id == OptimizationId.HideSettingsHome)
        {
            using var key = item.Spec.Entries[0].Hive.OpenSubKey(item.Spec.Entries[0].SubKey);
            if (key?.GetValue("SettingsPageVisibility") is string existing && existing.Length > 0 && existing != "hide:home")
                return "Уже настроен другой список видимости страниц. Существующие правила сохранены.";
        }
        bool Key(string path) { using var key = Registry.LocalMachine.OpenSubKey(path); return key is not null; }
        using var office = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Office\ClickToRun\Configuration");
        var officeProducts = office?.GetValue("ProductReleaseIds")?.ToString() ?? "";
        return item.Product switch
        {
            "office" when !officeProducts.Contains("O365ProPlus", StringComparison.OrdinalIgnoreCase) => "Не обнаружен Microsoft 365 Apps for enterprise. Поддержку этой редакции Office подтвердить нельзя.",
            "powershell" when !Directory.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "PowerShell", "7")) => "PowerShell 7 не найден в стандартном каталоге.",
            "edge" when !Key(@"SOFTWARE\Microsoft\Edge") => "Microsoft Edge не обнаружен.",
            "edge-work" => "Политика действует только для Microsoft Entra. Тип аккаунта и поддержку политики нельзя достоверно подтвердить автоматически.",
            "maps" when !Key(@"SYSTEM\CurrentControlSet\Services\MapsBroker") => "Компонент офлайн-карт не установлен.",
            _ => null
        };
    }
}
