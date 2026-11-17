using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization;

public static class WindowsTweakCatalog
{
    public sealed record TweakInfo(
        string Id, string Name, string Description, string Impact, bool Implemented);

    public static IReadOnlyList<TweakInfo> All { get; } = new List<TweakInfo>
    {
        new(nameof(OptimizationId.DisableXboxGameBar),
            "Отключить Xbox Game Bar и Game DVR",
            "Отключает запись Game DVR и открытие Xbox Game Bar кнопкой контроллера.",
            "", true),

        new(nameof(OptimizationId.DisableGameDvr),
            "Отключить фоновую запись Game DVR",
            "Отключает захват игрового видео средствами Windows.",
            "", true),

        new(nameof(OptimizationId.EnableGameMode),
            "Игровой режим Windows",
            "Включает игровой режим Windows для распределения ресурсов во время игры.",
            "", true),

        new(nameof(OptimizationId.DisableVisualEffects),
            "Отключить визуальные эффекты Windows",
            "Выбирает режим быстродействия Windows с отключением визуальных эффектов интерфейса.",
            "", true),

        new(nameof(OptimizationId.DisableHags),
            "Отключить аппаратное планирование GPU (HAGS)",
            "Передаёт планирование задач видеокарты от GPU обратно Windows. Требуется перезагрузка.",
            "", true),

        new(nameof(OptimizationId.DisableMouseAcceleration),
            "Отключить акселерацию мыши",
            "Убирает зависимость скорости указателя от резкости движения мыши. Игры с прямым вводом могут не учитывать эту настройку.",
            "", true),

        new(nameof(OptimizationId.GamingResponsiveness),
            "Приоритет игр (MMCSS)",
            "Повышает приоритет игровых задач в службе планирования мультимедиа Windows (MMCSS).",
            "", true),

        new(nameof(OptimizationId.Win32PrioritySeparation),
            "Буст активного окна (Priority Separation)",
            "Меняет распределение процессорного времени в пользу активного окна.",
            "", true),

        new(nameof(OptimizationId.WindowsPowerPlan),
            "План питания «Максимальная производительность»",
            "Включает план питания высокой производительности. Может увеличить нагрев и расход энергии.",
            "", true),

        new(nameof(OptimizationId.DisableSysMain),
            "Отключить SysMain / Superfetch",
            "Останавливает службу SysMain, которая заранее загружает часто используемые приложения в память.",
            "", true),

        new(nameof(OptimizationId.DayZProcessPriority),
            "Приоритет процесса DayZ",
            "Автоматически задаёт DayZ приоритет «Выше среднего» при каждом запуске игры.",
            "", true),

        new(nameof(OptimizationId.AutoCpuAffinity),
            "Авто-привязка DayZ к ядрам (CPU affinity)",
            "Ограничивает DayZ выбранной группой ядер процессора. Привязка применяется при запуске игры.",
            "", true),

        new(nameof(OptimizationId.CpuSets),
            "CPU Sets — мягкая привязка DayZ",
            "Задаёт для DayZ предпочтительные ядра без жёсткого запрета остальных. Применяется при запуске игры.",
            "", true),

        new(nameof(OptimizationId.DisableCoreParking),
            "Отключить парковку ядер (Core Parking)",
            "Запрещает плану питания парковать ядра процессора. Может увеличить расход энергии.",
            "", true),

        new(nameof(OptimizationId.HeterogeneousScheduling),
            "Планирование P/E-ядер (гибридные CPU)",
            "Настраивает план питания на использование производительных ядер гибридного процессора.",
            "", true),

        new(nameof(OptimizationId.DisableHvci),
            "Отключить Core Isolation (HVCI)",
            "Отключает проверку целостности памяти с защитой виртуализацией. Снижает защиту ядра; требуется перезагрузка.",
            "", true),

        new(nameof(OptimizationId.DisablePcieLpm),
            "Отключить энергосбережение PCIe (ASPM)",
            "Отключает энергосбережение соединений PCIe в плане питания. Может увеличить расход энергии.",
            "", true),

        new(nameof(OptimizationId.DisableUsbSelectiveSuspend),
            "Отключить выборочную приостановку USB",
            "Запрещает плану питания временно отключать простаивающие USB-устройства.",
            "", true),

        new(nameof(OptimizationId.DisableDrtp),
            "Отключить телеметрию и Delivery Optimization",
            "Останавливает службы диагностики DiagTrack и доставки обновлений DoSvc. Может повлиять на загрузку обновлений.",
            "", true),

        new(nameof(OptimizationId.DisableNagle),
            "Отключить алгоритм Нейгла (сеть)",
            "Отключает объединение небольших TCP-пакетов и меняет частоту подтверждений. На UDP-трафик не влияет.",
            "", true),

        new(nameof(OptimizationId.DefenderExclusion),
            "Исключение DayZ в Защитнике Windows",
            "Исключает папку DayZ и открываемые игрой файлы из проверок Защитника Windows.",
            "", true),

        new(nameof(OptimizationId.SteamLaunchOptions),
            "Параметры запуска Steam",
            "Записывает в Steam параметры запуска DayZ, подобранные под процессор и память. Перезапускает Steam.",
            "", true),

        new(nameof(OptimizationId.CleanStartup),
            "Очистка автозагрузки и фоновых процессов",
            "Отключает известные обновляющие и вспомогательные программы в автозагрузке, например Adobe и Spotify.",
            "", true),

        new(nameof(OptimizationId.DisableExclusiveFullscreen),
            "Отключить полноэкранную оптимизацию (FSO)",
            "Меняет настройки Windows, отвечающие за полноэкранную оптимизацию игр.",
            "", true),

        new(nameof(OptimizationId.AutoPagefile),
            "Авто-файл подкачки",
            "Возвращает Windows автоматический выбор размера файла подкачки. Требуется перезагрузка.",
            "", true),

        new(nameof(OptimizationId.AutoGcBuffer),
            "Отключить сжатие памяти",
            "Отключает сжатие данных в оперативной памяти. Несжатые данные могут занимать больше RAM.",
            "", true),

        new(nameof(OptimizationId.DisableUnusedServices),
            "Отключить неиспользуемые службы",
            "Останавливает службы факса, удалённого реестра, демонстрационного режима магазина и офлайн-карт.",
            "", true),

        // === Сеть ===
        new(nameof(OptimizationId.TcpOptimization),
            "Оптимизация стека TCP/IP",
            "Отключает автонастройку окна приёма TCP и включает алгоритм CTCP. Меняет работу TCP-соединений.",
            "", true),

        new(nameof(OptimizationId.QosReservableBandwidth),
            "Снять резерв пропускной способности (QoS)",
            "Устанавливает лимит резервирования канала QoS в 0%. Не увеличивает скорость тарифа провайдера.",
            "", true),

        // === Приватность и телеметрия ===
        new(nameof(OptimizationId.DisableTelemetryPolicy),
            "Отключить телеметрию (политика)",
            "Задаёт минимальный уровень диагностических данных Windows. Доступный минимум зависит от редакции системы.",
            "", true),

        new(nameof(OptimizationId.DisableActivityHistory),
            "Отключить журнал действий",
            "Отключает сбор, публикацию и отправку истории действий пользователя в Windows.",
            "", true),

        new(nameof(OptimizationId.DisableLocationService),
            "Отключить службу геолокации",
            "Запрещает доступ к геолокации Windows. Определение местоположения в приложениях может перестать работать.",
            "", true),

        new(nameof(OptimizationId.DisableBackgroundApps),
            "Отключить фоновые приложения",
            "Запрещает фоновую работу приложений Microsoft Store. Может задержать их уведомления и обновление данных.",
            "", true),

        new(nameof(OptimizationId.DisableTipsSuggestions),
            "Отключить советы и предложения Windows",
            "Убирает подсказки, рекламные предложения и автоустановку рекомендованных приложений.",
            "", true),

        new(nameof(OptimizationId.DisableAdvertisingId),
            "Отключить рекламный идентификатор",
            "Запрещает приложениям использовать рекламный идентификатор Windows для персонализации рекламы.",
            "", true),

        new(nameof(OptimizationId.DisableTailoredExperiences),
            "Отключить персонализацию на основе диагностики",
            "Запрещает Windows подбирать советы и рекламу по диагностическим данным пользователя.",
            "", true),

        new(nameof(OptimizationId.DisableWindowsErrorReporting),
            "Отключить отчёты об ошибках Windows (WER)",
            "Отключает создание и отправку отчётов о сбоях средствами Windows Error Reporting.",
            "", true),

        new(nameof(OptimizationId.DisableCeip),
            "Отключить улучшение качества ПО (CEIP)",
            "Отключает участие в программе Microsoft по сбору данных об использовании Windows.",
            "", true),

        new(nameof(OptimizationId.DisableCompatAppraiser),
            "Отключить оценку совместимости",
            "Отключает сбор сведений об установленных приложениях для оценки их совместимости.",
            "", true),

        new(nameof(OptimizationId.DisableFeedback),
            "Отключить запросы обратной связи",
            "Убирает уведомления Windows с просьбой оценить систему и отправить отзыв.",
            "", true),

        new(nameof(OptimizationId.DisableWebSearchInStart),
            "Отключить результаты из интернета в Поиске",
            "Убирает результаты Bing и интернет-подсказки из поиска Windows. Локальные файлы и приложения остаются в поиске.",
            "", true),

        new(nameof(OptimizationId.DisableCloudContent),
            "Отключить рекламный контент Windows",
            "Отключает рекламные рекомендации и предложения приложений, загружаемые Windows из облака.",
            "", true),

        new(nameof(OptimizationId.DisableInputCollection),
            "Отключить сбор ввода (текст и рукопись)",
            "Запрещает сбор образцов набираемого текста и рукописного ввода для персонализации распознавания.",
            "", true),

        new(nameof(OptimizationId.DisableOnlineSpeech),
            "Отключить облачное распознавание речи",
            "Отключает распознавание речи через серверы Microsoft. Голосовой ввод, которому нужно облако, станет недоступен.",
            "", true),

        // === Система и питание ===
        new(nameof(OptimizationId.DisableHibernation),
            "Отключить гибернацию",
            "Отключает гибернацию и быстрый запуск, удаляет hiberfil.sys. Требуется перезагрузка.",
            "", true),

        new(nameof(OptimizationId.DisablePowerThrottling),
            "Отключить Power Throttling",
            "Отключает ограничение частоты процессора для фоновых процессов.",
            "", true),

        new(nameof(OptimizationId.DisableStorageSense),
            "Отключить Контроль памяти (Storage Sense)",
            "Отключает автоматическую очистку диска функцией «Контроль памяти». Временные файлы придётся удалять вручную.",
            "", true),

        new(nameof(OptimizationId.DisableDeliveryOptP2P),
            "Запретить раздачу обновлений с ПК (P2P)",
            "Запрещает получать и раздавать обновления через другие ПК. Загрузка с серверов Microsoft сохраняется.",
            "", true),

        // === Службы ===
        new(nameof(OptimizationId.DisableXboxServices),
            "Отключить службы Xbox Live",
            "Останавливает службы входа, сохранений, сети Xbox Live и аксессуаров Xbox. Может нарушить работу игр и устройств Xbox.",
            "", true),

        new(nameof(OptimizationId.DisableWindowsSearch),
            "Отключить индексирование (Windows Search)",
            "Останавливает индексирование файлов службой Windows Search. Поиск файлов и их содержимого может стать медленнее.",
            "", true),

        new(nameof(OptimizationId.DisableSensorServices),
            "Отключить службы датчиков",
            "Останавливает службы датчиков. Может отключить автоповорот экрана и автоматическую яркость.",
            "", true),

        new(nameof(OptimizationId.DisableBiometrics),
            "Отключить биометрическую службу",
            "Останавливает службу биометрии Windows. Вход по отпечатку пальца и распознаванию лица станет недоступен.",
            "", true),

        // === Проводник и безопасность ===
        new(nameof(OptimizationId.ExplorerThisPc),
            "Проводник: открывать «Этот компьютер»",
            "Открывает Проводник на странице «Этот компьютер» и скрывает недавние файлы и часто используемые папки.",
            "", true),

        new(nameof(OptimizationId.DisableRemoteDesktop),
            "Отключить удалённый рабочий стол",
            "Запрещает входящие подключения к этому компьютеру через удалённый рабочий стол Windows (RDP).",
            "", true),
    }.Concat(AdditionalTweakCatalog.All.Select(x => x.Info)).Append(new TweakInfo(
        nameof(OptimizationId.DataUsageOnDemand), "Учёт использования данных по требованию",
        "Переводит службу учёта трафика на запуск по требованию, не останавливая её. Статистика трафика может обновляться иначе.",
        "", true)).ToArray();
}
