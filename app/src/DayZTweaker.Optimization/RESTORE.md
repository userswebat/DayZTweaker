# Выключение регистровых твиков без исходного снимка

`canRestore` в JsBridge теперь берётся из `IOptimization.CanRestoreAsync`:
для обычных оптимизаций это наличие снимка; для регистровых — наличие снимка
или явно заданный способ выключения **каждого** значения.
`DisabledValue` вместе с `HasDisabledValue=true` означает запись указанного
значения; явный `null` — удаление только значения, без удаления раздела.
При `HasDisabledValue=false` резервный способ выключения отсутствует.

Если снимок есть, восстанавливаются только сохранённые значения. Результат
содержит фактическое состояние: восстановленный исходник может быть `Applied`
или `PartiallyApplied`. При частичном снимке недостающие исходники не выдумываются.
Снимки удаляются после восстановления всех сохранённых значений и запроса состояния.

Если снимка нет, перед первой записью сохраняются **все** текущие значения через
`SaveIfAbsentAsync`. Затем выполняется выключение. Снимок остаётся: следующий
`RestoreAsync` (в том числе через «Восстановить всё») отменяет это выключение,
а `ApplyAsync` не перезаписывает сохранённый исходник. Без снимка и полного
off-способа возвращаются `Success=false` и фактическое состояние без записей.
Файл снимка с содержимым `null` блокирует резервное выключение.

Возврат в стандартное состояние не является восстановлением неизвестных
исторических настроек. Удаление политики означает «Не задано»: эффективное
поведение всё ещё зависит от других политик, настроек, редакции и версии ОС.
Для GuardedRegistryOptimization резервное выключение требует прежней проверки
применимости; сохранённый исходник можно восстановить и после смены ОС/продукта.

## Явные off-способы: 18 твиков

`Удалить` во всей таблице означает `DisabledValue=null, HasDisabledValue=true`.
Ветка реестра и тип сохраняют определения соответствующего каталога.

| ID | Действие без снимка |
|---|---|
| EnableGameMode | `AutoGameModeEnabled=0` (DWORD) |
| QosReservableBandwidth | Удалить `NonBestEffortLimit` |
| DisableTelemetryPolicy | Удалить `AllowTelemetry` |
| DisableActivityHistory | Удалить `EnableActivityFeed`, `PublishUserActivities`, `UploadUserActivities` |
| DisableWindowsErrorReporting | Обычный `Windows Error Reporting\Disabled=0` (DWORD); удалить политический `Policies\Microsoft\Windows\Windows Error Reporting\Disabled` |
| DisableCeip | Удалить `CEIPEnable` |
| DisableCompatAppraiser | Удалить `AITEnable`, `DisableInventory` |
| DisableCloudContent | Удалить `DisableWindowsConsumerFeatures`, `DisableSoftLanding` |
| DisableStorageSense | Удалить `AllowStorageSenseGlobal` |
| DisableDeliveryOptP2P | Удалить `DODownloadMode` |
| DisablePowerShellTelemetry | Удалить пользовательскую `Environment\POWERSHELL_TELEMETRY_OPTOUT` (строка) |
| HideStartRecommendations | Удалить `HideRecommendedSection` |
| DisablePaintAI | Удалить `DisableCocreator`, `DisableImageCreator`, `DisableGenerativeFill` |
| DisableEdgeSidebar | Удалить `HubsSidebarEnabled` |
| DisableEdgeAIWriting | Удалить `ComposeInlineEnabled`; без снимка остаётся недоступен, пока существующая проверка Entra возвращает Unsupported |
| BlockDeviceMetadata | Удалить `PreventDeviceMetadataFromNetwork` |
| DisableMapUpdates | Удалить `AutoDownloadAndUpdateMapData` |
| HideSettingsHome | Удалить `SettingsPageVisibility` (строка); существующая защита другого списка страниц сохранена |

В текущем каталоге Game Mode управляется `AutoGameModeEnabled`, а не
`AllowAutoGameMode`. Применяемое значение и существующий формат снимка `v0`
сохранены; изменился только доступный способ выключения.

Основания для выбранных действий:

- [Microsoft: Windows 11 settings, Game Mode](https://learn.microsoft.com/en-us/windows/apps/develop/settings/settings-windows-11#gaming-game-bar-game-mode-gaming-shortcuts) — текущий параметр `AutoGameModeEnabled`.
- [Microsoft: WER settings](https://learn.microsoft.com/en-us/windows/win32/wer/wer-settings) — обычный `Disabled=0` включает WER и является стандартным значением.
- [Microsoft: ErrorReporting policy](https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-errorreporting#disablewindowserrorreporting) — отмена политики возвращает управление другим политикам/пользовательским настройкам.
- Политические значения дополнительно сверены с установленными определениями Microsoft в `C:\Windows\PolicyDefinitions`: `QOS.admx` (`QosNonBestEffortLimit`), `DataCollection.admx` (`AllowTelemetry`), `OSPolicy.admx` (три политики активности), `ErrorReporting.admx` (`WerDisable_2`), `ICM.admx` (`CEIPEnable`), `AppCompat.admx` (AIT/Inventory), `CloudContent.admx` (ConsumerFeatures/SoftLanding), `StorageSense.admx`, `StartMenu.admx`, `WindowsCopilot.admx` (Paint), `DeviceSetup.admx`, `WinMaps.admx`, `ControlPanel.admx` (`SettingsPageVisibility`). Удаление снимает именно каталоговое переопределение политики, не принуждая другой opt-in.
- [Microsoft: Delivery Optimization](https://learn.microsoft.com/en-us/windows/deployment/do/waas-delivery-optimization-reference) — снятие переопределения Download Mode; общий стандарт — LAN, фактические настройки могут отличаться.
- [Microsoft: PowerShell telemetry](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_telemetry) — удаляется только пользовательское переопределение opt-out; переменная машины и другие настройки не затрагиваются, нужен новый сеанс.
- [Microsoft: Edge sidebar](https://learn.microsoft.com/en-us/troubleshoot/microsoft-edge/experience/copilot-icon-missing-sidebar) и [ComposeInlineEnabled](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/ComposeInlineEnabled) — снятие соответствующей принудительной политики.

## Без off-способа: 22 твика

Все перечисленные твики по-прежнему восстанавливаются при наличии снимка.
Отсутствие способа означает консервативный отказ от неподтверждённого общего default,
а не невозможность настроить соответствующую функцию вручную.

| ID | Причина |
|---|---|
| DisableXboxGameBar | Не подтверждён единый безопасный default для обоих `GameDVR_Enabled`/`UseNexusForGameBarEnabled` на всех поддерживаемых версиях |
| DisableGameDvr | Не подтверждён универсальный default пользовательского `AppCaptureEnabled` |
| DisableVisualEffects | Не подтверждён полный эффект возврата одного `VisualFXSetting` без исходных пользовательских настроек |
| DisableExclusiveFullscreen | Четыре взаимосвязанных GameDVR/FSE-параметра, нет подтверждённого полного набора default |
| DisableHvci | Включение HVCI зависит от совместимости драйверов, оборудования и политики безопасности |
| DisableMouseAcceleration | Нет подтверждённого универсального набора трёх исходных параметров мыши |
| GamingResponsiveness | Нет подтверждённого полного набора default для всех пяти параметров MMCSS Games |
| Win32PrioritySeparation | Нельзя достоверно выбрать общий исходный режим планировщика |
| DisableLocationService | Нельзя автоматически назначать неизвестное исходное согласие на геолокацию |
| DisableBackgroundApps | Не подтверждён безопасный off для `GlobalUserDisabled` вместе с политикой фоновой работы |
| DisableTipsSuggestions | Нет подтверждённого полного набора default всех четырёх ContentDeliveryManager-параметров |
| DisableAdvertisingId | Нет подтверждённого общего off для пользовательского рекламного ID вместе с политикой |
| DisableTailoredExperiences | Неизвестно исходное пользовательское согласие; каталог также использует машинную ветку для политики, документированной как пользовательская |
| DisableFeedback | Нет подтверждённого полного off для пользовательского `NumberOfSIUFInPeriod` вместе с политикой |
| DisableWebSearchInStart | Версионная зависимость `BingSearchEnabled`; полного подтверждённого off для набора нет |
| DisableInputCollection | Не назначать неизвестное исходное согласие `AcceptedPrivacyPolicy` и параметры сбора ввода |
| DisableOnlineSpeech | Не назначать неизвестное исходное согласие `HasAccepted` |
| ExplorerThisPc | Нет подтверждённого общего набора default `LaunchTo`, `ShowRecent`, `ShowFrequent` |
| DisableRemoteDesktop | Обратное `fDenyTSConnections=0` разрешает удалённые подключения; без исходника общий безопасный default не задан |
| DisableOfficeDiagnostics | Не подтверждён default конкретного варианта ClientTelemetry/редакции Microsoft 365 Apps |
| DisableExplorerAds | Не подтверждён общий default пользовательского `ShowSyncProviderNotifications` |
| DisableStartAccountNotifications | Не подтверждён общий default `Start_AccountNotifications` на всех поддерживаемых сборках |

Другие типы (службы, TCP, питание, процессы, Steam и т. д.) не получили новых
обратных действий: добавлен только `CanRestoreAsync`, проверяющий наличие снимка.

## Файлы этой задачи

- `app/src/DayZTweaker.Core/Optimization/IOptimization.cs`
- `app/src/DayZTweaker.App/Bridge/JsBridge.Optimizations.cs`
- `app/src/DayZTweaker.Optimization/AdditionalTweakCatalog.cs`
- `app/src/DayZTweaker.Optimization/Optimizations/RegistryTweakCatalog.cs`
- `app/src/DayZTweaker.Optimization/Optimizations/RegistryTweak.cs`
- `app/src/DayZTweaker.Optimization/Optimizations/TypedRegistryTweak.cs`
- `app/src/DayZTweaker.Optimization/Optimizations/RegistryTweakRestoration.cs` (новый)
- `app/src/DayZTweaker.Optimization/Optimizations/GuardedRegistryOptimization.cs`
- В `app/src/DayZTweaker.Optimization/Optimizations/` только метод доступности добавлен в: `AutoCpuAffinityOptimization.cs`, `AutoPagefileOptimization.cs`, `CleanStartupOptimization.cs`, `CpuSetsOptimization.cs`, `DataUsageDemandOptimization.cs`, `DefenderExclusionOptimization.cs`, `DisableHagsOptimization.cs`, `DisableNagleOptimization.cs`, `MemoryCompressionOptimization.cs`, `PowerCfgValueOptimization.cs`, `PowerPlanOptimization.cs`, `ProcessPriorityOptimization.cs`, `ServiceStartupOptimization.cs`, `SteamLaunchOptionsOptimization.cs`, `TcpOptimization.cs`.
- `app/tests/DayZTweaker.Tests/RegistryTweakRollbackTests.cs`
- `app/tests/DayZTweaker.Tests/RestoreAvailabilityTests.cs`
- `app/tests/DayZTweaker.Tests/RegistryTweakDisableCatalogTests.cs` (новый)
- `app/src/DayZTweaker.Optimization/RESTORE.md` (этот документ)

Существующие чужие изменения, включая `wwwroot`, `WindowsTweakCatalog.cs`,
`board.md` и `journal.md`, сохранены. В этой задаче они не редактировались.

## Проверки

До исправления воспроизведение отсутствующего off-состояния: оба варианта
`Restore_without_snapshot_or_disabled_value_does_not_claim_to_disable` упали
на ложном `Success=true`.

Новые тесты используют уникальные `HKCU\Software\DayZTweakerTests\<GUID>` с
удалением после теста и временные каталоги снимков. Проверяются выключение
записью/удалением, неизменяемость исходника, восстановление после перезапуска,
приоритет снимка, частичные снимки, отказ записи снимка, сохранение снимков
при ошибке восстановления, null-снимок, неполный off-набор и проверки применимости.
Все 40 каталожных наборов проверяются на перенаправленных тестовых ключах.

Реальные твики и системные команды оптимизации не применялись. Проверка
реального эффекта политик Windows и перезагрузка в эту задачу не входят.

Результаты проверки (16.11.2026):

- `dotnet test app/tests/DayZTweaker.Tests/DayZTweaker.Tests.csproj -c Debug` — 248 пройдено, 0 ошибок, 0 пропусков.
- `node --test app/tests/frontend/*.test.cjs` — 147 пройдено, 0 ошибок, 0 пропусков.
- `dotnet build app/DayZTweaker.slnx -c Debug` — восстановление пакетов заблокировано запретом чтения пользовательского `C:\Users\kaje\AppData\Roaming\NuGet\NuGet.Config`.
- `dotnet build app/DayZTweaker.slnx -c Debug --no-restore` первоначально прошёл без ошибок/предупреждений; при финальном повторе копирование обновлённой Optimization.dll заблокировало работающее приложение (MSB3021/MSB3027).
- Финальная сборка `dotnet build app/DayZTweaker.slnx -c Debug --no-restore -p:OutDir="C:\Users\kaje\Desktop\Project DT\app\tests\DayZTweaker.Tests\TestResults\registry-disable-build\"` — успешно, 0 ошибок, 0 предупреждений. Использованы уже восстановленные зависимости; работающее приложение не останавливалось.
- `git diff --check` в изменённой области — ошибок пробелов нет.

Независимый агент ревью не запустился из-за ошибки инструмента
`failed to load model context / no rollout found`. Ревью кода выполнено главным агентом.
