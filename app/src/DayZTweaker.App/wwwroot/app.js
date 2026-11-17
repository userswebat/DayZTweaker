window.addEventListener('wheel', e=>{ if(e.ctrlKey) e.preventDefault(); }, {passive:false, capture:true});
window.addEventListener('keydown', e=>{ if(!(e.ctrlKey||e.metaKey)) return;
  const zoomKeys=['+','-','=','0'], zoomCodes=['Equal','Minus','Digit0','NumpadAdd','NumpadSubtract','Numpad0'];
  if(zoomKeys.includes(e.key) || zoomCodes.includes(e.code)) e.preventDefault(); }, {passive:false, capture:true});
window.addEventListener('gesturestart', e=>e.preventDefault());
const INFO_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>';
// Локализация: короткие ссылки на I18N.
const I18N=window.I18N;
const t=(k)=>I18N.t(k);
const bridge=window.chrome?.webview?.hostObjects?.bridge;
async function call(m,...a){
  if(bridge){const r=JSON.parse(await bridge[m](...a)); if(!r.ok) throw new Error(I18N.logText(r.error)); return r.data;}
  return offline(m,a);
}
async function offline(m,a){
  // Demo only: these results do not measure or change the user's system.
  if(m==='freeMemory')return {demo:true,freedBytes:268435456,availableBeforeBytes:6442450944,availableAfterBytes:6710886400,trimmedProcesses:a[0]?2:0,skipped:[],errors:[]};
  if(m==='executeReviewedCleanup')return {demo:true,deletedBytes:1048576,deletedFiles:1,skippedFiles:0,errors:[]};
  if(m==='getResourceInspection')return {capturedAt:new Date().toISOString(),totalBytes:21474836480,availableBytes:6442450944,observedProcesses:4,unreadableProcesses:0,processes:[{id:18500,name:'DayZ_x64',workingSetBytes:394264576,privateBytes:524288000,cpuPercent:10.1,systemLocation:false,priority:'AboveNormal',path:'C:\\Steam\\steamapps\\common\\DayZ\\DayZ_x64.exe',isGame:true,canControl:true},{id:101,name:'Demo browser',workingSetBytes:1073741824,privateBytes:1395864371,cpuPercent:3.2,systemLocation:false,priority:'Normal',path:'C:\\Program Files\\Demo\\browser.exe',isGame:false,canControl:true},{id:102,name:'Discord',workingSetBytes:382730240,privateBytes:420000000,cpuPercent:3.8,systemLocation:false,priority:'Normal',path:'C:\\Users\\Demo\\Discord\\Discord.exe',isGame:false,canControl:true},{id:4,name:'Demo system',workingSetBytes:268435456,privateBytes:134217728,cpuPercent:null,systemLocation:true,priority:'Normal',path:null,isGame:false,canControl:false}]};
  if(m==='setProcessPriority')return {ok:true,pid:a[0],priority:a[1]};
  if(m==='endProcess')return {ok:true,pid:a[0]};
  if(m==='openProcessLocation')return {ok:true,path:'C:\\Demo\\app.exe'};
  if(m==='gameFocus')return {gameFound:true,gameName:'DayZ_x64',prioritySet:true,priority:'AboveNormal',freedBytes:734003200,trimmedProcesses:5,skipped:[],errors:[]};
  if(m==='getNetworkAdapters')return [{id:'00000000-0000-0000-0000-000000000001',name:'Demo adapter',description:'Demonstration Ethernet adapter',status:'Up',addresses:['192.0.2.2'],gateways:['192.0.2.1'],dnsServers:['192.0.2.1'],ipv4Configuration:{automatic:true,servers:[]},canRestore:false}];
  if(m==='benchmarkDns')return [{id:'cloudflare',name:'Cloudflare',servers:['1.1.1.1','1.0.0.1'],medianMs:12.1,successful:3,attempted:3},{id:'quad9',name:'Quad9',servers:['9.9.9.9','149.112.112.112'],medianMs:18.4,successful:3,attempted:3},{id:'google',name:'Google Public DNS',servers:['8.8.8.8','8.8.4.4'],medianMs:null,successful:0,attempted:3}];
  if(m==='diagnoseNetwork')return {adapterId:a[0],status:'Up',gateway:'192.0.2.1',gatewayMs:1,error:null};
  if(m==='previewCleanup')return {token:'demo',createdAt:new Date().toISOString(),truncated:false,items:['temp','thumb','dxcache','wu','wer','dumps'].map((id,i)=>({id,bytes:(i+1)*1048576,fileCount:i+1,recentBytes:1024,unreadablePaths:0,samples:['DEMO / '+id+' / sample.tmp']}))};
  if(m==='getInstalledApps')return {unreadableSources:0,items:[{name:'Demo application',publisher:'Demo publisher',version:'1.0',estimatedBytes:104857600}]};
  if(m==='getApplicationInfo')return {version:'0.1.2 (demo)',runtime:'.NET 10',architecture:'x64'};

  if(m==='getHardwareAnalysis')return {capturedAt:new Date().toISOString(),probes:{bios:{ok:true,value:{Manufacturer:'Demo vendor',SMBIOSBIOSVersion:'DEMO 1.0',ReleaseDate:'2025-01-01'}},cpu:{ok:true,value:[{Name:'Demo CPU',NumberOfCores:6,NumberOfLogicalProcessors:12,VirtualizationFirmwareEnabled:true}]},ram:{ok:true,value:[{Capacity:17179869184,Speed:3200,ConfiguredClockSpeed:2133}]},trim:{ok:true,value:0},smb1:{ok:true,value:'Disabled'},secureBoot:{ok:true,value:true}}};
  if(m==='getGraphics')return {settingsFile:'kaje_settings.DayZProfile (пример)',items:await (await fetch('graphics.sample.json')).json()};
  if(m==='getBinds')return {file:'kaje.dayz_preset_User.xml (пример)',binds:await (await fetch('binds.sample.json')).json()};
  if(m==='getMonitoring')return {cpu:{name:'AMD Ryzen 5 5600X 6-Core Processor',cores:6,logicalProcessors:12,loadPercent:12},
    gpu:{name:'NVIDIA GeForce RTX 3060',vramGb:12,driverVersion:'566.03'},ram:{totalGb:16,usedGb:7.1,usedPercent:44},
    disk:{drive:'C:\\',totalGb:931,freeGb:212,usedPercent:77},os:{caption:'Microsoft Windows 11 Pro',version:'10.0.26100',build:'26100'},
    sensors:{available:true,cpuTempC:58.0,gpuTempC:63.0,ramTempC:null,cpuLoad:12.0,gpuLoad:4.0,memoryLoad:44.0,error:null,
      cpuClockMhz:4425,cpuPowerW:88,gpuClockMhz:1807,gpuPowerW:170,gpuMemUsedMb:6100,gpuMemTotalMb:12288,moboTempC:34,fanRpm:1150,diskActivityPercent:18},
    sections:[
      {id:'temperature-monitoring',title:'Температура',level:'Good',messages:['Температуры в норме'],metrics:[{label:'CPU',value:'58 °C'},{label:'GPU',value:'63 °C'},{label:'Загрузка CPU',value:'12%'}]},
      {id:'ram-monitoring',title:'Оперативная память',level:'Middle',messages:['ОЗУ работает ниже заявленной частоты - включите XMP/EXPO в BIOS'],metrics:[{label:'Объём',value:'16 ГБ · занято 44%'},{label:'Модули',value:'2 шт · двухканальный'},{label:'Частота',value:'2133 МГц (заявлено 3200)'}]},
      {id:'disk-monitoring',title:'Диск',level:'Good',messages:['Всё в порядке, никаких действий не требуется'],metrics:[{label:'Свободно на C:\\',value:'212 ГБ (23%)'},{label:'Системный диск',value:'SSD'},{label:'Диск с игрой',value:'D:\\ · SSD'}]}
    ]};
  if(m==='getProfileStats')return {nick:'kaje',lastServerName:'[RU] RASSVET PVP #1 | MAX 10 | X10 LOOT',lastServerIp:'80.242.59.97',lastMission:'chernarusplus',hoursPlayed:null};
  if(m==='getFpsLive')return {running:true,summary:{avgFps:94,minFps:41,onePercentLow:58,pointOnePercentLow:47,sampleCount:5400,duration:'00:03:00',stutterCount:7,stutterThresholdMs:50}};
  if(m==='getFpsBaseline')return null;
  if(m==='markFpsBaseline')return {avgFps:78,minFps:33,onePercentLow:44,pointOnePercentLow:35,sampleCount:4200,stutterCount:19,stutterThresholdMs:50};
  if(m==='clearFpsBaseline')return {cleared:true};
  if(m==='getSessions')return [
    {startUtc:'2026-10-28T19:12:00Z',endUtc:'2026-10-28T21:06:00Z',durationMinutes:114,avgFps:96,onePercentLow:61,peakCpuTempC:74,peakGpuTempC:71},
    {startUtc:'2026-10-27T20:40:00Z',endUtc:'2026-10-27T21:25:00Z',durationMinutes:45,avgFps:89,onePercentLow:52,peakCpuTempC:78,peakGpuTempC:73},
    {startUtc:'2026-10-26T18:05:00Z',endUtc:'2026-10-26T18:38:00Z',durationMinutes:33,avgFps:null,onePercentLow:null,peakCpuTempC:69,peakGpuTempC:66}];
  if(m==='getWindowsTweaks')return [
{"id": "DisableOfficeDiagnostics", "name": "Ограничить диагностику Office", "englishName": "Limit Office diagnostics", "description": "Отключает клиентскую диагностику Microsoft 365 Apps. Подключённые функции могут продолжать отправлять служебные данные; нужен перезапуск Office.", "englishDescription": "Disables Microsoft 365 Apps client diagnostics. Connected features may still send service data; restart Office.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisablePowerShellTelemetry", "name": "Отключить телеметрию PowerShell 7", "englishName": "Disable PowerShell 7 telemetry", "description": "Отключает телеметрию PowerShell 7 для текущего пользователя. Нужен повторный вход в Windows; PowerShell 5.1 не затрагивается.", "englishDescription": "Disables PowerShell 7 telemetry for the current user. Sign out and back in; PowerShell 5.1 is unaffected.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "HideStartRecommendations", "name": "Скрыть раздел рекомендаций Пуска", "englishName": "Hide Start recommendations", "description": "Скрывает рекомендуемые приложения и файлы в «Пуске» Windows 11. Нужен повторный вход; поддержка зависит от сборки и редакции.", "englishDescription": "Hides recommended apps and files in Windows 11 Start. Sign out and back in; support depends on the Windows build and edition.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisableExplorerAds", "name": "Убрать уведомления поставщика в Проводнике", "englishName": "Hide provider notifications in Explorer", "description": "Убирает предложения поставщиков синхронизации в Проводнике, например уведомления о OneDrive.", "englishDescription": "Hides sync provider suggestions in File Explorer, such as OneDrive notifications.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisableStartAccountNotifications", "name": "Убрать уведомления аккаунта в Пуске", "englishName": "Hide Start account notifications", "description": "Убирает уведомления об аккаунте в меню «Пуск» Windows 11. Может потребоваться повторный вход.", "englishDescription": "Hides account notifications in Windows 11 Start. Signing out and back in may be required.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisablePaintAI", "name": "Отключить генеративные функции Paint", "englishName": "Disable Paint generative features", "description": "Отключает Cocreator, создание изображений и генеративную заливку в поддерживаемом Paint.", "englishDescription": "Disables Cocreator, Image Creator and Generative Fill in supported Paint versions.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisableEdgeSidebar", "name": "Отключить боковую панель Edge", "englishName": "Disable Edge sidebar", "description": "Скрывает боковую панель Microsoft Edge. Применяется после перезапуска браузера.", "englishDescription": "Hides the Microsoft Edge sidebar. Takes effect after restarting the browser.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisableEdgeAIWriting", "name": "Отключить ИИ-письмо Edge для рабочего аккаунта", "englishName": "Disable Edge AI writing for work accounts", "description": "Отключает переписывание текста с ИИ в Edge для рабочих аккаунтов Microsoft Entra. Для личных аккаунтов не действует.", "englishDescription": "Disables AI text rewriting in Edge for Microsoft Entra work accounts. Does not apply to personal accounts.", "impact": "", "implemented": true, "manualOnly": true, "state": "Unsupported", "canRestore": false},{"id": "BlockDeviceMetadata", "name": "Блокировать загрузку метаданных устройств", "englishName": "Block device metadata downloads", "description": "Запрещает Windows загружать из интернета описания и оформление устройств. Может повлиять на установку сопутствующих приложений.", "englishDescription": "Prevents Windows from downloading device descriptions and artwork. May affect installation of companion apps.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DisableMapUpdates", "name": "Отключить автоматическое обновление карт", "englishName": "Disable automatic map updates", "description": "Отключает автоматическую загрузку и обновление офлайн-карт Windows. Уже скачанные карты сохраняются.", "englishDescription": "Disables automatic downloading and updating of Windows offline maps. Existing maps are retained.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "HideSettingsHome", "name": "Скрыть домашнюю страницу настроек", "englishName": "Hide Settings Home", "description": "Скрывает домашнюю страницу «Параметров» Windows 11. Остальные разделы настроек остаются доступны.", "englishDescription": "Hides the Windows 11 Settings home page. Other settings sections remain available.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},{"id": "DataUsageOnDemand", "name": "Учёт использования данных по требованию", "description": "Переводит службу учёта трафика на запуск по требованию, не останавливая её. Статистика трафика может обновляться иначе.", "impact": "", "implemented": true, "manualOnly": true, "state": "NotApplied", "canRestore": false},
    {id:'DisableXboxGameBar',name:'Отключить Xbox Game Bar и Game DVR',description:"Отключает запись Game DVR и открытие Xbox Game Bar кнопкой контроллера.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableGameDvr',name:'Отключить фоновую запись Game DVR',description:"Отключает захват игрового видео средствами Windows.",impact:'',implemented:true,state:'NotApplied'},
    {id:'EnableGameMode',name:'Игровой режим Windows',description:"Включает игровой режим Windows для распределения ресурсов во время игры.",impact:'',implemented:true,state:'Applied'},
    {id:'DisableVisualEffects',name:'Отключить визуальные эффекты Windows',description:"Выбирает режим быстродействия Windows с отключением визуальных эффектов интерфейса.",impact:'',implemented:true,state:'NotApplied'},
    {id:'WindowsPowerPlan',name:'План питания «Максимальная производительность»',description:"Включает план питания высокой производительности. Может увеличить нагрев и расход энергии.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableHibernation',name:'Отключить гибернацию',description:"Отключает гибернацию и быстрый запуск, удаляет hiberfil.sys. Требуется перезагрузка.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisablePowerThrottling',name:'Отключить Power Throttling',description:"Отключает ограничение частоты процессора для фоновых процессов.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableSysMain',name:'Отключить SysMain / Superfetch',description:"Останавливает службу SysMain, которая заранее загружает часто используемые приложения в память.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DayZProcessPriority',name:'Приоритет процесса DayZ',description:"Автоматически задаёт DayZ приоритет «Выше среднего» при каждом запуске игры.",impact:'',implemented:true,state:'NotApplied'},
    {id:'AutoCpuAffinity',name:'Авто-привязка DayZ к ядрам (CPU affinity)',description:"Ограничивает DayZ выбранной группой ядер процессора. Привязка применяется при запуске игры.",impact:'',implemented:true,state:'NotApplied'},
    {id:'CpuSets',name:'CPU Sets - мягкая привязка DayZ',description:"Задаёт для DayZ предпочтительные ядра без жёсткого запрета остальных. Применяется при запуске игры.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableCoreParking',name:'Отключить парковку ядер (Core Parking)',description:"Запрещает плану питания парковать ядра процессора. Может увеличить расход энергии.",impact:'',implemented:true,state:'NotApplied'},
    {id:'HeterogeneousScheduling',name:'Планирование P/E-ядер (гибридные CPU)',description:"Настраивает план питания на использование производительных ядер гибридного процессора.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableHvci',name:'Отключить Core Isolation (HVCI)',description:"Отключает проверку целостности памяти с защитой виртуализацией. Снижает защиту ядра; требуется перезагрузка.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableHags',name:'Отключить аппаратное планирование GPU (HAGS)',description:"Передаёт планирование задач видеокарты от GPU обратно Windows. Требуется перезагрузка.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableMouseAcceleration',name:'Отключить акселерацию мыши',description:"Убирает зависимость скорости указателя от резкости движения мыши. Игры с прямым вводом могут не учитывать эту настройку.",impact:'',implemented:true,state:'NotApplied'},
    {id:'GamingResponsiveness',name:'Приоритет игр (MMCSS)',description:"Повышает приоритет игровых задач в службе планирования мультимедиа Windows (MMCSS).",impact:'',implemented:true,state:'NotApplied'},
    {id:'Win32PrioritySeparation',name:'Буст активного окна (Priority Separation)',description:"Меняет распределение процессорного времени в пользу активного окна.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisablePcieLpm',name:'Отключить энергосбережение PCIe (ASPM)',description:"Отключает энергосбережение соединений PCIe в плане питания. Может увеличить расход энергии.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableUsbSelectiveSuspend',name:'Отключить выборочную приостановку USB',description:"Запрещает плану питания временно отключать простаивающие USB-устройства.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableDrtp',name:'Отключить телеметрию и Delivery Optimization',description:"Останавливает службы диагностики DiagTrack и доставки обновлений DoSvc. Может повлиять на загрузку обновлений.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableNagle',name:'Отключить алгоритм Нейгла (сеть)',description:"Отключает объединение небольших TCP-пакетов и меняет частоту подтверждений. На UDP-трафик не влияет.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DefenderExclusion',name:'Исключение DayZ в Защитнике Windows',description:"Исключает папку DayZ и открываемые игрой файлы из проверок Защитника Windows.",impact:'',implemented:true,state:'NotApplied'},
    {id:'SteamLaunchOptions',name:'Параметры запуска Steam',description:"Записывает в Steam параметры запуска DayZ, подобранные под процессор и память. Перезапускает Steam.",impact:'',implemented:true,state:'NotApplied'},
    {id:'CleanStartup',name:'Очистка автозагрузки и фоновых процессов',description:"Отключает известные обновляющие и вспомогательные программы в автозагрузке, например Adobe и Spotify.",impact:'',implemented:false,state:'NotApplied'},
    {id:'TcpOptimization',name:'Оптимизация стека TCP/IP',description:"Отключает автонастройку окна приёма TCP и включает алгоритм CTCP. Меняет работу TCP-соединений.",impact:'',implemented:true,state:'NotApplied'},
    {id:'QosReservableBandwidth',name:'Снять резерв пропускной способности (QoS)',description:"Устанавливает лимит резервирования канала QoS в 0%. Не увеличивает скорость тарифа провайдера.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableTelemetryPolicy',name:'Отключить телеметрию (политика)',description:"Задаёт минимальный уровень диагностических данных Windows. Доступный минимум зависит от редакции системы.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableActivityHistory',name:'Отключить журнал действий',description:"Отключает сбор, публикацию и отправку истории действий пользователя в Windows.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableLocationService',name:'Отключить службу геолокации',description:"Запрещает доступ к геолокации Windows. Определение местоположения в приложениях может перестать работать.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableBackgroundApps',name:'Отключить фоновые приложения',description:"Запрещает фоновую работу приложений Microsoft Store. Может задержать их уведомления и обновление данных.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableTipsSuggestions',name:'Отключить советы и предложения Windows',description:"Убирает подсказки, рекламные предложения и автоустановку рекомендованных приложений.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableStorageSense',name:'Отключить Контроль памяти (Storage Sense)',description:"Отключает автоматическую очистку диска функцией «Контроль памяти». Временные файлы придётся удалять вручную.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableDeliveryOptP2P',name:'Запретить раздачу обновлений с ПК (P2P)',description:"Запрещает получать и раздавать обновления через другие ПК. Загрузка с серверов Microsoft сохраняется.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableXboxServices',name:'Отключить службы Xbox Live',description:"Останавливает службы входа, сохранений, сети Xbox Live и аксессуаров Xbox. Может нарушить работу игр и устройств Xbox.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableWindowsSearch',name:'Отключить индексирование (Windows Search)',description:"Останавливает индексирование файлов службой Windows Search. Поиск файлов и их содержимого может стать медленнее.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableSensorServices',name:'Отключить службы датчиков',description:"Останавливает службы датчиков. Может отключить автоповорот экрана и автоматическую яркость.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableBiometrics',name:'Отключить биометрическую службу',description:"Останавливает службу биометрии Windows. Вход по отпечатку пальца и распознаванию лица станет недоступен.",impact:'',implemented:true,state:'NotApplied'},
    {id:'ExplorerThisPc',name:'Проводник: открывать «Этот компьютер»',description:"Открывает Проводник на странице «Этот компьютер» и скрывает недавние файлы и часто используемые папки.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableRemoteDesktop',name:'Отключить удалённый рабочий стол',description:"Запрещает входящие подключения к этому компьютеру через удалённый рабочий стол Windows (RDP).",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableAdvertisingId',name:'Отключить рекламный идентификатор',description:"Запрещает приложениям использовать рекламный идентификатор Windows для персонализации рекламы.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableTailoredExperiences',name:'Отключить персонализацию на основе диагностики',description:"Запрещает Windows подбирать советы и рекламу по диагностическим данным пользователя.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableWindowsErrorReporting',name:'Отключить отчёты об ошибках Windows (WER)',description:"Отключает создание и отправку отчётов о сбоях средствами Windows Error Reporting.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableCeip',name:'Отключить улучшение качества ПО (CEIP)',description:"Отключает участие в программе Microsoft по сбору данных об использовании Windows.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableCompatAppraiser',name:'Отключить оценку совместимости',description:"Отключает сбор сведений об установленных приложениях для оценки их совместимости.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableFeedback',name:'Отключить запросы обратной связи',description:"Убирает уведомления Windows с просьбой оценить систему и отправить отзыв.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableWebSearchInStart',name:'Отключить результаты из интернета в Поиске',description:"Убирает результаты Bing и интернет-подсказки из поиска Windows. Локальные файлы и приложения остаются в поиске.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableCloudContent',name:'Отключить рекламный контент Windows',description:"Отключает рекламные рекомендации и предложения приложений, загружаемые Windows из облака.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableInputCollection',name:'Отключить сбор ввода (текст и рукопись)',description:"Запрещает сбор образцов набираемого текста и рукописного ввода для персонализации распознавания.",impact:'',implemented:true,state:'NotApplied'},
    {id:'DisableOnlineSpeech',name:'Отключить облачное распознавание речи',description:"Отключает распознавание речи через серверы Microsoft. Голосовой ввод, которому нужно облако, станет недоступен.",impact:'',implemented:true,state:'NotApplied'}];
  if(m==='getCpuAffinity')return {mask:'0x3F',threads:6,description:'Все ядра, 6 потоков'};
  if(m==='restoreAllOptimizations')return {restored:3,items:[]};
  if(m==='createRestorePoint')return {message:'Точка восстановления создана (демо).'};
  if(m==='ensureRestorePoint')return {created:true,message:'Точка восстановления создана (демо).'};
  if(m==='getLastRestorePoint')return {when:new Date(Date.now()-5400000).toISOString()};
  if(m==='getStartupItems')return [
    {id:'reg|0|Spotify',name:'Spotify',command:'C:\\Users\\kaje\\AppData\\Roaming\\Spotify\\Spotify.exe',source:'Реестр',scope:'Пользователь',enabled:true},
    {id:'reg|0|Discord',name:'Discord',command:'C:\\Users\\kaje\\AppData\\Local\\Discord\\Update.exe --processStart Discord.exe',source:'Реестр',scope:'Пользователь',enabled:false},
    {id:'reg|1|NvBackend',name:'NVIDIA App',command:'"C:\\Program Files\\NVIDIA Corporation\\NVIDIA App\\CEF\\NVIDIA app.exe" --silent',source:'Реестр',scope:'Система',enabled:true},
    {id:'folder|0|Steam.lnk',name:'Steam',command:'C:\\Program Files (x86)\\Steam\\Steam.exe',source:'Папка автозагрузки',scope:'Пользователь',enabled:true}];
  if(m==='setStartupEnabled')return {ok:true};
  if(m==='deleteStartupItem')return {ok:true};
  if(m==='getPowerSchemes')return [
    {guid:'1fd4a0a0-3625-41d3-bfa9-c79409177c2b',name:'Максимальная производительность',active:true},
    {guid:'381b4222-f694-41f0-9685-ff5bb260df2e',name:'Сбалансированная',active:false},
    {guid:'a1841308-3541-4fab-bc81-f71556f20b4a',name:'Экономия энергии',active:false}];
  if(m==='setPowerScheme'||m==='deletePowerScheme')return {ok:true};
  if(m==='getCleanupItems')return [
    {id:'temp',name:'Временные файлы',hint:'Папки TEMP пользователя и Windows',bytes:82575360},
    {id:'thumb',name:'Кэш эскизов',hint:'Миниатюры и иконки проводника',bytes:237223936},
    {id:'dxcache',name:'DirectX Shader Cache',hint:'Кэш скомпилированных шейдеров',bytes:274530304},
    {id:'wu',name:'Кэш обновлений Windows',hint:'SoftwareDistribution\\Download',bytes:0}];
  if(m==='cleanupItem')return {freed:82575360};
  if(m==='cleanupAll')return {freed:594329600};
  if(m==='openLogsFolder')return {path:'%APPDATA%\\DayZTweaker\\logs\\отчёт-действий.txt'};
  if(m==='getBackups')return [
    {seq:42,name:'DayZ Tweaker: ручной снимок',whenUtc:new Date(Date.now()-3600000).toISOString()},
    {seq:41,name:'DayZTweaker: перед оптимизацией',whenUtc:new Date(Date.now()-86400000).toISOString()},
    {seq:40,name:'Автоматическая точка восстановления',whenUtc:new Date(Date.now()-86400000*4).toISOString()}];
  if(m==='createBackup')return {ok:true,message:'Точка восстановления создана (демо).'};
  if(m==='openSystemRestore')return {ok:true};
  if(m==='rebootSystem')return {message:'Перезагрузка (демо - вне WebView2 не выполняется).'};
  if(m==='getAutostart')return {enabled:false};
  if(m==='setAutostart')return {enabled:a[0]};
  if(m==='getSteamProfile')return {steamId64:'76561199440557463',personaName:'kaje',accountName:'kaje',avatar:null,hoursDayZ:1337,hours2weeks:0,memberSince:'December 1, 2022',bans:{banned:false,types:[]},profilePublic:true};
  if(m==='applyGraphics'||m==='applyOptimization'||m==='restoreOptimization'||m==='setBind'||m==='setAutostart')return {ok:true};
  if(m==='saveBinds'){ let n=0; try{n=(JSON.parse(a[0])||[]).length}catch{} return {saved:n,file:'kaje.dayz_preset_User.xml (пример)'}; }
  if(m==='findDayZ')return {installDir:'C:\\Steam Library\\steamapps\\common\\DayZ'};
  if(m==='getActionLog')return [
    {timeUtc:new Date(Date.now()-90000).toISOString(),category:'tweak',action:'apply',target:'Игровой режим Windows',result:'ok',detail:null},
    {timeUtc:new Date(Date.now()-3600000).toISOString(),category:'graphics',action:'apply',target:'5 настроек',result:'ok',detail:null},
    {timeUtc:new Date(Date.now()-7200000).toISOString(),category:'binds',action:'save',target:'3 действий',result:'ok',detail:'kaje.dayz_preset_User.xml'},
    {timeUtc:new Date(Date.now()-9000000).toISOString(),category:'tweak',action:'apply',target:'Отключить алгоритм Нейгла (сеть)',result:'fail',detail:'Требуются права администратора'},
    {timeUtc:new Date(Date.now()-90000000).toISOString(),category:'restore',action:'create-point',target:'точка восстановления Windows',result:'ok',detail:null}];
  if(m==='clearActionLog')return {cleared:true};
  if(m==='resetBindsToVanilla')return {reset:42,file:'kaje.dayz_preset_User.xml (пример)'};
  if(m==='verifyRestore')return {restorePointPresent:true,snapshotTotal:4,snapshotValid:4,issues:[]};
  throw new Error(t('err.noBridge'));
}

document.documentElement.setAttribute('data-theme','dark');

const winctl = window.chrome?.webview?.hostObjects?.winctl;
const GLYPH_MIN='<svg viewBox="0 0 10 10"><rect x="0" y="4.5" width="10" height="1" fill="currentColor"/></svg>';
const GLYPH_MAX='<svg viewBox="0 0 10 10" fill="none" stroke="currentColor"><rect x="0.5" y="0.5" width="9" height="9"/></svg>';
const GLYPH_RESTORE='<svg viewBox="0 0 10 10" fill="none" stroke="currentColor"><rect x="0.5" y="2.5" width="7" height="7"/><path d="M2.5 2.5V0.5H9.5V7.5H7.5"/></svg>';
const GLYPH_CLOSE='<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M0.6 0.6l8.8 8.8M9.4 0.6l-8.8 8.8"/></svg>';
(function initWinCtls(){
  const minB=document.getElementById('winMin'), maxB=document.getElementById('winMax'),
        clsB=document.getElementById('winClose'), bar=document.getElementById('topbar'),
        grp=document.getElementById('winctls');
  minB.innerHTML=GLYPH_MIN; maxB.innerHTML=GLYPH_MAX; clsB.innerHTML=GLYPH_CLOSE;
  if(!winctl){ grp.style.display='none'; return; }
  function setMaxGlyph(isMax){ maxB.innerHTML=isMax?GLYPH_RESTORE:GLYPH_MAX;
    maxB.setAttribute('aria-label',isMax?t('win.restore'):t('win.max')); }
  minB.onclick=()=>winctl.Minimize();
  maxB.onclick=()=>winctl.ToggleMaximize();
  clsB.onclick=()=>winctl.Close();
  bar.addEventListener('mousedown',e=>{ if(e.button!==0) return;
    if(e.target.closest('button')) return;
    winctl.Drag(); });
  bar.addEventListener('dblclick',e=>{ if(e.target.closest('button')) return;
    winctl.ToggleMaximize(); });
  window.chrome.webview.addEventListener('message',ev=>{
    if(ev.data==='winstate:maximized') setMaxGlyph(true);
    else if(ev.data==='winstate:normal') setMaxGlyph(false);
    else if(typeof ev.data==='string' && ev.data.startsWith('fps:')){
      if(typeof pushFps==='function') pushFps(parseInt(ev.data.slice(4),10));
    }
  });
  Promise.resolve(winctl.IsMaximized()).then(setMaxGlyph).catch(()=>{});
})();

// ===== UI states: бейдж статуса (2.9), пустое состояние, ошибка загрузки, скелетон, зона действий =====
const ST_SVG=(d,fill)=>`<svg viewBox="0 0 24 24" fill="${fill||'none'}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ST_IC={
  applied:ST_SVG('<path d="M20 6 9 17l-5-5"/>'),
  'draft-apply':ST_SVG('<circle cx="12" cy="12" r="5"/>','currentColor'),
  'draft-revert':ST_SVG('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
  attention:ST_SVG('<path d="M12 6v8M12 18h.01"/>'),
  error:ST_SVG('<path d="M18 6 6 18M6 6l12 12"/>'),
  unknown:ST_SVG('<path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 18h.01"/>'),
  unavailable:ST_SVG('<circle cx="12" cy="12" r="8"/><path d="M6.3 6.3l11.4 11.4"/>'),
  'in-dev':ST_SVG('<circle cx="12" cy="12" r="8"/><path d="M6.3 6.3l11.4 11.4"/>'),
  info:ST_SVG('<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>')
};
// Внутренность бейджа: иконка + слово (цвет не единственный носитель смысла).
function statusInner(status,text,icon){
  const ic=status==='running'?'<span class="status-spin" aria-hidden="true"></span>':(ST_IC[icon||status]||'');
  return ic+'<span>'+escAttr(text)+'</span>';
}
function statusBadge(status,text,icon){ return `<span class="status" data-status="${status}">${statusInner(status,text,icon)}</span>`; }
// Скелетон списка строк настройки (2.16). Появляется через 150 мс (CSS), контейнер aria-busy.
function skeletonRows(n){
  let rows='';
  for(let i=0;i<(n||5);i++) rows+=`<div class="row"><div class="main"><div class="skeleton" style="width:${38+(i*13)%30}%"></div><div class="skeleton skeleton--sm" style="width:${62+(i*7)%25}%;margin-top:var(--sp-8)"></div></div></div>`;
  return `<div class="card skeleton-list" aria-busy="true"><span class="sr-only" role="status">${escAttr(t('state.loadingAria'))}</span>${rows}</div>`;
}
// Ошибка загрузки (2.15): заголовок, причина, «Повторить». onRetry вызывается по кнопке.
function stateErrorHtml(title,reason){
  return `<div class="state-error" role="alert"><span class="state-error-ic" aria-hidden="true">${ST_SVG('<path d="M18 6 6 18M6 6l12 12"/>')}</span><div class="state-error-title">${escAttr(title)}</div>${reason?`<div class="state-error-text">${escAttr(I18N.logText(reason))}</div>`:''}<button type="button" class="bbtn" data-retry>${escAttr(t('state.retry'))}</button></div>`;
}
function showStateError(host,title,reason,onRetry){
  host.innerHTML=stateErrorHtml(title,reason);
  host.setAttribute('aria-busy','false');
  const b=host.querySelector('[data-retry]'); if(b) b.onclick=onRetry;
}
// Пустое состояние (2.14); action: {label,onClick} необязателен.
function showEmpty(host,title,text,action){
  host.innerHTML=`<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3"/></svg><div class="empty-title">${escAttr(title)}</div>${text?`<div class="empty-text">${escAttr(text)}</div>`:''}${action?`<button type="button" class="bbtn" data-empty-action>${escAttr(action.label)}</button>`:''}</div>`;
  host.setAttribute('aria-busy','false');
  const b=host.querySelector('[data-empty-action]'); if(b) b.onclick=action.onClick;
}
// Поиск (2.3): кнопка очистки появляется при непустом значении, Esc очищает.
function initSearchBox(input,clear){
  if(!input) return;
  const sync=()=>{ if(clear) clear.hidden=!input.value; };
  const fire=()=>input.dispatchEvent(new Event('input',{bubbles:true}));
  input.addEventListener('input',sync);
  input.addEventListener('keydown',e=>{ if(e.key==='Escape'&&input.value){ e.preventDefault(); e.stopPropagation(); input.value=''; sync(); fire(); } });
  if(clear) clear.addEventListener('click',()=>{ input.value=''; sync(); fire(); input.focus(); });
  sync();
}
// Зона действий (раздел 5): статус, «Применить (N)», «Отменить изменения». busy блокирует обе кнопки.
function updateActionBar(bar,o){
  const n=o.n||0;
  if(bar.status){
    const res=o.result&&(!n||o.result.kind==='error')?o.result:null;
    bar.status.className='action-bar-status'+(res?' is-'+res.kind:(n?' is-draft':''));
    bar.status.textContent=res?res.text:(n?t(o.pendingKey).replace('{n}',n):t('act.noChanges'));
    bar.status.title=bar.status.textContent;
  }
  const locked=!!o.busy||!o.ready;
  if(bar.apply){
    bar.apply.disabled=locked||!n;
    if(!o.busy) bar.apply.textContent=n?t(o.applyKey).replace('{n}',n):t(o.baseKey);
  }
  if(bar.cancel) bar.cancel.disabled=locked||!n;
}
// Блокировка кнопки на время операции: aria-busy, текст, фиксированная ширина.
function setButtonBusy(btn,busy,label){
  if(!btn) return;
  if(busy){ if(btn.style&&btn.offsetWidth) btn.style.minWidth=btn.offsetWidth+'px'; btn.disabled=true; btn.setAttribute('aria-busy','true'); if(label!==undefined) btn.textContent=label; }
  else { btn.setAttribute('aria-busy','false'); if(btn.style) btn.style.minWidth=''; }
}
const SEARCH_IC=ST_SVG('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>');
// ===== /UI states =====
// Демо-пометки: видны только вне WebView2 (данные не из моста).
document.querySelectorAll('[data-demo-note]').forEach(el=>{el.hidden=!!bridge;});

function showPage(id){
  if(id==='network') loadSuiteNetwork();
  if(id==='settings')loadSuiteAppInfo();
  if(id==='maintenance') selectMaintenance(_maintenanceSection);
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
  const el=document.getElementById(id); if(el)el.classList.add('active');
  if(typeof navigationSync==='function')navigationSync();
  if(id==='binds') requestAnimationFrame(fitKeyboard);
  if(id==='home'){loadHome();homePoller.start();}else homePoller.stop();
  if(id==='stats') startStatsLive(); else stopStatsLive();
  syncMemoryPoller();
  if(id==='log') loadLog();
  if(id==='settings') loadBackups();
}
// ===== Переключение языка RU/EN =====
// Одна кнопка: показывает язык, на который переключит (сейчас RU → «EN», и наоборот).
function syncLangButton(){
  const b=document.getElementById('langBtn'); if(!b) return;
  const other = I18N.lang==='ru' ? 'en' : 'ru';
  const code=b.querySelector('.lang-code');
  if(code) code.textContent=other.toUpperCase();
  b.setAttribute('aria-label',`${t('lang.aria')}: ${other.toUpperCase()}`);
}
// Оверлей на время смены языка: блюрит приложение + кольцо-загрузчик по центру.
function showLangOverlay(){
  let ov=document.getElementById('langOverlay');
  if(!ov){
    ov=document.createElement('div'); ov.id='langOverlay'; ov.className='lang-overlay';
    ov.setAttribute('role','status'); ov.setAttribute('aria-live','polite');
    ov.innerHTML=`<div class="lo-box"><div class="lo-ring" aria-hidden="true"></div><div class="lo-label">${t('lang.switching')}</div></div>`;
    document.body.appendChild(ov);
  }
  requestAnimationFrame(()=>ov.classList.add('show'));
  return ov;
}
function setLangOverlayLabel(){
  const lbl=document.querySelector('#langOverlay .lo-label'); if(lbl) lbl.textContent=t('lang.switching');
}
function hideLangOverlay(){
  const ov=document.getElementById('langOverlay'); if(!ov) return;
  ov.classList.remove('show');
  setTimeout(()=>{ try{ ov.remove(); }catch(e){} }, 240);
}
let _langBusy=false;
async function applyLang(l){
  if(l===I18N.lang || _langBusy){ syncLangButton(); return; }
  _langBusy=true;
  showLangOverlay();
  // Даём оверлею отрисоваться (2 кадра) до тяжёлой перерисовки.
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  try{
    if(bridge) await call('setLanguage',l);
    I18N.setLang(l);
    I18N.applyStatic(document);
    refreshTranslatedControls();          // статическая вёрстка
    setLangOverlayLabel();               // подпись уже на новом языке
    syncLangButton();
    // Перерисовываем ВСЕ разделы, не только активный - иначе при открытии вкладки
    // виден старый язык до завершения ленивой подгрузки (мигание RU→EN).
    const tasks=[loadGraphics(true), loadWinTweaks(true), loadBinds(true), loadProfile(), loadHome(), loadLog(), loadBackups(true)];
    buildStatsSide(); selectStatsSection(_statsSection);
    buildMaintenanceSide();
    refreshSuiteLanguage();
    await Promise.allSettled(tasks.map(p=>Promise.resolve(p)));
  }catch(e){toast(t('lang.saveFailed')+': '+I18N.logText(e.message),'error');}
  finally{ _langBusy=false; hideLangOverlay(); }
}
function refreshTranslatedControls(){
  document.querySelectorAll('.sw[data-status-key]').forEach(sw=>setSwitchLabel(sw,t(sw.dataset.statusKey)));
  document.querySelectorAll('#cleanList .row[data-bytes]').forEach(row=>{
    const size=row.querySelector('.cl-size'); if(size)size.textContent=fmtBytes(row.dataset.bytes);
  });
  if(document.getElementById('cleanTotal')) updateCleanTotal();
  if(assigning) renderAssignmentHint();
  hideKbTip();
  if(typeof initOptPresets==='function') initOptPresets();
  if(typeof updateOptSelInfo==='function'&&document.getElementById('winTweaks')) updateOptSelInfo();
  syncStartupDraft();
  if(typeof gfxUpdateDirty==='function') gfxUpdateDirty();
  if(typeof bindsUpdateBar==='function') bindsUpdateBar();
}
async function syncInitialLanguage(){
  if(!bridge)return;
  try{
    const saved=await call('getLanguage');
    if(saved?.language && saved.language!==I18N.lang) await applyLang(saved.language);
    else await call('setLanguage',I18N.lang);
  }catch(e){toast(t('lang.saveFailed')+': '+I18N.logText(e.message),'error');}
}


// Первичная расстановка: язык уже прочитан i18n.js из localStorage.
syncLangButton();
I18N.applyStatic(document);

const H_BOLT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h7l-1 8 10-12h-7z"/></svg>';
const H_WARN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>';
const H_GO='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const H_CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
let homeLoading=false, homePromise=null, homeTweaks=null, homeRecommendations=[],homeHistory=[],homeCleanup=null,homeLoadedOnce=false;
function homeCategory(x){
  if(['AutoPagefile','AutoGcBuffer'].includes(x.id))return 1;
  if(x.id==='DisableExclusiveFullscreen')return 2;
  if(x.id==='DisableUnusedServices')return 3;
  const category=optCat(x);
  if(category==='Игровые функции Windows')return 0;
  if(category==='CPU и планирование'||category==='Система и питание')return 1;
  if(category==='Графика и ввод')return 2;
  if(category==='Сеть'||category==='Службы и безопасность')return 3;
  return 4;
}
function homeNumber(value,digits=0){return typeof value==='number'&&Number.isFinite(value)?value.toLocaleString(I18N.locale(),{maximumFractionDigits:digits}):'—';}
const HOME_GROUPS=[['Игровые функции Windows'],['CPU и планирование','Система и питание'],['Графика и ввод'],['Сеть','Службы и безопасность'],['Приватность и телеметрия','Реклама и предложения']];
function renderHomeRadar(categories){
  const axes=HomeDashboard.radarAxes();
  const point=(i,r)=>[120+axes[i].x*r,110+axes[i].y*r];
  const points=r=>Array.from({length:5},(_,i)=>point(i,r).join(',')).join(' ');
  document.getElementById('homeRadarGrid').innerHTML=[22.5,45,67.5,90].map(r=>`<polygon class="home-radar-grid" points="${points(r)}"/>`).join('')+
    categories.map((c,i)=>{const [x,y]=point(i,90);return `<line class="home-radar-axis" x1="120" y1="110" x2="${x}" y2="${y}"/>`;}).join('');
  const area=document.getElementById('homeRadarArea');area.toggleAttribute('hidden',!categories.some(c=>c.total>0));
  area.setAttribute('points',categories.map((c,i)=>point(i,90*(c.ratio??0)).join(',')).join(' '));
  document.getElementById('homeRadarDots').innerHTML=categories.map((c,i)=>{
    if(c.ratio===null)return '';const [x,y]=point(i,90*c.ratio);
    return `<circle class="home-radar-dot" cx="${x}" cy="${y}" r="4"/>`;
  }).join('');
  document.getElementById('homeRadarLabels').innerHTML=categories.map((c,i)=>{
    const axis=axes[i];
    return `<div class="home-radar-label" data-align="${axis.align}" data-vertical="${axis.vertical}" style="--radar-x:${axis.x};--radar-y:${axis.y}"><span>${esc(t('dash.cat'+i+'a'))}<br>${esc(t('dash.cat'+i+'b'))}</span><b>${c.total?c.applied+' / '+c.total:'—'}</b></div>`;
  }).join('');
}
// Шкала-гистограмма 0-100 (12.7): 40 столбиков созданы один раз, меняется только закраска, переход цвета одновременный.
function ensureScoreBars(){
  const host=document.getElementById('scoreBars');if(!host||!host.children)return null;
  if(host.children.length!==40){
    host.innerHTML='';
    HomeDashboard.scoreBars(null,40).forEach(bar=>{const i=document.createElement('i');i.style.height=bar.height+'%';host.appendChild(i);});
  }
  return host;
}
function setAttr(el,name,value){if(value===null||value===undefined){if(el.removeAttribute)el.removeAttribute(name);}else el.setAttribute(name,String(value));}
function renderHomeScore(pct){
  const wrap=document.getElementById('scoreWrap'),hero=document.getElementById('homeHero'),bars=ensureScoreBars();
  if(hero){hero.classList.toggle('is-unavailable',pct===null);hero.classList.remove('is-loading');}
  document.getElementById('scoreVal').textContent=pct===null?'—':String(pct);
  document.getElementById('homeScoreUnit').hidden=pct===null;
  if(bars)HomeDashboard.scoreBars(pct,40).forEach((bar,i)=>bars.children[i]?.classList.toggle('on',bar.filled));
  const marker=document.getElementById('scoreMarker');
  if(marker){marker.hidden=pct===null;if(pct!==null){marker.style.left=pct+'%';document.getElementById('scoreMarkerVal').textContent=String(pct);}}
  wrap.setAttribute('aria-busy','false');
  setAttr(wrap,'aria-valuenow',pct);
  wrap.setAttribute('aria-valuetext',pct===null?t('home.unavailable'):t('dash.score.valuetext').replace('{n}',pct).replace('{help}',t('dash.indexHelp')));
}
// Первая загрузка: столбики приглушены, число - заглушка, шкала aria-busy.
function setHomeLoading(on){
  const hero=document.getElementById('homeHero');if(!on||!hero||homeLoadedOnce)return;
  hero.classList.add('is-loading');document.getElementById('scoreWrap').setAttribute('aria-busy','true');ensureScoreBars();
}
function renderHomeHardware(report){
  const host=document.getElementById('homeHardware');if(!host)return;
  const items=HomeDashboard.hardwareLine(report);host.innerHTML='';host.hidden=!items.length;
  for(const item of items){
    const li=document.createElement('li'),text=item.kind==='ram'?item.text+' '+t('bytes.GB'):item.text;
    li.innerHTML=MenuConfig.svg(item.kind==='cpu'?'chip':item.kind==='gpu'?'screen':'memory')+'<span></span>';
    li.querySelector('span').textContent=text;li.title=text;host.appendChild(li);
  }
}
function renderHomeMetrics(report){
  const m=HomeDashboard.metrics(report),gb=t('bytes.GB'),temp=v=>v===null?t('dash.unavailable'):t('dash.temperature')+': '+homeNumber(v,1)+' °C';
  const rows=[['cpu',m.cpuLoad,'%',temp(m.cpuTemp)],['gpu',m.gpuLoad,'%',temp(m.gpuTemp)],
    ['ram',m.ramLoad,'%',m.ramFree===null?t('dash.unavailable'):`${t('dash.free')} ${homeNumber(m.ramFree,1)} ${t('dash.of')} ${homeNumber(m.ramTotal,1)} ${gb}`],
    ['disk',m.diskFree,gb,m.diskFree===null?t('dash.unavailable'):`${t('dash.free')} ${t('dash.of')} ${homeNumber(m.diskTotal,1)} ${gb}${m.drive?' ('+m.drive+')':''}`]];
  for(const [key,value,unit,detail] of rows){
    const el=document.getElementById('homeValue-'+key);el.textContent=homeNumber(value,key==='disk'?1:0);
    if(value!==null){const suffix=document.createElement('small');suffix.textContent=unit;el.appendChild(suffix);}
    else el.innerHTML=statusBadge('unknown',t('st.unknown'));
    const detailEl=document.getElementById('homeDetail-'+key);detailEl.textContent=detail;detailEl.title=detail||'';
    document.getElementById('homeMetric-'+key).classList.toggle('unknown',value===null);
  }
}
function renderHomeSession(rows,available){
  const el=document.getElementById('homeLastSession');
  if(!available){el.textContent=t('dash.sessionsUnavailable');return;}
  const session=HomeDashboard.lastSession(rows);if(!session){el.textContent=t('dash.noSessions');return;}
  const when=new Date(session.endUtc),now=new Date(),today=when.getFullYear()===now.getFullYear()&&when.getMonth()===now.getMonth()&&when.getDate()===now.getDate();
  const day=today?t('dash.today'):when.toLocaleDateString(I18N.locale());
  const time=when.toLocaleTimeString(I18N.locale(),{hour:'2-digit',minute:'2-digit',hour12:false});
  const duration=Math.round(session.durationMinutes),h=Math.floor(duration/60),m=duration%60;
  const durationText=(h?h+t('dash.hourShort')+' ':'')+m+t('dash.minuteShort');
  el.textContent=`${t('dash.lastSession')} - ${day}, ${time}. ${durationText}`;
}
function renderHome(tweaks,report,sessions,sessionsAvailable){
  const model=HomeDashboard.summarize(tweaks,report,homeCategory,x=>optCat(x)),pct=model.score;
  renderHomeScore(pct);

  homeRecommendations=[];
  model.sections.filter(s=>s.level!=='Good').forEach(s=>(s.messages||[]).forEach(message=>homeRecommendations.push({cls:'warn',icon:H_WARN,title:tMon(message),sub:tMon(s.title),go:'stats',section:'monitor',act:t('home.actStats')})));
  model.applicable.filter(x=>x.state!=='Applied').forEach(raw=>{const x=I18N.tweak(raw);homeRecommendations.push({cls:'opt',icon:H_BOLT,title:x.name,sub:x.impact||'',go:'optim',tweakId:x.id,act:t('home.actApply')});});
  document.getElementById('scoreSub').textContent=t(HomeDashboard.summaryTitle(pct,homeRecommendations.length));
  { const d=document.getElementById('homeDescription'),text=pct===null?t('home.monUnavail'):homeRecommendations.length?t('dash.reco.'+HomeDashboard.recommendationForm(homeRecommendations.length,I18N.lang)).replace('{count}',String(homeRecommendations.length)):t('home.noRecos'); if(d.textContent!==text) d.textContent=text; }
  // Основное действие: рекомендации; если их нет — открыть Оптимизацию.
  const review=document.getElementById('homeReview'),n=homeRecommendations.length;review.disabled=!n&&!Array.isArray(tweaks);
  review.textContent=n?t('dash.review'):t('dash.openOptim');
  document.getElementById('homeDemo').hidden=!!bridge;
  renderHomeRadar(model.categories);renderHomeHardware(report);renderHomeMetrics(report);renderHomeSession(sessions,sessionsAvailable);renderHomeTrends(report);
  const free=HomeDashboard.metrics(report).ramFree;document.getElementById('homeActionHint-memory').textContent=free===null?t('dash.action.memoryHint'):t('dash.free')+' '+homeNumber(free,1)+' '+t('bytes.GB');
  document.getElementById('homeActionHint-clean').textContent=Array.isArray(homeCleanup)?t('dash.canClean')+' '+fmtBytes(homeCleanup.reduce((sum,x)=>sum+(typeof x.bytes==='number'&&Number.isFinite(x.bytes)&&x.bytes>=0?x.bytes:0),0)):t('dash.action.cleanHint');
}
// Спарклайны - только из реальных опросов (раз в 15 с); меньше двух замеров подряд - подпись вместо линии.
function renderHomeTrends(report){
  const values=HomeDashboard.metrics(report);values.diskLoad=values.diskFree!==null&&values.diskTotal?100*(1-values.diskFree/values.diskTotal):null;
  if(bridge){homeHistory.push(values);if(homeHistory.length>40)homeHistory.shift();}
  for(const [key,field] of [['cpu','cpuLoad'],['gpu','gpuLoad'],['ram','ramLoad'],['disk','diskLoad']]){
    const svg=document.getElementById('homeSpark-'+key),wait=document.getElementById('homeWait-'+key);
    const segments=HomeDashboard.sparkline(homeHistory,field),drawable=segments.some(segment=>segment.length>1);
    svg.toggleAttribute('hidden',!drawable);if(wait)wait.hidden=drawable; // у SVGElement нет свойства hidden — только атрибут
    svg.innerHTML=segments.map(segment=>{
      if(segment.length===1)return '';
      const points=segment.map(p=>p.join(',')).join(' '),first=segment[0][0],last=segment[segment.length-1][0];
      return `<polygon class="home-spark-fill" points="${first},58 ${points} ${last},58"/><polyline points="${points}"/>`;
    }).join('');
  }
}
async function loadHome(full=true){
  if(homePromise)return homePromise;
  const refreshAll=full||homeTweaks===null;
  homeLoading=true;
  const refresh=document.getElementById('homeRefresh');
  // «Проверить снова» показывает загрузку только при действии пользователя; фоновый опрос кнопку не трогает.
  if(full)setButtonBusy(refresh,true,t('common.checking'));
  document.getElementById('home').setAttribute('aria-busy','true');setHomeLoading(true);
  homePromise=(async()=>{
    const results=await Promise.allSettled([
      refreshAll?call('getWindowsTweaks'):Promise.resolve(homeTweaks),call('getMonitoring'),call('getSessions'),refreshAll?call('getCleanupItems'):Promise.resolve(homeCleanup)]);
    const [tw,mon,sessions,clean]=results;
    homeCleanup=clean.status==='fulfilled'&&Array.isArray(clean.value)?clean.value:null;
    homeTweaks=tw.status==='fulfilled'&&Array.isArray(tw.value)?tw.value:null;
    renderHome(homeTweaks,mon.status==='fulfilled'?mon.value:null,sessions.status==='fulfilled'?sessions.value:null,sessions.status==='fulfilled'&&Array.isArray(sessions.value));
  })().finally(()=>{homeLoading=false;homePromise=null;homeLoadedOnce=true;
    if(refresh.getAttribute('aria-busy')==='true'){setButtonBusy(refresh,false);refresh.disabled=false;refresh.textContent=t('dash.refresh');}
    document.getElementById('home').setAttribute('aria-busy','false');});
  return homePromise;
}
const homePoller=HomeDashboard.createPoller({load:()=>loadHome(false),visible:()=>!document.hidden&&!!document.querySelector('#home.page.active')});
// Кольцо памяти живое: обновляется, пока открыт раздел «Оперативная память» и вкладка видима.
const suiteMemoryPoller=HomeDashboard.createPoller({load:()=>loadSuiteResources(),visible:()=>!document.hidden&&!!document.querySelector('#maintenance.page.active')&&typeof _maintenanceSection!=='undefined'&&_maintenanceSection==='memory',interval:5000});
function syncMemoryPoller(){ suiteMemoryPoller.stop(); if(!document.hidden&&document.querySelector('#maintenance.page.active')&&typeof _maintenanceSection!=='undefined'&&_maintenanceSection==='memory') suiteMemoryPoller.start(); }
function showHomeRecommendations(){
  if(!homeRecommendations.length){showPage('optim');return;}
  const back=document.createElement('div');back.className='modal-back';
  back.innerHTML=`<div class="modal home-recommendations" role="dialog" aria-modal="true" aria-labelledby="homeRecoTitle" aria-describedby="homeRecoDesc"><h3 id="homeRecoTitle">${t('home.reco')}</h3><p class="muted" id="homeRecoDesc">${t('dash.reviewHint')}</p><div class="reco-list"></div><div class="acts"><button class="bbtn" data-act="close">${t('common.close')}</button><button class="bbtn primary" data-act="open">${t('dash.openOptim')}</button></div></div>`;
  const close=()=>{back.classList.remove('show');back.remove();};
  for(const r of homeRecommendations){const b=document.createElement('button');b.type='button';b.className='reco '+r.cls;
    b.innerHTML=`<span class="ri">${r.icon}</span><span class="rc"><span class="rt">${esc(r.title)}</span><span class="rs">${esc(r.sub)}</span></span><span class="ra">${esc(r.act)}</span><span class="rgo">${H_GO}</span>`;
    b.onclick=()=>{close();openRecommendation(r).catch(e=>toast(e.message,'error'));};back.querySelector('.reco-list').appendChild(b);}
  back.querySelector('[data-act="close"]').onclick=close;back.querySelector('[data-act="open"]').onclick=()=>{close();showPage('optim');};back.onclick=e=>{if(e.target===back)close();};
  document.body.appendChild(back);requestAnimationFrame(()=>back.classList.add('show'));
}
document.querySelectorAll('.home-metric-ic[data-icon]').forEach(el=>{el.innerHTML=MenuConfig.svg(el.dataset.icon);});
document.getElementById('homeReview').onclick=showHomeRecommendations;
document.getElementById('homeRefresh').onclick=()=>loadHome().catch(e=>toast(e.message,'error'));
document.querySelectorAll('[data-home-action]').forEach(button=>button.onclick=()=>{
  const key=button.dataset.homeAction;
  if(['memory','clean','network','diagnostics'].includes(key))return runQuickActionDialog(key);
  else if(['monitor','processes','frametime','inGame','sessions'].includes(key))return NavigationApp.activate({route:{kind:'page',page:'stats',section:key==='inGame'?'frametime':key}});
  else showPage(key);
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)homePoller.stop();else if(document.querySelector('#home.page.active'))homePoller.start();
  syncMemoryPoller();
});

async function openRecommendation(reco){
  if(reco.go==='stats')return NavigationApp.activate({route:{kind:'page',page:'stats',section:reco.section||'monitor'}});
  showPage(reco.go);
  if(reco.go!=='optim'||!reco.tweakId) return;
  let sw=[...document.querySelectorAll('#winTweaks .sw[data-id]')].find(x=>x.dataset.id===reco.tweakId);
  if(!sw){ await loadWinTweaks(); sw=[...document.querySelectorAll('#winTweaks .sw[data-id]')].find(x=>x.dataset.id===reco.tweakId); }
  if(!sw) return;
  selectOptSection(optCat({id:reco.tweakId}));
  requestAnimationFrame(()=>{ sw.scrollIntoView({block:'center',behavior:(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth')}); sw.focus(); });
}

let GFX=[], _gfxSource=[];
const GFXCATS=['Детализация','Тени','Текстуры','Эффекты','Камера'];
const GFXCAT={
  sceneComplexity:'Детализация', viewDistance:'Детализация', preferredObjectViewDistance:'Детализация', TerrainDetail:'Детализация',
  shadowQuality:'Тени', shadowZDistance:'Тени',
  TexQuality:'Текстуры', WaterQuality:'Текстуры', AnisoFilter:'Текстуры',
  PostFX:'Эффекты', MSAA:'Эффекты', VSync:'Эффекты',
  fov:'Камера'
};
function gfxCat(s){ return GFXCAT[s.key] || 'Прочее'; }
// Отображаемая подпись категории графики (внутренний ключ - русский).
function gfxCatLabel(cat){ return cat==='Прочее' ? t('cat.other') : t('gfxcat.'+cat); }
function enumLabel(s,v){ if(s.optionValues){let i=s.optionValues.indexOf(v); if(i<0){let best=0,bd=1e9;s.optionValues.forEach((ov,idx)=>{if(Math.abs(ov-v)<bd){bd=Math.abs(ov-v);best=idx}});i=best} return s.options[i];} return s.options[Math.round(v)]??v; }
function gfxNum(s,v){
  if(s.key==='fov') return Math.round(v)+'°';
  if(s.key==='gamma'||s.key==='brightness') return (+v).toFixed(2);
  if(s.key==='sceneComplexity') return Math.round(v).toLocaleString(I18N.locale());
  return String(Math.round(v));
}
function gfxValText(s,v){ if(s.kind==='Toggle')return +v?t('gfx.on'):t('gfx.off'); if(s.kind==='Enum')return enumLabel(s,v); return gfxNum(s,v); }
let _gfxBusy=false, _gfxResult=null;
function gfxBar(){ return {status:document.getElementById('gfxSelInfo'),apply:document.getElementById('gfxApply'),cancel:document.getElementById('gfxCancel')}; }
function gfxUpdateDirty(){ const bar=gfxBar(); if(!bar.status)return;
  const n=GFX.filter(s=>s._orig!==undefined&&s.value!==s._orig).length;
  updateActionBar(bar,{n,busy:_gfxBusy,ready:GFX.length>0,pendingKey:'act.notAppliedN',applyKey:'act.applyN',baseKey:'common.apply',result:_gfxResult}); }
async function loadGraphics(preserve=false){
  const drafts=new Map(GFX.map(x=>[x.file+':'+x.key,{value:x.value,_orig:x._orig}]));
  const host=document.getElementById('gfxList');
  try{if(!preserve || !_gfxSource.length){ host.innerHTML=skeletonRows(6); host.setAttribute('aria-busy','true'); _gfxSource=(await call('getGraphics')).items; }
    GFX=_gfxSource.map(x=>Object.assign({},I18N.gfx(x),preserve?drafts.get(x.file+':'+x.key):{})); host.innerHTML='';
    const present=[]; GFX.forEach(s=>{const c=gfxCat(s); if(!present.includes(c))present.push(c);});
    const order=[...GFXCATS.filter(c=>present.includes(c)), ...present.filter(c=>!GFXCATS.includes(c))];
    const cards={};
    order.forEach(cat=>{
      const title=document.createElement('div'); title.className='optblock-title'; title.textContent=gfxCatLabel(cat); host.appendChild(title);
      const card=document.createElement('div'); card.className='card'; host.appendChild(card); cards[cat]=card;
    });
    GFX.forEach((s,idx)=>{
      const row=document.createElement('div'); row.className='row setting gfx-row';
      const steps=s.options?(s.options.length-1):(s.kind==='Toggle'?1:Math.round((s.max-s.min)/s.step));
      const tip=(s.qualityHint||'').replace(/"/g,'&quot;');
      row.innerHTML=`<div class="main"><div class="name">${s.label}<button class="info" data-tip="${tip}" aria-label="${tip}">${INFO_SVG}</button></div>
        <div class="hint">${t('gfx.estimate')} ${s.fpsHint}</div></div>
        <div class="gfx-ctl"><span class="gfx-track"><input type="range" min="0" max="${steps}" step="1" value="${valToStep(s,s.value)}" id="gr${idx}" aria-label="${(s.label||'').replace(/"/g,'&quot;')}"></span>
        <span class="gfx-valbox"><span class="val num" id="gv${idx}">${gfxValText(s,s.value)}</span><span class="gfx-was" id="gw${idx}" hidden></span></span></div>`;
      (cards[gfxCat(s)]||host).appendChild(row);
      const inp=row.querySelector('input');
      if(!preserve || s._orig===undefined) s._orig=s.value;
      // Маркер «изменено»: значение и «было: X» цветом draft, метка исходного значения на треке.
      const paint=()=>{const v=stepToVal(s,+inp.value); s.value=v;
        inp.style.setProperty('--p',(inp.value/steps*100)+'%');
        const label=gfxValText(s,v), changed=s._orig!==undefined&&v!==s._orig;
        document.getElementById('gv'+idx).textContent=label;
        inp.setAttribute('aria-valuetext',label);
        row.classList.toggle('is-changed',changed);
        row.style.setProperty('--of',String(steps?valToStep(s,s._orig)/steps:0));
        const was=document.getElementById('gw'+idx);
        was.hidden=!changed; was.textContent=changed?t('gfx.was').replace('{v}',gfxValText(s,s._orig)):'';};
      s._paint=paint; inp.oninput=()=>{paint();_gfxResult=null;gfxUpdateDirty();}; paint();
      // Значение, округлённое до шага слайдера, считается исходным (иначе «изменено» без действий пользователя).
      if(!preserve || drafts.get(s.file+':'+s.key)===undefined){ s._orig=s.value; paint(); }
    });
    host.setAttribute('aria-busy','false');
    if(!GFX.length) showEmpty(host,t('gfx.emptyTitle'),t('gfx.emptyText'));
    gfxUpdateDirty();
  }catch(e){ GFX=[]; showStateError(host,t('gfx.errTitle'),e.message,()=>loadGraphics()); gfxUpdateDirty(); }
}
function valToStep(s,v){ if(s.options){ if(s.optionValues){let i=s.optionValues.indexOf(v); if(i>=0)return i; let best=0,bd=1e9;s.optionValues.forEach((ov,idx)=>{if(Math.abs(ov-v)<bd){bd=Math.abs(ov-v);best=idx}});return best;} return Math.round(v);} if(s.kind==='Toggle')return +v?1:0; return Math.round((v-s.min)/s.step); }
function stepToVal(s,st){ if(s.options){ if(s.optionValues)return s.optionValues[st]; return st;} if(s.kind==='Toggle')return st; return +(s.min+st*s.step).toFixed(2); }
// Установка значения слайдера через его обработчик: обновляет подпись, маркер и счётчик изменений.
function gfxSetValue(idx,value){
  const s=GFX[idx], inp=document.getElementById('gr'+idx); if(!s||!inp) return;
  inp.value=valToStep(s,value); inp.oninput&&inp.oninput();
}
// «Значения DayZ по умолчанию»: только меняет черновик, ничего не записывает.
document.getElementById('gfxReset').onclick=()=>{
  GFX.forEach((s,idx)=>gfxSetValue(idx,s.default)); _gfxResult=null; gfxUpdateDirty();
  toast(t('gfx.resetDraft'),'info');
};
// «Отменить изменения»: возвращает слайдеры к сохранённым значениям, только в интерфейсе.
document.getElementById('gfxCancel').onclick=()=>{
  GFX.forEach((s,idx)=>{ if(s._orig!==undefined&&s.value!==s._orig) gfxSetValue(idx,s._orig); });
  _gfxResult=null; gfxUpdateDirty(); toast(t('act.discarded'),'info');
};
document.getElementById('gfxApply').onclick=async()=>{
  const btn=document.getElementById('gfxApply'); if(_gfxBusy||btn.disabled) return;
  const ch=GFX.filter(s=>s._orig!==undefined&&s.value!==s._orig).map(s=>({key:s.key,file:s.file,value:s.value}));
  if(!ch.length){ toast(t('gfx.noChanges'),'info'); return; }
  _gfxBusy=true; setButtonBusy(btn,true,t('opt.applying')); document.getElementById('gfxCancel').disabled=true;
  try{
    await call('applyGraphics',JSON.stringify(ch));
    GFX.forEach(s=>{ s._orig=s.value; if(s._paint) s._paint(); });
    _gfxResult={kind:'ok',text:t('gfx.applied')+': '+ch.length};
    toast(t('gfx.applied'),'success');
  }catch(e){
    _gfxResult={kind:'error',text:t('gfx.applyFail')+': '+e.message};
    toast(e.message,'error');
  }finally{ _gfxBusy=false; setButtonBusy(btn,false); gfxUpdateDirty(); }
};

// Нужно ли действие, чтобы привести твик к желаемому состоянию тумблера.
// Только Applied считается включённым; остальные состояния не образуют отдельный режим.
function optPending(want,state,canRestore=false){ return state!=='Unsupported' && (want ? state!=='Applied' : canRestore && state==='Applied'); }
// Состояние раздела «Оптимизация»: ошибки последнего применения (по id, в пределах сессии), итог, пресет, поиск.
let _optErrors=new Map(), _optResult=null, _optRunning=new Set(), _optBusy=false, _optPreset=null;
function renderOptPending(list){
  const container=document.getElementById('optPendingCounts');if(container)container.hidden=list.length===0;
  for(const [id,kind,key] of [['optWillApply','apply','opt.willApply'],['optWillRevert','revert','opt.willRevert']]){
    const row=document.getElementById(id),label=document.getElementById(id+'Text');
    if(!row||!label)continue;
    const count=list.filter(item=>item.kind===kind).length;
    row.hidden=count===0;label.textContent=t(key).replace('{n}',count);
  }
}
// ---- updateOptSelInfo block ----
function updateOptSelInfo(){
  const host=document.getElementById('winTweaks'),drafts=new Map();
  host.querySelectorAll('.sw[data-id]').forEach(sw=>{
    const want=sw.classList.contains('on'), state=sw.dataset.applied;
    if(!sw.classList.contains('disabled')) drafts.set(sw.dataset.id,want);
    setOptRowState(sw,want,state);
  });
  // Черновик: единая модель OptimizationDashboard.pending (то же правило, что optPending).
  const list=OptimizationDashboard.pending(_tweakSource,drafts);
  renderOptPending(_optDataReady?list:[]);
  const apply=document.getElementById('btnApplyTweaks'),cancel=document.getElementById('optCancel');
  apply.textContent=t('common.apply');
  apply.disabled=_optBusy||!_optDataReady||!list.length;
  cancel.disabled=_optBusy||!list.length;
  optSyncPresets();
  renderOptOverview();
}
// ---- /updateOptSelInfo block ----
// Выбранный набор: после ручного изменения тумблера выбор снимается. Набор меняет только черновик.
function optSetPreset(kind){
  _optPreset=kind;
  optSyncPresets();
}
function optOnManualChange(){ if(_optPreset) optSetPreset(null); _optResult=null; }
function setSwitchLabel(sw,status,key){
  if(key)sw.dataset.statusKey=key;
  const name=sw.closest('.row')?.querySelector('.opt-tweak-name')?.textContent.trim()||'';
  sw.title=status;
  sw.setAttribute('aria-label',name?`${name}: ${status}`:status);
}
// Состояние — цвет переключателя; ошибки и ограничения — компактная подсказка.
function setOptRowState(sw,want,state){
  const row=sw.closest('.row');if(!row)return;
  const disabled=sw.classList.contains('disabled'),running=_optRunning.has(sw.dataset.id);
  const pending=!disabled&&optPending(want,state,sw.dataset.canRestore==='true'),error=_optErrors.get(sw.dataset.id);
  sw.dataset.state=pending?'draft':state==='Applied'?'applied':'off';
  sw.setAttribute('aria-busy',String(running));sw.setAttribute('aria-disabled',String(disabled||_optBusy));
  row.classList.toggle('has-error',!!error);row.classList.toggle('is-running',running);row.dataset.state=sw.dataset.state;
  const key=running?'st.running':state==='Unsupported'?'st.unavailable':disabled?'st.inDev':pending?(want?'st.draftApply':'st.draftRevert'):state==='Applied'?'st.applied':'st.notApplied';
  setSwitchLabel(sw,t(key));optUpdateWarning(row,sw,error);
}
const OPTCATS=MenuConfig.menus.opt.map(item=>item.id);
const OPTCAT={
  DataUsageOnDemand:'Сеть',DisableMapUpdates:'Службы и безопасность',HideSettingsHome:'Система и питание',
  DisableXboxGameBar:'Игровые функции Windows', DisableGameDvr:'Игровые функции Windows', EnableGameMode:'Игровые функции Windows', DisableVisualEffects:'Игровые функции Windows', GamingResponsiveness:'Игровые функции Windows',
  DayZProcessPriority:'CPU и планирование', AutoCpuAffinity:'CPU и планирование', CpuSets:'CPU и планирование', DisableCoreParking:'CPU и планирование', HeterogeneousScheduling:'CPU и планирование', Win32PrioritySeparation:'CPU и планирование', SteamLaunchOptions:'CPU и планирование',
  DisableHags:'Графика и ввод', DisablePcieLpm:'Графика и ввод', DisableExclusiveFullscreen:'Графика и ввод',
  DisableMouseAcceleration:'Графика и ввод', DisableUsbSelectiveSuspend:'Графика и ввод',
  DisableNagle:'Сеть', DisableDrtp:'Сеть', TcpOptimization:'Сеть', QosReservableBandwidth:'Сеть',
  AutoPagefile:'Система и питание', AutoGcBuffer:'Система и питание', DisableUnusedServices:'Службы и безопасность',
  DisableHibernation:'Система и питание', DisablePowerThrottling:'Система и питание',
  WindowsPowerPlan:'Система и питание', DisableSysMain:'Система и питание', DisableHvci:'Система и питание', CleanStartup:'Система и питание', DisableStorageSense:'Система и питание', DisableDeliveryOptP2P:'Система и питание', ExplorerThisPc:'Система и питание',
  DisableTelemetryPolicy:'Приватность и телеметрия', DisableActivityHistory:'Приватность и телеметрия', DisableLocationService:'Приватность и телеметрия', DisableBackgroundApps:'Приватность и телеметрия', DisableTipsSuggestions:'Приватность и телеметрия',
  DisableAdvertisingId:'Приватность и телеметрия', DisableTailoredExperiences:'Приватность и телеметрия', DisableWindowsErrorReporting:'Приватность и телеметрия', DisableCeip:'Приватность и телеметрия', DisableCompatAppraiser:'Приватность и телеметрия', DisableFeedback:'Приватность и телеметрия', DisableWebSearchInStart:'Приватность и телеметрия', DisableCloudContent:'Приватность и телеметрия', DisableInputCollection:'Приватность и телеметрия', DisableOnlineSpeech:'Приватность и телеметрия',
  DisableXboxServices:'Службы и безопасность', DisableWindowsSearch:'Службы и безопасность', DisableSensorServices:'Службы и безопасность', DisableBiometrics:'Службы и безопасность',
  DefenderExclusion:'Службы и безопасность', DisableRemoteDesktop:'Службы и безопасность'
};
function optCat(x){ if(['DisableTipsSuggestions','DisableAdvertisingId','DisableTailoredExperiences','DisableCloudContent','DisableExplorerAds','DisableStartAccountNotifications','HideStartRecommendations'].includes(x.id))return 'Реклама и предложения'; return OPTCAT[x.id] || (x.manualOnly?'Приватность и телеметрия':'Прочее'); }
// Отображаемая подпись категории оптимизации (внутренний ключ - русский).
function optCatLabel(cat){ return cat==='Прочее' ? t('cat.other') : (cat==='Все' ? t('cat.all') : t('optcat.'+cat)); }
// Описание и предупреждения доступны с мыши, клавиатуры и по нажатию.
function optShortDescription(value){
  const text=String(value||'').replace(/\s+/g,' ').trim();
  return text.length>280?text.slice(0,277).replace(/\s+\S*$/,'')+'…':text;
}
function optHelpButton(button){
  const tip=document.createElement('div');tip.className='opt-tooltip';tip.id='optTip'+(++_dlgSeq);tip.setAttribute('role','tooltip');
  let pinned=false;
  const show=()=>{
    tip.textContent=button.dataset.tip;document.body.appendChild(tip);button.setAttribute('aria-describedby',tip.id);
    const box=button.getBoundingClientRect(),bounds=tip.getBoundingClientRect();
    tip.style.left=Math.max(8,Math.min(box.left,window.innerWidth-bounds.width-8))+'px';
    tip.style.top=(box.bottom+bounds.height+12<window.innerHeight?box.bottom+6:Math.max(8,box.top-bounds.height-6))+'px';
  };
  const hide=()=>{tip.remove();button.removeAttribute('aria-describedby');};
  button.addEventListener('mouseenter',show);
  button.addEventListener('mouseleave',()=>{if(!pinned&&document.activeElement!==button)hide();});
  button.addEventListener('focus',show);button.addEventListener('blur',()=>{pinned=false;hide();});
  button.addEventListener('click',()=>{pinned=!pinned;if(pinned)show();else hide();});
  button.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();pinned=false;hide();}});
}
function optUpdateWarning(row,sw,error){
  const info=row.querySelector('.opt-info');if(!info)return;
  info.dataset.tip=info.dataset.description;info.setAttribute('aria-label',info.dataset.tip);
  row.dataset.reason=[sw.dataset.warning,error?t('opt.lastError')+' '+error:''].filter(Boolean).join(' · ');
  if(row._reasonTooltip){row._reasonTooltip.refresh();return;}
  const tip=document.createElement('div');tip.className='opt-tooltip';tip.id='optReason'+(++_dlgSeq);tip.setAttribute('role','tooltip');
  let hovering=false;
  const hide=()=>{tip.remove();sw.removeAttribute('aria-describedby');};
  const refresh=()=>{
    if(!row.dataset.reason||(!hovering&&document.activeElement!==sw)){hide();return;}
    tip.textContent=row.dataset.reason;document.body.appendChild(tip);sw.setAttribute('aria-describedby',tip.id);
    const box=sw.getBoundingClientRect(),bounds=tip.getBoundingClientRect();
    tip.style.left=Math.max(8,Math.min(box.right-bounds.width,window.innerWidth-bounds.width-8))+'px';
    tip.style.top=(box.bottom+bounds.height+12<window.innerHeight?box.bottom+6:Math.max(8,box.top-bounds.height-6))+'px';
  };
  row._reasonTooltip={refresh};
  row.addEventListener('mouseover',e=>{hovering=!e.target.closest('.opt-info');if(hovering)refresh();else hide();});
  row.addEventListener('mouseleave',()=>{hovering=false;hide();});
  sw.addEventListener('focus',refresh);sw.addEventListener('blur',hide);
  row.addEventListener('keydown',e=>{if(e.key==='Escape'){hovering=false;hide();}});
}
function optRow(x){
  const on=x.state==='Applied',available=x.implemented&&x.state!=='Unsupported';
  const row=document.createElement('div');row.className='row setting opt-tweak-row';
  const warnings=[];
  if(x.diagnostic)warnings.push(I18N.logText(x.diagnostic));
  if(OPT_RISKY.has(x.id))warnings.push(t('opt.risky'));
  if(!available)warnings.push(t(x.implemented?'opt.unavailable':'opt.inDev'));
  const description=optShortDescription(x.description);
  // Подсказка объясняет действие твика; предупреждения доступны отдельно.
  const details=[description,x.manualOnly?t('opt.manualBadge'):''].filter(Boolean).join(' · ');
  row.dataset.search=[x.name,x.description,x.impact].filter(Boolean).join(' ').toLocaleLowerCase();
  row.innerHTML=`<div class="main"><div class="name"><span class="opt-tweak-name">${escAttr(x.name)}</span><button type="button" class="opt-info" data-description="${escAttr(details)}" data-tip="${escAttr(details)}" aria-label="${escAttr(details)}"><span class="opt-info-mark" aria-hidden="true"></span></button></div></div><div class="opt-row-controls"><div class="sw ${on?'on':''} ${available?'':'disabled'}" aria-disabled="${!available}"></div></div>`;
  const sw=row.querySelector('.sw');
  sw.dataset.id=x.id;sw.dataset.manualOnly=String(!!x.manualOnly);sw.dataset.applied=x.state;sw.dataset.canRestore=String(x.canRestore===true);sw.dataset.warning=warnings.join(' · ');
  row.querySelectorAll('.opt-info').forEach(optHelpButton);optUpdateWarning(row,sw,_optErrors.get(x.id));
  if(available)sw.onclick=()=>{
    if(_optBusy)return;
    if(sw.classList.contains('on')&&x.state==='Applied'&&sw.dataset.canRestore!=='true'){
      optUpdateWarning(row,sw,_optErrors.get(x.id));return;
    }
    if(typeof optOnManualChange==='function')optOnManualChange();
    sw.classList.toggle('on');updateOptSelInfo();
  };
  return row;
}
let _tweakSource=[],_optDataReady=false,_optLoading=false;
async function loadWinTweaks(preserve=false){
  document.querySelectorAll('.opt-tooltip').forEach(tip=>tip.remove());
  const drafts=new Map([...document.querySelectorAll('#winTweaks .sw[data-id]')].map(sw=>[sw.dataset.id,{want:sw.classList.contains('on'),state:sw.dataset.applied}]));
  const host=document.getElementById('winTweaks');
  try{if(!preserve || !_tweakSource.length){_optLoading=true;_optDataReady=false;renderOptOverview();host.innerHTML=skeletonRows(7);host.setAttribute('aria-busy','true');_tweakSource=await call('getWindowsTweaks');}
    _optDataReady=Array.isArray(_tweakSource);_optLoading=false;if(!_optDataReady)throw new Error(t('opt.ui.loadFailed'));
    if(_optResult&&_optResult.load) _optResult=null;
    const items=_tweakSource.map(x=>I18N.tweak(x)); host.innerHTML='';
    if(!items.length)showEmpty(host,t('opt.emptyTitle'),t('opt.emptyText'));
    const groups={}; items.forEach(x=>{ const c=optCat(x); (groups[c]=groups[c]||[]).push(x); });
    const order=[...OPTCATS.filter(c=>groups[c]||c==='Система и питание'), ...Object.keys(groups).filter(c=>!OPTCATS.includes(c))];
    order.forEach(cat=>{
      const card=document.createElement('div'); card.className='card'; card.dataset.cat=cat;
      (groups[cat]||[]).forEach(item=>card.appendChild(optRow(item)));
      host.appendChild(card);
    });
    host.setAttribute('aria-busy','false');
    if(preserve) host.querySelectorAll('.sw[data-id]').forEach(sw=>{
      const draft=drafts.get(sw.dataset.id); if(!draft)return;
      sw.classList.toggle('on',draft.want); sw.dataset.applied=draft.state;
    });
    buildOptSide(order);
    applyOptCatFilter();
    updateOptSelInfo();
  }catch(e){_optDataReady=false;_optLoading=false;renderOptOverview();showStateError(host,t('opt.errTitle'),e.message,()=>loadWinTweaks());
    _optResult={kind:'error',text:t('opt.errTitle'),load:true};updateOptSelInfo();}
}

// Внутреннее боковое меню «Оптимизации»: категории твиков + «Автозагрузки»
let _optCat='Игровые функции Windows';
let _optSection='Игровые функции Windows';
const OPT_STARTUP_KEY='__startup__';
const OPT_POWER_KEY='__power__';
const OPT_CLEAN_KEY='__clean__';
const OPT_SPECIAL=MenuConfig.menus.maintenance.map(item=>[item.id,item.label]);
function renderOptOverview(){
  const data=OptimizationDashboard.summarize(_optDataReady?_tweakSource:null,optCat),ready=_optDataReady;
  const byId=id=>document.getElementById(id);
  const set=(id,value)=>{const el=byId(id);if(el)el.textContent=value;};
  const summary=byId('optSummary'); if(summary) summary.setAttribute('aria-busy',String(_optLoading));
  set('optSummaryApplied',ready?t('opt.sum.applied').replace('{a}',data.applied).replace('{t}',data.total):(_optLoading?t('common.loading'):t('opt.panel.noData')));
  const unknown=byId('optUnknownCount');if(unknown){unknown.hidden=!ready||!data.unknown;unknown.textContent=t('opt.panel.unknown').replace('{n}',data.unknown);}
  document.querySelectorAll('#optSide .opt-category-item').forEach(button=>{
    const stat=data.categories.get(button.dataset.key);if(!stat)return;
    button.querySelector('.opt-category-counter').textContent=stat.total?`${stat.applied}/${stat.total}`:'-';
    button.querySelector('.opt-category-progress>span').style.width=(stat.total?100*stat.applied/stat.total:0)+'%';
    button.setAttribute('aria-label',`${optCatLabel(button.dataset.key)}: ${stat.applied} / ${stat.total} ${t('opt.ui.applied')}`);
  });
}
function buildOptSide(cats){
  if(!cats.includes(_optSection)){_optSection=cats[0]||'';_optCat=_optSection;}
  if(typeof navigationRender==='function')navigationRender('opt',cats);
}
function selectOptSection(key){
  if([OPT_STARTUP_KEY,OPT_POWER_KEY,OPT_CLEAN_KEY].includes(key)){showPage('maintenance');selectMaintenance(key);return;}
  const changed=_optSection!==key;
  _optSection=key;_optCat=key;
  if(typeof navigationSync==='function')navigationSync();
  _optCat=key; applyOptCatFilter();
  // Другая категория - страница в начало (одна прокрутка, 12.4).
  if(changed){ const page=document.getElementById('optim'); if(page) page.scrollTop=0;animateOptRows(); }
}
let _optRowAnimations=[];
function animateOptRows(){
  _optRowAnimations.forEach(animation=>animation.cancel());_optRowAnimations=[];
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.activeElement?.matches(':focus-visible'))return;
  const page=document.getElementById('optim');if(!page)return;
  const bottom=page.getBoundingClientRect().bottom;
  const rows=[...document.querySelectorAll('#winTweaks .opt-tweak-row')].filter(row=>row.getClientRects().length&&row.getBoundingClientRect().top<bottom);
  const style=getComputedStyle(page),duration=parseFloat(style.getPropertyValue('--dur-3'))||260,easing=style.getPropertyValue('--ease-out').trim()||'ease-out';
  rows.forEach((row,index)=>_optRowAnimations.push(row.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration,delay:60+index*75,easing,fill:'backwards'})));
}
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{_optRowAnimations.forEach(animation=>animation.cancel());_optRowAnimations=[];});
// Показывать твики выбранной категории.
function optApplyFilter(){
  const host=document.getElementById('winTweaks'); if(!host) return;
  const cards=[...host.querySelectorAll('[data-cat]')];
  cards.forEach(card=>{
    card.style.display=(_optCat==='Все'||card.dataset.cat===_optCat)?'':'none';
  });
}
function applyOptCatFilter(){ optApplyFilter(); }
window.suiteFilterTweaks=optApplyFilter;

// Пресеты: выбирают состояния тумблеров (применение - по кнопке «Применить»)
const OPT_OPTIMAL_SKIP=new Set(['DefenderExclusion','DisableRemoteDesktop','DisableWindowsSearch','DisableBiometrics','DisableSensorServices','DisableHvci']);
// Рискованные/ситуативные твики: включаются только в «Все, включая рискованные», не в «Расширенный».
const OPT_RISKY=new Set(['DefenderExclusion','DisableHvci','DisableNagle']);
// Уровни: standard=всё выкл, optimal=безопасный набор, max=агрессивно (кроме рискованных), extreme=всё вкл.
function applyOptPreset(kind){
  let kept=0;
  document.querySelectorAll('#winTweaks .sw[data-id]').forEach(sw=>{
    if(sw.classList.contains('disabled')) return;
    if(sw.dataset.manualOnly==='true' && kind!=='standard' && kind!=='default') return;
    let on;
    if(kind==='standard'||kind==='default') on=false;
    else if(kind==='optimal') on=!OPT_OPTIMAL_SKIP.has(sw.dataset.id);
    else if(kind==='max') on=!OPT_RISKY.has(sw.dataset.id);
    else on=true; // extreme
    if(!on && sw.dataset.applied==='Applied' && sw.dataset.canRestore!=='true'){on=true;kept++;}
    sw.classList.toggle('on',on);
  });
  updateOptSelInfo();
  toast(kind==='standard'||kind==='default'?t('opt.presetStandardMsg')
    :kind==='optimal'?t('opt.presetOptimalMsg')
    :kind==='max'?t('opt.presetMaxMsg')
    :t('opt.presetExtremeMsg'),'info');
  if(kept) toast(t('opt.keptExisting')+' '+kept,'info');
}
// Наборы в правой панели заполняют только черновик.
const OPT_PRESETS=['standard','optimal','max'];
function optChoosePreset(kind){
  if(!OPT_PRESETS.includes(kind)||_optBusy) return;
  applyOptPreset(kind);
  optSetPreset(kind); _optResult=null; updateOptSelInfo();
}
function optSyncPresets(){
  document.querySelectorAll('#optPresetSegments [data-preset]').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.preset===_optPreset));button.disabled=_optBusy||!_optDataReady;
  });
  const refresh=document.querySelector('#optPresetSegments .opt-preset-refresh');
  if(refresh) refresh.disabled=_optBusy||_optLoading;
}
function initOptPresets(){
  const segments=document.getElementById('optPresetSegments');
  if(segments){
    const icons={standard:'presetDefault',optimal:'presetOptimal',max:'presetMax'};
    segments.setAttribute('aria-label',t('opt.preset.aria'));segments.innerHTML='';
    OPT_PRESETS.forEach(kind=>{
      const button=document.createElement('button');button.type='button';button.dataset.preset=kind;button.className='opt-preset-segment';
      button.innerHTML=MenuConfig.svg(icons[kind])+`<span>${escAttr(t('opt.preset.'+kind))}</span>`;
      button.title=t('opt.preset.'+kind+'Sub');button.onclick=()=>optChoosePreset(kind);segments.appendChild(button);
    });
    const divider=document.createElement('span');divider.className='opt-preset-div';divider.setAttribute('aria-hidden','true');segments.appendChild(divider);
    const refresh=document.createElement('button');refresh.type='button';refresh.className='opt-preset-segment opt-preset-refresh';
    refresh.innerHTML=MenuConfig.svg('refresh')+`<span>${escAttr(t('common.refresh'))}</span>`;
    refresh.title=t('common.refresh');refresh.onclick=()=>{ if(!_optBusy) loadWinTweaks(); };segments.appendChild(refresh);
  }
  optSyncPresets();
}
initOptPresets();

// ===== Автозагрузки =====
function esc(s){ const d=document.createElement('div'); d.textContent=s==null?'':String(s); return d.innerHTML; }
// Экранирование для значения HTML-атрибута (esc не экранирует кавычки).
function escAttr(s){ return esc(s).replace(/"/g,'&quot;'); }
// Пропускаем только безопасные схемы для аватара (data:image или https), иначе пусто.
function safeImgUrl(u){ u=String(u||''); return /^(data:image\/|https:\/\/)/i.test(u) ? u : ''; }
let _startupItems=[],_startupBusy=false,_startupLoading=false,_startupReady=false,_startupStatus='',_startupMissing=0,_startupSaved=0;
const _startupDraft=new Map();
function stageStartupEnabled(id,enabled){
  if(_startupBusy||_startupLoading)return;
  const item=_startupItems.find(it=>it.id===id);if(!item)return;
  const draft=_startupDraft.get(id)||{};
  if(draft.delete)return;
  if(enabled===!!item.enabled)delete draft.enabled;else draft.enabled=enabled;
  if(Object.keys(draft).length)_startupDraft.set(id,draft);else _startupDraft.delete(id);
  _startupStatus='';_startupSaved=0;syncStartupDraft();
}
function stageStartupDelete(id){
  if(_startupBusy||_startupLoading||!_startupItems.some(it=>it.id===id))return;
  const draft=_startupDraft.get(id)||{};
  if(draft.delete)delete draft.delete;else draft.delete=true;
  if(Object.keys(draft).length)_startupDraft.set(id,draft);else _startupDraft.delete(id);
  _startupStatus='';_startupSaved=0;syncStartupDraft();
}
function syncStartupDraft(){
  const locked=_startupBusy||_startupLoading;
  const apply=document.getElementById('startupApply'),refresh=document.getElementById('startupRefresh'),status=document.getElementById('startupStatus');
  if(apply)apply.disabled=locked||!_startupReady||!_startupDraft.size;
  if(refresh)refresh.disabled=locked;
  if(status)status.textContent=[_startupLoading?t('common.loading'):_startupBusy?t('draft.saving'):_startupStatus?t(_startupStatus):'',_startupSaved&&_startupDraft.size?t('startup.partial').replace('{a}',_startupSaved).replace('{n}',_startupDraft.size):t('draft.pending').replace('{n}',_startupDraft.size),_startupMissing?t('startup.missing').replace('{n}',_startupMissing):''].filter(Boolean).join(' · ');
  document.getElementById('startupList')?.setAttribute('aria-busy',String(locked));
  document.querySelectorAll('#startupList .row[data-startup-id]').forEach(row=>{
    const item=_startupItems.find(it=>it.id===row.dataset.startupId);if(!item)return;
    const draft=_startupDraft.get(item.id),deleted=!!draft?.delete,on=draft?.enabled??!!item.enabled;
    row.classList.toggle('startup-pending-delete',deleted);
    const sw=row.querySelector('.sw');sw.classList.toggle('on',on);sw.setAttribute('aria-disabled',String(locked||deleted||!_startupReady));
    setSwitchLabel(sw,on?t('common.on'):t('common.off'),on?'common.on':'common.off');
    const del=row.querySelector('.su-del');del.disabled=locked||!_startupReady;
    del.dataset.i18n=deleted?'startup.undoDelete':'common.delete';del.textContent=t(del.dataset.i18n);
    const note=row.querySelector('.su-pending');note.hidden=!deleted;
  });
}
function renderStartup(){
  const host=document.getElementById('startupList');if(!host)return;
  if(!_startupItems.length){showEmpty(host,t('startup.none'));syncStartupDraft();return;}
  const groups=new Map();_startupItems.forEach(it=>{if(!groups.has(it.source))groups.set(it.source,[]);groups.get(it.source).push(it);});
  host.innerHTML='';
  for(const [src,items] of groups){
    const title=document.createElement('div');title.className='optblock-title';title.textContent=I18N.td(src);title.setAttribute('data-i18n-data',src);host.appendChild(title);
    const card=document.createElement('div');card.className='card';items.forEach(it=>card.appendChild(startupRow(it)));host.appendChild(card);
  }
  syncStartupDraft();
}
async function loadStartup(){
  if(_startupBusy||_startupLoading)return;
  const host=document.getElementById('startupList');if(!host)return;
  const hadList=_startupReady||_startupItems.length>0;
  _startupLoading=true;syncStartupDraft();if(!hadList)host.innerHTML=skeletonRows(4);host.setAttribute('aria-busy','true');
  try{
    const items=await call('getStartupItems');if(!Array.isArray(items))throw new Error(t('startup.loadFail'));
    _startupItems=items;_startupMissing=0;
    for(const [id,draft] of _startupDraft){
      const item=items.find(it=>it.id===id);
      if(!item){_startupDraft.delete(id);_startupMissing++;continue;}
      if(draft.enabled===!!item.enabled)delete draft.enabled;
      if(!Object.keys(draft).length)_startupDraft.delete(id);
    }
    _startupReady=true;_startupStatus='';renderStartup();
  }catch(e){_startupReady=false;_startupStatus='startup.loadFail';if(hadList)toast(e.message||t('startup.loadFail'),'error');else showStateError(host,t('startup.loadFail'),e.message,loadStartup);}
  finally{_startupLoading=false;host.setAttribute('aria-busy','false');syncStartupDraft();}
}
async function applyStartupDraft(){
  if(_startupBusy||_startupLoading||!_startupReady||!_startupDraft.size)return;
  _startupBusy=true;_startupStatus='';_startupSaved=0;syncStartupDraft();
  let failedName='';
  try{
    for(const [id,draft] of [..._startupDraft]){
      const item=_startupItems.find(it=>it.id===id);failedName=item?.name||id;if(!item)throw new Error(t('startup.loadFail'));
      if(draft.delete){
        const confirmed=await new Promise(resolve=>confirmModal(t('startup.delT'),t('startup.delB').replace('{n}',esc(item.name)),t('common.delete'),()=>resolve(true),{danger:true,onCancel:()=>resolve(false)}));
        if(!confirmed)return;
      }
      const result=draft.delete?await call('deleteStartupItem',id):await call('setStartupEnabled',id,draft.enabled);
      if(result?.ok===false||result?.success===false)throw new Error(result.message||t('startup.changeFail'));
      if(draft.delete)_startupItems=_startupItems.filter(it=>it.id!==id);else item.enabled=draft.enabled;
      _startupDraft.delete(id);_startupSaved++;renderStartup();
    }
    _startupStatus='draft.saved';toast(t('draft.saved'),'success');
  }catch(e){_startupStatus='draft.failed';toast(failedName+': '+(e.message||t('startup.changeFail')),'error');}
  finally{_startupBusy=false;syncStartupDraft();}
}
function startupRow(it){
  const row=document.createElement('div');row.className='row';row.dataset.startupId=it.id;
  row.innerHTML=`<div class="main"><div class="name">${esc(it.name)}</div>
    <div class="hint"><span data-i18n-data="${escAttr(it.scope)}">${esc(I18N.td(it.scope))}</span> · <span class="su-cmd">${esc(it.command)}</span></div>
    <div class="hint su-pending" hidden data-i18n="startup.pendingDelete">${t('startup.pendingDelete')}</div></div>
    <div class="sw ${it.enabled?'on':''}"></div><button type="button" class="bbtn ghost-min su-del" data-i18n="common.delete">${t('common.delete')}</button>`;
  const sw=row.querySelector('.sw'),labelId='startup-label-'+encodeURIComponent(it.id||it.name);
  row.querySelector('.name').setAttribute('id',labelId);sw.setAttribute('aria-labelledby',labelId);
  sw.onclick=()=>{if(sw.getAttribute('aria-disabled')!=='true')stageStartupEnabled(it.id,!sw.classList.contains('on'));};
  row.querySelector('.su-del').onclick=()=>stageStartupDelete(it.id);return row;
}
document.getElementById('startupRefresh')?.addEventListener('click',loadStartup);
document.getElementById('startupApply')?.addEventListener('click',applyStartupDraft);

// ===== Электропитание =====
let _powerSchemes=[],_powerDraftScheme=null,_powerBusy=false,_powerLoading=false;
function syncPowerDraft(){
  const apply=document.getElementById('powerApply'),refresh=document.getElementById('powerRefresh');
  if(apply)apply.disabled=_powerBusy||_powerLoading||!_powerDraftScheme;
  if(refresh)refresh.disabled=_powerBusy||_powerLoading;
  document.querySelectorAll('#powerSchemes .pw-use').forEach(button=>{
    const scheme=_powerSchemes.find(item=>item.guid===button.dataset.guid);
    button.disabled=_powerBusy||_powerLoading||(!_powerDraftScheme&&!!scheme?.active);
    button.setAttribute('aria-pressed',String(button.dataset.guid===_powerDraftScheme));button.classList.toggle('on',button.dataset.guid===_powerDraftScheme);
  });
  document.querySelectorAll('#powerSchemes .pw-del').forEach(button=>button.disabled=_powerBusy||_powerLoading||!!_powerSchemes.find(s=>s.guid===button.dataset.guid)?.active);
}
function renderPowerSchemes(){
  const host=document.getElementById('powerSchemes');if(!host)return;
  if(!_powerSchemes.length){showEmpty(host,t('power.none'));return;}
  const card=document.createElement('div');card.className='card';_powerSchemes.forEach(s=>card.appendChild(powerSchemeRow(s)));host.innerHTML='';host.appendChild(card);syncPowerDraft();
}
async function applyPowerDraft(){
  if(_powerBusy||_powerLoading||!_powerDraftScheme)return;
  _powerBusy=true;syncPowerDraft();
  try{
    const guid=_powerDraftScheme,result=await call('setPowerScheme',guid);
    if(result?.ok===false||result?.success===false)throw new Error(result.message||t('power.activateFail'));
    _powerSchemes.forEach(s=>s.active=s.guid===guid);_powerDraftScheme=null;renderPowerSchemes();toast(t('power.activated'),'success');
  }catch(e){toast(e.message||t('power.activateFail'),'error');}
  finally{_powerBusy=false;syncPowerDraft();}
}
async function loadPower(){
  if(_powerBusy||_powerLoading)return;
  const host=document.getElementById('powerSchemes');if(!host)return;
  _powerLoading=true;syncPowerDraft();host.innerHTML=skeletonRows(3);host.setAttribute('aria-busy','true');
  try{
    const schemes=await call('getPowerSchemes');if(!Array.isArray(schemes))throw new Error(t('power.loadFail'));
    _powerSchemes=schemes;if(!schemes.some(s=>s.guid===_powerDraftScheme&&!s.active))_powerDraftScheme=null;
    renderPowerSchemes();
  }catch(e){showStateError(host,t('power.loadFail'),e.message,loadPower);}
  finally{_powerLoading=false;host.setAttribute('aria-busy','false');syncPowerDraft();}
}
function powerSchemeRow(s){
  const row=document.createElement('div');row.className='row';
  row.innerHTML=`<div class="main"><div class="name power-scheme-name"><span data-i18n-data="${escAttr(s.name)}">${esc(I18N.td(s.name))}</span>${s.active?`<span class="ostat applied" data-i18n="power.active">${t('power.active')}</span>`:''}</div></div>
    <div class="power-scheme-actions"><button type="button" class="bbtn pw-use" data-i18n="power.use">${t('power.use')}</button>
    <button type="button" class="bbtn ghost-min pw-del" data-i18n="common.delete">${t('common.delete')}</button></div>`;
  row.querySelector('.pw-use').dataset.guid=s.guid;row.querySelector('.pw-del').dataset.guid=s.guid;
  row.querySelector('.pw-use').onclick=()=>{if(_powerBusy||_powerLoading)return;_powerDraftScheme=s.active?null:s.guid;syncPowerDraft();};
  row.querySelector('.pw-del').onclick=()=>{
    if(_powerBusy||_powerLoading||s.active)return;
    confirmModal(t('power.delT'),t('power.delB').replace('{n}',esc(s.name)),t('common.delete'),async()=>{
      if(_powerBusy||_powerLoading)return;
      _powerBusy=true;syncPowerDraft();
      try{const result=await call('deletePowerScheme',s.guid);if(result?.ok===false||result?.success===false)throw new Error(result.message||t('power.delFail'));toast(t('power.deleted'),'success');}
      catch(e){toast(e.message||t('power.delFail'),'error');}
      finally{_powerBusy=false;await loadPower();}
    },{danger:true});
  };return row;
}
document.getElementById('powerRefresh')?.addEventListener('click',loadPower);
document.getElementById('powerApply')?.addEventListener('click',applyPowerDraft);

// ===== Очистка =====
function fmtBytes(b){
  b=Number(b)||0;
  if(b<1024) return b+' '+t('bytes.B');
  const kb=b/1024; if(kb<1024) return kb.toFixed(0)+' '+t('bytes.KB');
  const mb=kb/1024; if(mb<1024) return mb.toFixed(mb<10?1:0)+' '+t('bytes.MB');
  return (mb/1024).toFixed(2)+' '+t('bytes.GB');
}
async function loadClean(){
  const host=document.getElementById('cleanList'); if(!host) return;
  host.innerHTML=`<div class="card"><div class="row muted">${t('clean.scanning')}</div></div>`;
  let items=[];
  try{ items=await call('getCleanupItems'); }
  catch(e){ host.innerHTML=`<div class="card"><div class="row muted">${esc(e.message)}</div></div>`; return; }
  const card=document.createElement('div'); card.className='card';
  items.forEach(it=>card.appendChild(cleanRow(it)));
  host.innerHTML=''; host.appendChild(card);
  updateCleanTotal();
}
function updateCleanTotal(){
  const el=document.getElementById('cleanTotal'); if(!el) return;
  let total=0; document.querySelectorAll('#cleanList .row[data-bytes]').forEach(r=>total+=Number(r.dataset.bytes)||0);
  el.textContent=total>0?(t('clean.canFree')+' '+fmtBytes(total)):t('clean.nothing');
}
function cleanRow(it){
  const display=I18N.clean(it);
  const row=document.createElement('div'); row.className='row'; row.dataset.bytes=Number(it.bytes)||0;
  row.innerHTML=`<div class="main"><div class="name" data-i18n-clean="${escAttr(it.id)}" data-i18n-field="name" data-i18n-source="${escAttr(it.name)}">${esc(display.name)}</div><div class="hint" data-i18n-clean="${escAttr(it.id)}" data-i18n-field="hint" data-i18n-source="${escAttr(it.hint)}">${esc(display.hint)}</div></div>
    <span class="cl-size">${fmtBytes(it.bytes)}</span>
    <button class="bbtn ghost-min cl-clean" data-i18n="clean.item"${Number(it.bytes)>0?'':' disabled'}>${t('clean.item')}</button>`;
  row.querySelector('.cl-clean').onclick=async(e)=>{
    const btn=e.currentTarget; btn.disabled=true; btn.setAttribute('data-i18n','clean.cleaning'); btn.textContent=t('clean.cleaning');
    try{
      const r=await call('cleanupItem',it.id);
      toast(t('clean.freed')+' '+fmtBytes(r&&r.freed),'success');
      // локальное обновление строки вместо полного пересканирования
      row.dataset.bytes=0; row.querySelector('.cl-size').textContent='0 '+t('bytes.B');
      btn.setAttribute('data-i18n','clean.item'); btn.textContent=t('clean.item'); updateCleanTotal();
    }
    catch(err){ toast(err.message||t('clean.cleanFail'),'error'); btn.setAttribute('data-i18n','clean.item'); btn.textContent=t('clean.item'); btn.disabled=false; }
  };
  return row;
}
document.getElementById('cleanRefresh')?.addEventListener('click',loadClean);
document.getElementById('cleanAll')?.addEventListener('click',()=>{
  confirmModal(t('clean.allT'), t('clean.allB'), t('clean.item'), async()=>{
    try{ const r=await call('cleanupAll'); toast(t('clean.freed')+' '+fmtBytes(r&&r.freed),'success'); loadClean(); }
    catch(e){ toast(e.message||t('clean.cleanFail'),'error'); }
  },{danger:true});
});
// «Отменить изменения»: возвращает тумблеры к фактическому состоянию, только в интерфейсе.
function optDiscardDraft(){
  document.querySelectorAll('#winTweaks .sw[data-id]').forEach(sw=>{
    if(sw.classList.contains('disabled')) return;
    sw.classList.toggle('on',sw.dataset.applied==='Applied'); delete sw.dataset.why;
  });
  if(typeof optOnManualChange==='function') optOnManualChange();
  updateOptSelInfo();
}
document.getElementById('optCancel').onclick=()=>{ if(_optBusy) return; optDiscardDraft(); toast(t('act.discarded'),'info'); };
function optSetBusy(on){
  _optBusy=on; if(!on) _optRunning.clear();
  updateOptSelInfo();
}
function optMarkRunning(id,on){
  if(on) _optRunning.add(id); else _optRunning.delete(id);
  const sw=document.querySelector('#winTweaks .sw[data-id="'+id+'"]');
  if(sw) setOptRowState(sw,sw.classList.contains('on'),sw.dataset.applied);
}
// Итог операции: статус зоны действий и тост по типу (успех / предупреждение / ошибка).
function optReportResult(res){
  res=res||{};
  const a=res.applied||0,r=res.restored||0,f=(res.failures||[]).length,ok=a+r>0;
  const fill=k=>t(k).replace('{a}',a).replace('{r}',r).replace('{f}',f);
  const text=f?fill(ok?'act.resultMixed':'act.resultFail'):fill('act.resultOk');
  _optResult={kind:f?(ok?'warn':'error'):'ok',text};
  updateOptSelInfo();
  toast(f?text+': '+res.failures[0].message:text,f?(ok?'warn':'error'):'success');
}

document.getElementById('btnApplyTweaks').onclick=async()=>{
  const btn=document.getElementById('btnApplyTweaks');if(btn.disabled)return;
  const host=document.getElementById('winTweaks');
  const jobs=[];
  host.querySelectorAll('.sw[data-id]').forEach(sw=>{
    if(sw.classList.contains('disabled')) return;
    const want=sw.classList.contains('on'), state=sw.dataset.applied;
    const name=(sw.closest('.row')?.querySelector('.opt-tweak-name')?.textContent||sw.dataset.id).trim();
    // «Будет применено» - довести до Applied; «Будет отменено» - довести до NotApplied.
    if(optPending(want,state,sw.dataset.canRestore==='true')) jobs.push({id:sw.dataset.id, name, apply:want});
  });
  if(jobs.length===0){ toast(t('opt.nothingApply'),'info'); return; }
  btn.disabled=true;
  try{await runOptApplyDialog(jobs);}
  finally{if(_optBusy)optSetBusy(false);else updateOptSelInfo();}
};

const AJ_IC={
  ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  fail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  deferred:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>'
};

let _quickDialog=null;
function memoryError(message){
  let text=String(message);
  for(const [raw,key] of [
    ['Memory cleanup requires administrator rights.','memory.admin'],
    ['Memory cleanup timed out; remaining processes were not trimmed.','memory.timeout'],
    ['Memory cleanup cancelled; remaining work was not performed.','memory.cancelled'],
    ['Could not restore process privileges.','memory.restorePrivileges'],
    ['system-or-protected-process','memory.protected'],['critical-process','memory.critical'],['not-current-user-process','memory.otherUser'],['not-current-user-session','memory.otherSession']
  ])text=text.replace(raw,t(key));
  text=text.replace(/Privilege (\w+) is unavailable \(Win32 (\d+)\)\./g,(_,name,code)=>t('memory.privilege').replace('{name}',name).replace('{code}',code));
  for(const [raw,key] of [['File cache: ','memory.cache'],['Standby list: ','memory.standby'],['Memory measurement: ','memory.measurement']])
    if(text.startsWith(raw))text=t(key)+': '+text.slice(raw.length);
  text=text.replace(/^Process (\d+) \((.*?)\): (.*)$/s,(_,id,name,reason)=>t('memory.processError').replace('{id}',id).replace('{name}',name).replace('{reason}',reason));
  return I18N.logText(text);
}
function quickActionResult(action,result){
  if(!result)return '';
  if(action==='memory'){
    const mb=x=>`${Number(x/1048576).toLocaleString(I18N.lang,{maximumFractionDigits:1})} ${t('bytes.MB')}`;
    const summary=t('memory.result').replace('{freed}',mb(result.freedBytes)).replace('{before}',mb(result.availableBeforeBytes)).replace('{after}',mb(result.availableAfterBytes));
    return `<p class="opt-apply-summary">${esc(summary)}</p><p>${esc(t('memory.counts').replace('{trimmed}',result.trimmedProcesses).replace('{skipped}',result.skipped?.length||0))}</p><p class="note">${esc(t('suite.memoryNote'))}</p>`+
      (result.errors?.length?`<p class="note danger">${esc(t('quick.partial'))}</p><ul>${result.errors.map(e=>`<li>${esc(memoryError(e))}</li>`).join('')}</ul>`:'');
  }
  if(action==='clean')return `<p class="opt-apply-summary">${esc(t('suite.deletedBytes'))}: ${esc(fmtBytes(result.deletedBytes))}</p><p>${esc(t('suite.skipped'))}: ${esc(result.skippedFiles)}</p>`+
    (result.errors?.length?`<ul>${result.errors.map(e=>`<li>${esc(String(e))}</li>`).join('')}</ul>`:'');
  if(action==='network')return `<p>${esc(result.adapterName||'')}</p><p>${esc(t('suite.gateway'))}: ${esc(result.gateway||t('common.unknown'))}</p><p>${esc(result.gatewayMs==null?t('suite.noPing'):t('quick.gatewayReply').replace('{ms}',result.gatewayMs))}</p>${result.error?`<p class="note danger">${esc(I18N.logText(result.error))}</p>`:''}<p class="note">${esc(t('suite.diagnosisNote'))}</p>`;
  const probes=Object.entries(result.probes||{}),read=probes.filter(([,p])=>p.ok),failed=probes.filter(([,p])=>!p.ok);
  const cpuProbe=result.probes?.cpu,cpuValue=cpuProbe?.ok===true?cpuProbe.value:null;
  const cpu=(Array.isArray(cpuValue)?cpuValue:cpuValue==null?[]:[cpuValue]).map(x=>x?.Name).filter(Boolean).join(', ');
  return `<p class="opt-apply-summary">${esc(t('quick.hardwareResult').replace('{read}',read.length).replace('{failed}',failed.length))}</p>${cpu?`<p>${esc(cpu)}</p>`:''}<p class="note">${esc(t('quick.hardwareLimit'))}</p>`+
    (failed.length?`<ul>${failed.map(([key,p])=>`<li>${esc(key)}: ${esc(I18N.logText(p.error)||t('common.unknown'))}</li>`).join('')}</ul>`:'');
}
function runQuickActionDialog(action){
  if(_quickDialog)return _quickDialog;
  _quickDialog=new Promise(resolve=>{
    const back=document.createElement('div');back.className='modal-back';const id='quickAction'+(++_dlgSeq);
    const nameKey={memory:'memory.free',clean:'optspec.clean',network:'suite.diagnose',diagnostics:'suite.diagnostics'}[action];
    back.innerHTML=`<div class="modal opt-apply-modal quick-action-modal" role="${action==='clean'?'alertdialog':'dialog'}" aria-modal="true" aria-labelledby="${id}Title" aria-describedby="${id}Desc" data-stage="review">
      <h3 id="${id}Title"></h3><p id="${id}Desc" aria-live="polite"></p><div class="opt-apply-content" tabindex="0" role="region" aria-label="${escAttr(t(nameKey))}"></div>
      <div class="opt-apply-actions"><button type="button" class="bbtn opt-apply-cancel" data-act="cancel"></button><button type="button" class="bbtn primary" data-act="run"></button></div></div>`;
    const modal=back.querySelector('.modal'),title=back.querySelector('h3'),desc=back.querySelector('p'),content=back.querySelector('.opt-apply-content');
    const cancel=back.querySelector('[data-act="cancel"]'),run=back.querySelector('[data-act="run"]');
    const flow=QuickActions.create({action,call,onChange:render});
    let closed=false;
    function close(){if(closed||flow.state.stage==='running')return;closed=true;back.remove();resolve(flow.state.result);}
    function render(state=flow.state){
      const prior=modal.dataset.stage,stage=state.stage;modal.dataset.stage=stage;modal.setAttribute('aria-busy',String(stage==='running'));
      title.textContent=t(nameKey);
      desc.textContent=t(stage==='running'?'quick.wait':stage==='done'?(state.error?'quick.failed':state.result?.errors?.length?'quick.partial':'quick.finished'):'quick.reviewHint');
      cancel.disabled=stage==='running';cancel.textContent=t(stage==='done'?'common.close':'common.cancel');run.hidden=stage!=='review';run.disabled=false;
      run.classList.toggle('danger',action==='clean'&&!!state.preview);
      if(stage==='running')content.innerHTML=`<div class="opt-apply-loading" role="status"><div class="spinner" aria-hidden="true"></div><span>${esc(t(action==='clean'&&!state.preview?'suite.scan':'quick.running'))}</span></div>`;
      else if(stage==='done')content.innerHTML=(!bridge?suiteDemo():'')+(state.error?`<p class="note danger" role="alert">${esc(action==='memory'?memoryError(state.error):t(state.error)===state.error?I18N.logText(state.error):t(state.error))}</p>`:`<div role="status">${quickActionResult(action,state.result)}</div>`);
      else{
        run.textContent=t(action==='clean'?(state.preview?'quick.confirmClean':'suite.scan'):'quick.run');
        let body=action==='memory'?`<p class="note">${esc(t('suite.memoryNote'))}</p>`:
          action==='network'?`<p class="note">${esc(t('quick.networkNote'))}</p>`:action==='diagnostics'?`<p class="note">${esc(t('quick.hardwareLimit'))}</p>`:`<p class="note danger">${esc(t('suite.permanent'))}</p>`;
        if(action==='clean'&&state.preview){
          const selected=flow.selection();run.disabled=!selected.length;
          body+=(state.preview.truncated?`<p class="note warn">${esc(t('suite.truncated'))}</p>`:'')+`<div class="clean-list">${state.preview.items.map(x=>`<div class="clean-row"><input type="checkbox" id="qcat-${escAttr(x.id)}" class="clean-row-cb" data-quick-category="${escAttr(x.id)}" ${state.selected.has(x.id)?'checked':''} ${x.fileCount?'':'disabled'}><label for="qcat-${escAttr(x.id)}" class="clean-row-name">${esc(t('suite.clean.'+x.id))}</label><span class="clean-row-size num">${esc(fmtBytes(x.bytes))} · ${esc(suiteFileCount(x.fileCount))}</span><p class="clean-row-hint">${esc(t('suite.cleanHint.'+x.id))}</p></div>`).join('')}</div><p class="clean-selection" role="status">${esc(t('quick.cleanSelection').replace('{bytes}',fmtBytes(selected.reduce((sum,x)=>sum+x.bytes,0))))}</p>`;
        }
        content.innerHTML=(!bridge?suiteDemo():'')+body+(state.error?`<p class="note danger" role="alert">${esc(I18N.logText(state.error))}</p>`:'');
        content.querySelectorAll('[data-quick-category]').forEach(box=>box.onchange=()=>{const key=box.dataset.quickCategory;flow.select(key,box.checked);[...content.querySelectorAll('[data-quick-category]')].find(el=>el.dataset.quickCategory===key)?.focus();});
      }
      if(stage==='running')modal.focus();else if(stage==='done'||prior==='running')cancel.focus();
    }
    cancel.onclick=close;run.onclick=()=>flow.run();
    back.onclick=e=>{if(e.target===back)close();};
    back.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}});
    document.body.appendChild(back);render();enhanceModal(back);requestAnimationFrame(()=>back.classList.add('show'));
  }).finally(()=>{_quickDialog=null;});
  return _quickDialog;
}

// Одно окно: обзор → выполнение → итог. Отмена пропускает ещё не запущенные операции;
// уже выполняющийся вызов JsBridge и ранее выполненные изменения не отменяются.
function runOptApplyDialog(jobs){
  return new Promise(resolve=>{
    const back=document.createElement('div');back.className='modal-back';
    const id='optApply'+(++_dlgSeq);
    back.innerHTML=`<div class="modal opt-apply-modal" role="alertdialog" aria-modal="true" aria-labelledby="${id}Title" aria-describedby="${id}Desc" data-stage="review">
      <h3 id="${id}Title">${t('opt.ui.review')}</h3><p id="${id}Desc">${t('opt.ui.reviewHint')}</p>
      <div class="opt-apply-content"><div class="opt-review-list" tabindex="0" role="region" aria-label="${escAttr(t('opt.ui.review'))}"></div></div>
      <div class="opt-apply-reboot" hidden></div><div class="opt-apply-actions">
      <button type="button" class="bbtn opt-apply-cancel" data-act="cancel">${t('common.cancel')}</button>
      <button type="button" class="bbtn primary" data-act="apply">${t('common.apply')}</button></div></div>`;
    const modal=back.querySelector('.modal'),title=back.querySelector('h3'),desc=back.querySelector('p'),content=back.querySelector('.opt-apply-content'),list=back.querySelector('.opt-review-list');
    const cancel=back.querySelector('[data-act="cancel"]'),apply=back.querySelector('[data-act="apply"]'),reboot=back.querySelector('.opt-apply-reboot');
    let stage='review',stop=false,closed=false,result=null;
    const close=()=>{if(closed)return;closed=true;back.remove();resolve(result);};
    const dismiss=()=>{
      if(stage==='running'){stop=true;cancel.disabled=true;desc.textContent=t('opt.flow.stopping');return;}
      close();
    };
    cancel.onclick=dismiss;
    back.onclick=e=>{if(e.target===back&&stage!=='running')dismiss();};
    back.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismiss();}});
    jobs.forEach(job=>{const row=document.createElement('div');row.className='opt-review-row';
      const name=document.createElement('span'),action=document.createElement('b');name.textContent=job.name;action.textContent=t(job.apply?'st.draftApply':'st.draftRevert');row.append(name,action);list.appendChild(row);});
    document.body.appendChild(back);enhanceModal(back);requestAnimationFrame(()=>back.classList.add('show'));
    apply.onclick=async()=>{
      if(stage!=='review')return;
      stage='running';modal.dataset.stage=stage;modal.setAttribute('aria-busy','true');apply.hidden=true;
      title.textContent=t('opt.flow.running');desc.textContent=t('opt.flow.cancelHint');cancel.textContent=t('opt.flow.cancel');
      content.innerHTML=`<div class="opt-apply-loading" role="status"><div class="spinner" aria-hidden="true"></div><span>${t('opt.applying')}</span></div><div class="opt-apply-steps" role="log" aria-live="polite"></div>`;
      const steps=content.querySelector('.opt-apply-steps');
      const step=(name,state,message)=>{const row=document.createElement('div');row.className='opt-apply-step opt-step-'+state;
        row.innerHTML=`<span aria-hidden="true">${AJ_IC[state]||AJ_IC.info}</span><div><b>${escAttr(name)}</b><p>${escAttr(message||'')}</p></div>`;steps.appendChild(row);row.scrollIntoView({block:'nearest'});};
      result={applied:0,restored:0,deferred:[],failures:[],skipped:[]};
      const finished=new Set();
      optSetBusy(true);cancel.focus();
      try{
        try{const rp=await call('ensureRestorePoint');step(t('aj.rpStep'),rp?.created===false?'info':'ok',I18N.logText(rp?.message)||t(rp?.created===false?'aj.rpSkipped':'aj.rpCreated'));}
        catch(e){step(t('aj.rpStep'),'deferred',t('aj.rpFailed'));}
        for(const job of jobs){
          if(stop)break;
          optMarkRunning(job.id,true);
          try{
            const r=await call(job.apply?'applyOptimization':'restoreOptimization',job.id);
            if(r&&r.success===false){
              const message=I18N.logText(r.message)||t('aj.unknownErr');
              const state=r.state==='Unsupported'?'info':/не запущена/i.test(r.message||'')?'deferred':'fail';
              result[state==='info'?'skipped':state==='deferred'?'deferred':'failures'].push({id:job.id,name:job.name,message});
              if(state==='fail')_optErrors.set(job.id,message);step(job.name,state,message);
            }else{
              result[job.apply?'applied':'restored']++;finished.add(job.id);_optErrors.delete(job.id);
              step(job.name,'ok',I18N.logText(r?.message)||t(job.apply?'aj.applied':'aj.reverted'));
            }
          }catch(e){const message=I18N.logText(e.message)||t('aj.callFail');result.failures.push({id:job.id,name:job.name,message});_optErrors.set(job.id,message);step(job.name,'fail',message);}
          finally{optMarkRunning(job.id,false);}
        }
      }catch(e){result.failures.push({message:e.message||t('aj.callFail')});}
      finally{
        // Повторно читаем факты, сохраняя незавершённые намерения для повтора.
        try{await loadWinTweaks();}
        catch(e){result.failures.push({message:e.message||t('opt.ui.loadFailed')});}
        document.querySelectorAll('#winTweaks .sw[data-id]').forEach(sw=>{const job=jobs.find(j=>j.id===sw.dataset.id&&!finished.has(j.id));if(job&&!sw.classList.contains('disabled'))sw.classList.toggle('on',job.apply);});
        optSetBusy(false);optReportResult(result);
        const cancelLeft=cancel.getBoundingClientRect().left;
        stage='done';modal.dataset.stage=stage;modal.setAttribute('aria-busy','false');
        title.textContent=t('common.done');desc.textContent=t(stop?'opt.flow.stopped':'opt.flow.finished');
        content.querySelector('.opt-apply-loading').remove();
        const summary=document.createElement('p');summary.className='opt-apply-summary';summary.setAttribute('role','status');
        summary.textContent=t('aj.summary').replace('{a}',result.applied).replace('{r}',result.restored).replace('{f}',result.failures.length);
        if(result.deferred.length||result.skipped.length)summary.textContent+=' · '+t('opt.flow.skipped').replace('{n}',result.deferred.length+result.skipped.length);
        content.prepend(summary);
        cancel.disabled=false;cancel.textContent=t('common.close');cancel.focus();
        // Per-tweak флага в контракте нет: прежний сигнал changed>0.
        const changed=result.applied+result.restored;
        if(changed>0){
          reboot.hidden=false;reboot.textContent=t('opt.flow.reboot');apply.hidden=false;apply.textContent=t('reboot.now');
          apply.onclick=async()=>{apply.disabled=true;try{await call('rebootSystem');close();toast(t('reboot.rebooting'),'info');}catch(e){apply.disabled=false;toast(e.message||t('reboot.failed'),'error');}};
        }
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const style=getComputedStyle(modal);
          cancel.animate([{transform:`translateX(${cancelLeft-cancel.getBoundingClientRect().left}px)`},{transform:'translateX(0)'}],{duration:parseFloat(style.getPropertyValue('--dur-nav-open'))||280,easing:style.getPropertyValue('--ease-nav').trim()||'ease-out'});
        }
      }
    };
  });
}
// Кнопка «Откатить все твики» убрана из интерфейса - откат выполняется пресетом
// «Стандарт» + «Применить». doRestoreAll оставлен для возможного повторного использования.
async function doRestoreAll(){
  try{ const r=await call('restoreAllOptimizations'); toast(t('restoreAll.doneN')+' '+r.restored,'success'); loadWinTweaks(); }
  catch(e){ toast(t('restoreAll.errr'),'error'); }
}

// Диалог занятости: заголовок и описание обязательны (aria-labelledby/-describedby), кнопок нет.
function showBusy(label, sub){
  const back=document.createElement('div'); back.className='modal-back'; const id='busy'+(++_dlgSeq);
  back.innerHTML=`<div class="modal busy" role="alertdialog" aria-busy="true" aria-live="polite" aria-labelledby="${id}T" aria-describedby="${id}D">
    <div class="spinner" aria-hidden="true"></div>
    <div class="label" id="${id}T">${label}</div><div class="sub" id="${id}D">${sub||t('common.loading')}</div></div>`;
  document.body.appendChild(back);
  requestAnimationFrame(()=>back.classList.add('show'));
  return { close(){ back.classList.remove('show'); setTimeout(()=>back.remove(),160); } };
}

let _dlgSeq=0;
const TOAST_ICONS={
  success:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2v3.6M8 5v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  warn:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2.2l6 10.8H2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5v3M8 11.3v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  error:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
};
// toast(text, kind): kind = success|error|warn|info (по умолчанию success; 'warning' = 'warn').
// Вёрстка — классы .toast-stack / .toast / .toast--{kind} / .toast__icon / .toast__text / .toast__close (app.css).
function toast(text, kind){
  text=I18N.logText(text);
  kind=kind==='warning'?'warn':kind;
  if(!TOAST_ICONS[kind]) kind='success';
  let stack=document.getElementById('toastStack');
  if(!stack){ stack=document.createElement('div'); stack.id='toastStack'; stack.className='toast-stack'; document.body.appendChild(stack); }
  const n=document.createElement('div');
  n.className='toast toast--'+kind;
  n.setAttribute('role',kind==='error'?'alert':'status');
  n.setAttribute('aria-live',kind==='error'?'assertive':'polite');
  const ic=document.createElement('span'); ic.className='toast__icon'; ic.innerHTML=TOAST_ICONS[kind];
  const tx=document.createElement('span'); tx.className='toast__text'; tx.textContent=text;
  n.append(ic,tx);
  const close=()=>{ clearTimeout(timer); n.remove(); };
  let timer=0;
  if(kind==='error'){
    const x=document.createElement('button'); x.type='button'; x.className='toast__close'; x.textContent='×';
    x.setAttribute('aria-label',I18N.t('win.close')); x.onclick=close; n.appendChild(x);
  }
  stack.prepend(n);
  while(stack.children.length>3) stack.lastElementChild.remove();
  // держим дольше для длинных сообщений (в т.ч. для скринридера); предупреждения >= 6 с, ошибки >= 10 с и кнопка закрытия
  const base=Math.min(6000, Math.max(2200, (''+text).length*70));
  const ms=kind==='error'?Math.max(10000,base):kind==='warn'?Math.max(6000,base):base;
  timer=setTimeout(close,ms); }

const FUNC=
 [['Escape','Esc'],['','','gap'],
  ['F1','F1'],['F2','F2'],['F3','F3'],['F4','F4'],['','','gap'],
  ['F5','F5'],['F6','F6'],['F7','F7'],['F8','F8'],['','','gap'],
  ['F9','F9'],['F10','F10'],['F11','F11'],['F12','F12'],['','','gap'],
  ['PrintScreen','PRT'],['ScrollLock','SCR'],['Pause','PSE'],['','','gap'],
  ['F13','F13'],['F14','F14'],['F15','F15'],['F16','F16']];
const MAIN=[
 [['Backquote','`'],['Digit1','1'],['Digit2','2'],['Digit3','3'],['Digit4','4'],['Digit5','5'],['Digit6','6'],['Digit7','7'],['Digit8','8'],['Digit9','9'],['Digit0','0'],['Minus','-'],['Equal','='],['Backspace','←','wide']],
 [['Tab','Tab','wide'],['KeyQ','Q'],['KeyW','W'],['KeyE','E'],['KeyR','R'],['KeyT','T'],['KeyY','Y'],['KeyU','U'],['KeyI','I'],['KeyO','O'],['KeyP','P'],['BracketLeft','['],['BracketRight',']'],['Backslash','\\']],
 [['CapsLock','Caps','wide'],['KeyA','A'],['KeyS','S'],['KeyD','D'],['KeyF','F'],['KeyG','G'],['KeyH','H'],['KeyJ','J'],['KeyK','K'],['KeyL','L'],['Semicolon',';'],['Quote',"'"],['Enter','Enter','xwide']],
 [['ShiftLeft','Shift','xwide'],['KeyZ','Z'],['KeyX','X'],['KeyC','C'],['KeyV','V'],['KeyB','B'],['KeyN','N'],['KeyM','M'],['Comma',','],['Period','.'],['Slash','/'],['ShiftRight','Shift','xwide']],
 [['ControlLeft','Ctrl','wide'],['MetaLeft','Win','wide'],['AltLeft','Alt','wide'],['Space','Space','space'],['AltRight','Alt','wide'],['Fn','Fn','wide'],['ControlRight','Ctrl','wide']],
];
const NAVCOL=[
 [['Insert','INS'],['Home','HME'],['PageUp','PUP']],
 [['Delete','DEL'],['End','END'],['PageDown','PDN']],
 [['','','sp'],['','','sp'],['','','sp']],
 [['','','sp'],['ArrowUp','↑'],['','','sp']],
 [['ArrowLeft','←'],['ArrowDown','↓'],['ArrowRight','→']],
];
const NUMPAD=[
 ['NumLock','NUM','1','1'],['NumpadDivide','/','1','2'],['NumpadMultiply','*','1','3'],['NumpadSubtract','−','1','4'],
 ['Numpad7','7','2','1'],['Numpad8','8','2','2'],['Numpad9','9','2','3'],['NumpadAdd','+','2','4','tall'],
 ['Numpad4','4','3','1'],['Numpad5','5','3','2'],['Numpad6','6','3','3'],
 ['Numpad1','1','4','1'],['Numpad2','2','4','2'],['Numpad3','3','4','3'],['NumpadEnter','ENT','4','4','tall'],
 ['Numpad0','0','5','1','wide2'],['NumpadDecimal','.','5','3'],
];
function mouseSvg(){ return `<div class="mouse-wrap">
  <img class="ml-body" src="mouse/body.svg" alt="">
  <div class="mbtn mb-lkm"   data-mcode="mBLeft"   data-mlabel="${t('binds.mLeft')}"></div>
  <div class="mbtn mb-pkm"   data-mcode="mBRight"  data-mlabel="${t('binds.mRight')}"></div>
  <div class="mbtn mb-sidea" data-mcode="mB4"      data-mlabel="${t('binds.m4')}"></div>
  <div class="mbtn mb-sideb" data-mcode="mB5"      data-mlabel="${t('binds.m5')}"></div>
  <div class="mbtn mb-wheel" data-mcode="mBMiddle" data-mlabel="${t('binds.mWheel')}"></div>
</div>`; }
const KEYID2CODE={ShiftLeft:'kLShift',ControlLeft:'kLControl',ControlRight:'kRControl',AltLeft:'kLMenu',Tab:'kTab',CapsLock:'kCapital',Space:'kSpace',Enter:'kReturn',Escape:'kEscape',Backspace:'kBackspace',Backquote:'kGrave',Minus:'kMinus',Equal:'kEquals',BracketLeft:'kLBracket',BracketRight:'kRBracket',Semicolon:'kSemicolon',Quote:'kApostrophe',Comma:'kComma',Period:'kPeriod',AltRight:'kRMenu',MetaLeft:'kLWin',Backslash:'kBackslash',Slash:'kSlash',ArrowUp:'kUp',ArrowDown:'kDown',ArrowLeft:'kLeft',ArrowRight:'kRight',Insert:'kInsert',Delete:'kDelete',Home:'kHome',End:'kEnd',PageUp:'kPrior',PageDown:'kNext',PrintScreen:'kSysRq',ScrollLock:'kScroll',Pause:'kPause',NumLock:'kNumlock',NumpadDivide:'kDivide',NumpadMultiply:'kMultiply',NumpadSubtract:'kSubtract',NumpadAdd:'kAdd',NumpadEnter:'kNumpadEnter',NumpadDecimal:'kDecimal',Numpad0:'kNumpad0',Numpad1:'kNumpad1',Numpad2:'kNumpad2',Numpad3:'kNumpad3',Numpad4:'kNumpad4',Numpad5:'kNumpad5',Numpad6:'kNumpad6',Numpad7:'kNumpad7',Numpad8:'kNumpad8',Numpad9:'kNumpad9'};
function keyIdToCode(id){ if(KEYID2CODE[id])return KEYID2CODE[id]; if(/^Key[A-Z]$/.test(id))return 'k'+id.slice(3); if(/^Digit[0-9]$/.test(id))return 'k'+id.slice(5); if(/^F\d+$/.test(id))return 'k'+id; return 'k'+id; }
let BINDS=[], assigning=null, dirty=new Set(), presetFile='', _bindOriginal=new Map(), _bindOriginalChips=new Map(), _bindsBusy=false, _bindsResult=null;
// Название действия с учётом языка (EN - по стабильному id, иначе из бэкенда).
function bLabel(b){ return I18N.bindLabel(b.id, b.label); }
function keyboardButton(el){
  el.tabIndex=0; el.setAttribute('role','button');
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();el.click();}});
}
function mkKey(id,lab,cls){ const k=document.createElement('div'); k.className='key'+(cls?(' '+cls):'');
  if(id){ k.dataset.key=id; k.onclick=()=>onKeyClick(id); keyboardButton(k); } k.textContent=lab; return k; }
function mkRow(keys){ const r=document.createElement('div'); r.className='krow';
  keys.forEach(a=>r.appendChild(mkKey(a[0],a[1],a[2]))); return r; }
function buildKeyboard(){ const host=document.getElementById('keyboard'); host.innerHTML='';
  const kb=document.createElement('div'); kb.className='kb';
  kb.appendChild(mkRow(FUNC));
  const body=document.createElement('div'); body.className='kbbody';
  const main=document.createElement('div'); main.className='kbcol'; MAIN.forEach(r=>main.appendChild(mkRow(r))); body.appendChild(main);
  const nav=document.createElement('div'); nav.className='kbcol navcol'; NAVCOL.forEach(r=>nav.appendChild(mkRow(r))); body.appendChild(nav);
  const num=document.createElement('div'); num.className='knum';
  NUMPAD.forEach(a=>{ const k=mkKey(a[0],a[1]); k.style.gridRow=a[4]==='tall'?(a[2]+' / span 2'):a[2];
    k.style.gridColumn=a[4]==='wide2'?(a[3]+' / span 2'):a[3]; num.appendChild(k); }); body.appendChild(num);
  const ms=document.createElement('div'); ms.className='kmouse'; ms.innerHTML=mouseSvg(); body.appendChild(ms);
  ms.addEventListener('click',ev=>{ const g=ev.target.closest('.mbtn'); if(g)onMouseBtnClick(g.dataset.mcode,g.dataset.mlabel); });
  ms.querySelectorAll('.mbtn').forEach(el=>{keyboardButton(el); el.setAttribute('aria-label',el.dataset.mlabel);});
  kb.appendChild(body); host.appendChild(kb);
  initKbTooltips(host);
  refreshKeyboardBound(); requestAnimationFrame(fitKeyboard); }
let kbTipEl=null, kbTipTimer=null, kbTipInited=false;
function labelsForKey(keyId){ return BINDS.filter(b=>pcChips(b).some(c=>c.keyId===keyId)).map(b=>bLabel(b)); }
function labelsForCode(code){ return BINDS.filter(b=>pcChips(b).some(c=>c.code===code)).map(b=>bLabel(b)); }
function showKbTip(t){
  if(!kbTipEl){ kbTipEl=document.createElement('div'); kbTipEl.className='kbtip'; document.body.appendChild(kbTipEl); }
  const tip=kbTipEl; let head='', labels=[];
  if(t.classList.contains('mbtn')){ head=t.dataset.mlabel||I18N.t('binds.mouseBtn'); labels=labelsForCode(t.dataset.mcode); }
  else { head=(t.textContent||'').trim()||keyLabelFallback(t.dataset.key); labels=labelsForKey(t.dataset.key); }
  tip.innerHTML=`<div class="kt-h">${head}</div>`+(labels.length
    ? `<div class="kt-b">${labels.join(', ')}</div>`
    : `<div class="kt-b free">${I18N.t('binds.free')}</div>`);
  tip.classList.add('show');
  const r=t.getBoundingClientRect(), tr=tip.getBoundingClientRect();
  let x=r.left+r.width/2-tr.width/2, y=r.top-tr.height-8;
  x=Math.max(8,Math.min(x,innerWidth-tr.width-8));
  if(y<8) y=r.bottom+8;
  tip.style.left=x+'px'; tip.style.top=y+'px';
}
function hideKbTip(){ if(kbTipTimer){clearTimeout(kbTipTimer);kbTipTimer=null;} if(kbTipEl)kbTipEl.classList.remove('show'); }
function initKbTooltips(host){ if(kbTipInited)return; kbTipInited=true;
  host.addEventListener('mouseover',e=>{ const t=e.target.closest('.key[data-key],.mbtn'); if(!t||assigning)return;
    if(kbTipTimer)clearTimeout(kbTipTimer); kbTipTimer=setTimeout(()=>showKbTip(t),150); });
  host.addEventListener('mouseout',e=>{ if(e.target.closest('.key[data-key],.mbtn'))hideKbTip(); });
  host.addEventListener('mousedown',hideKbTip);
  document.addEventListener('scroll',hideKbTip,true);
}
function fitKeyboard(){
  const wrap=document.getElementById('keyboard'); const kb=wrap&&wrap.querySelector('.kb'); if(!kb) return;
  kb.style.transform='none';
  const avail=wrap.clientWidth, need=kb.scrollWidth;
  if(!avail||!need) return;
  const s = need>avail ? (avail-2)/need : 1;
  kb.style.transform = s<1 ? 'scale('+s+')' : 'none';
  wrap.style.height = Math.ceil(kb.offsetHeight*s)+'px';
}
addEventListener('resize', fitKeyboard);
function refreshKeyboardBound(){ const set=new Set(), codes=new Set();
  BINDS.forEach(b=>pcChips(b).forEach(c=>{ if(c.keyId)set.add(c.keyId); if(c.code)codes.add(c.code); }));
  document.querySelectorAll('#keyboard .key').forEach(k=>{ if(k.dataset.key)k.classList.toggle('bound',set.has(k.dataset.key)); });
  document.querySelectorAll('#keyboard .mbtn').forEach(g=>g.classList.toggle('bound',codes.has(g.dataset.mcode))); }
function pcChips(b){ return (b.chips||[]).filter(c=>c.device==='Keyboard'||c.device==='Mouse'); }
function highlight(codes){ const ids=codes.map(c=>chipKeyId(c)).filter(Boolean); const cset=new Set(codes);
  document.querySelectorAll('.key').forEach(k=>k.classList.toggle('hot',ids.includes(k.dataset.key)));
  document.querySelectorAll('.mbtn').forEach(g=>g.classList.toggle('hot',cset.has(g.dataset.mcode))); }
function chipKeyId(code){ const b=BINDS.find(x=>x.chips.some(c=>c.code===code)); const ch=b&&b.chips.find(c=>c.code===code); return ch?ch.keyId:null; }
function renderBinds(){ const q=document.getElementById('bindSearch').value.toLowerCase().trim();
  const scope=document.getElementById('bindScope').value; const host=document.getElementById('binds-list'); host.innerHTML='';
  const items=BINDS.filter(b=>scope==='all'||b.core)
    .filter(b=>!q||b.label.toLowerCase().includes(q)||bLabel(b).toLowerCase().includes(q)||b.id.toLowerCase().includes(q));
  host.setAttribute('aria-busy','false');
  if(!items.length){
    if(q) showEmpty(host,t('state.noResults').replace('{q}',document.getElementById('bindSearch').value.trim()),'',{label:t('state.resetSearch'),onClick:()=>{const i=document.getElementById('bindSearch');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));i.focus();}});
    else showEmpty(host,t('binds.notFound'));
    refreshKeyboardBound(); bindsUpdateBar(); return; }
  const frag=document.createDocumentFragment();
  items.forEach(b=>{ const row=document.createElement('div'); row.className='bind'+(assigning===b.id?' assigning':'')+(dirty.has(b.id)?' is-changed':'');
    const chips=pcChips(b).map(c=>I18N.bindChip(c));
    const slots = chips.length
      ? chips.map(c=>`<span class="chip">${bindText(c.label)}${c.eventNote?`<span class="ev">${bindText(c.eventNote)}</span>`:''}</span>`).join('<span class="plus">+</span>')
      : '<span class="chip empty">-</span>';
    row.innerHTML=`<span class="nm">${bLabel(b)}${dirty.has(b.id)?' '+statusBadge('draft-apply',t('binds.changed')):''}</span><span class="slots">${slots}</span>`;
    row.onclick=()=>startAssign(b.id); keyboardButton(row);
    row.onmouseenter=()=>highlight(chips.map(c=>c.code)); row.onmouseleave=()=>{if(!assigning)highlight([])};
    frag.appendChild(row); });
  host.appendChild(frag);
  refreshKeyboardBound();
  bindsUpdateBar();
}
function bindsUpdateBar(){
  const bar={status:document.getElementById('bindsStatus'),apply:document.getElementById('bSave'),cancel:document.getElementById('bCancel')};
  if(!bar.status) return;
  updateActionBar(bar,{n:dirty.size,busy:_bindsBusy,ready:BINDS.length>0,pendingKey:'act.notSavedN',applyKey:'act.saveN',baseKey:'binds.save',result:_bindsResult});
}
// «Отменить изменения»: возвращает бинды к состоянию при загрузке (копия в памяти, без обращения к C#).
function bindsDiscard(){
  BINDS=BINDS.map(b=>_bindOriginalChips.has(b.id)?{...b,chips:structuredClone(_bindOriginalChips.get(b.id))}:b);
  dirty=new Set(); _bindsResult=null; cancelAssign();
}
function renderAssignmentHint(){
  const b=BINDS.find(x=>x.id===assigning); if(!b)return;
  const hint=document.getElementById('assignHint'); hint.hidden=false;
  hint.innerHTML=`${t('binds.assignFor').replace('{n}','<b>'+bLabel(b)+'</b>')} <a href="#" id="cancelAssign">${t('binds.cancel')}</a>`;
  document.getElementById('cancelAssign').onclick=e=>{e.preventDefault();cancelAssign();};
}
function startAssign(id){ assigning=id; renderAssignmentHint();
  document.querySelectorAll('.key').forEach(k=>k.classList.add('armed'));
  document.querySelectorAll('.mbtn').forEach(g=>g.classList.add('armed')); renderBinds(); }
function cancelAssign(){ assigning=null; document.getElementById('assignHint').hidden=true;
  document.querySelectorAll('.key').forEach(k=>k.classList.remove('armed'));
  document.querySelectorAll('.mbtn').forEach(g=>g.classList.remove('armed')); highlight([]); renderBinds(); }
function keyLabelFallback(id){ if(/^Key[A-Z]$/.test(id))return id.slice(3);
  if(/^Digit[0-9]$/.test(id))return id.slice(5); if(/^Numpad\d$/.test(id))return 'Num'+id.slice(6); return id; }
function assignKeyId(keyId){ const b=BINDS.find(x=>x.id===assigning); if(!b)return;
  const code=keyIdToCode(keyId);
  const el=document.querySelector(`.key[data-key="${keyId}"]`);
  const lab=(el&&el.textContent)||keyLabelFallback(keyId)||code;
  b.chips=[{code,label:lab,keyId,device:'Keyboard',eventNote:null,event:null}]; dirty.add(b.id); _bindsResult=null;
  cancelAssign(); toast(t('binds.assigned')+' '+bLabel(b)+' → '+lab,'success'); }
function onKeyClick(keyId){ if(assigning){ assignKeyId(keyId); return; }
  const users=BINDS.filter(b=>b.chips.some(c=>c.keyId===keyId));
  if(!users.length){ toast(t('binds.keyFree'),'info'); return; }
  startAssign(users[0].id);
  if(users.length>1) toast(t('binds.changing').replace('{n}',bLabel(users[0]))+' ('+t('binds.alsoOnKey')+' '+users.slice(1).map(b=>bLabel(b)).join(', ')+')','warn'); }
function onPhysicalKey(e){ if(!assigning || e.key==='Tab')return;
  if((e.key==='Enter'||e.key===' ') && e.target.closest?.('#keyboard [role="button"]')) return;
  if(e.key==='Escape'){ e.preventDefault(); cancelAssign(); return; }
  e.preventDefault(); e.stopPropagation(); assignKeyId(e.code); }
document.addEventListener('keydown',onPhysicalKey,true);
document.addEventListener('contextmenu',e=>e.preventDefault());
function onMouseBtnClick(code,label){ if(assigning){
    const b=BINDS.find(x=>x.id===assigning);
    b.chips=[{code,label,keyId:null,device:'Mouse',eventNote:null,event:null}]; dirty.add(b.id); _bindsResult=null;
    cancelAssign(); toast(t('binds.assigned')+' '+bLabel(b)+' → '+label,'success'); return; }
  const users=BINDS.filter(b=>pcChips(b).some(c=>c.code===code));
  if(!users.length){ toast(label+' '+t('binds.btnFree'),'info'); return; }
  startAssign(users[0].id);
  if(users.length>1) toast(t('binds.changing').replace('{n}',bLabel(users[0]))+' ('+t('binds.alsoOnBtn')+' '+users.slice(1).map(b=>bLabel(b)).join(', ')+')','warn'); }
document.getElementById('bindSearch').oninput=renderBinds;
initSearchBox(document.getElementById('bindSearch'),document.getElementById('bindSearchClear'));
document.getElementById('bindScope').onchange=renderBinds;
async function loadBinds(preserve=false){ const list=document.getElementById('binds-list'); try{
    if(!preserve || !BINDS.length){ list.innerHTML=skeletonRows(5); list.setAttribute('aria-busy','true');
      const d=await call('getBinds'); BINDS=d.binds; presetFile=d.file||'';
      _bindOriginal=new Map(BINDS.map(b=>[b.id,bindSignature(b)])); _bindOriginalChips=new Map(BINDS.map(b=>[b.id,structuredClone(b.chips||[])])); dirty=new Set(); assigning=null;
    }
    buildKeyboard(); refreshProfiles(); renderBinds();
    document.getElementById('bindSearch').placeholder=t('binds.search');
  }catch(e){ BINDS=[]; showStateError(list,t('binds.errTitle'),e.message,()=>loadBinds()); bindsUpdateBar(); } }
document.getElementById('bExport').onclick=()=>{ const blob=new Blob([JSON.stringify(BINDS,null,1)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='dayz_binds.json'; a.click(); };
document.getElementById('bImport').onclick=()=>document.getElementById('bFile').click();
document.getElementById('bResetVanilla').onclick=()=>{
  confirmModal(t('binds.resetT'),
    t('binds.resetB'),
    t('binds.resetBtn'), async()=>{
      const btn=document.getElementById('bResetVanilla'); btn.disabled=true;
      try{ const r=await call('resetBindsToVanilla'); toast(t('binds.resetDone')+' '+(r.reset||0)+' '+t('binds.actions'),'success'); await loadBinds(); }
      catch(e){ toast(e.message||t('binds.resetFail'),'error'); }
      finally{ btn.disabled=false; }
    },{danger:true});
};
function bindSignature(b){ return JSON.stringify(pcChips(b).map(c=>[c.code,c.event||null])); }
function useBindProfile(imported){
  if(!Array.isArray(imported)||!imported.length) throw new Error(t('binds.fileErr'));
  const known=new Map(BINDS.map(b=>[b.id,b])), seen=new Set();
  const updates=new Map();
  for(const entry of imported){
    if(!entry || typeof entry.id!=='string'||seen.has(entry.id)||!known.has(entry.id)||!Array.isArray(entry.chips)) throw new Error(t('binds.fileErr'));
    seen.add(entry.id);
    const chips=entry.chips.map(c=>{
      if(!c || !['Keyboard','Mouse'].includes(c.device) || typeof c.code!=='string'||!/^[km][A-Za-z0-9_]+$/.test(c.code) ||
        (c.event!=null && (typeof c.event!=='string'||!/^[a-zA-Z0-9_]+$/.test(c.event)))) throw new Error(t('binds.fileErr'));
      return {code:c.code, device:c.device, label:typeof c.label==='string'?c.label.slice(0,128):c.code,
        keyId:typeof c.keyId==='string'&&/^[a-zA-Z0-9]+$/.test(c.keyId)?c.keyId:null,
        event:c.event||null,eventNote:typeof c.eventNote==='string'?c.eventNote.slice(0,80):null};
    });
    updates.set(entry.id,chips);
  }
  BINDS=BINDS.map(b=>updates.has(b.id)?{...b,chips:updates.get(b.id)}:b);
  dirty=new Set(BINDS.filter(b=>bindSignature(b)!==_bindOriginal.get(b.id)).map(b=>b.id));
  cancelAssign();
}
function bindText(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

document.getElementById('bFile').onchange=e=>{ const f=e.target.files[0]; if(!f)return; const r=new FileReader();
  r.onload=()=>{ try{useBindProfile(JSON.parse(r.result)); toast(t('binds.imported'),'success');}catch{toast(t('binds.fileErr'),'error');} }; r.readAsText(f); };
function profiles(){ try{return JSON.parse(localStorage.getItem('dzbinds')||'{}')}catch{return {}} }
// Набор биндов: активный пресет (файл) и сохранённые наборы; описание строки - во второй строке списка (data-sub).
function refreshProfiles(){ const sel=document.getElementById('bindProfile'); const p=profiles(), names=Object.keys(p);
  const cur=(presetFile?(!bridge?presetFile.replace(/\(пример\)$/,'('+t('data.example')+')'):presetFile):'')||t('binds.activePreset');
  sel.innerHTML=`<option value="" data-sub="${escAttr(t('binds.activePreset'))}">${esc(cur)}</option>`+names.map(n=>`<option value="${escAttr(n)}">${esc(n)}</option>`).join('');
  sel.title=names.length?'':t('binds.noSets'); sel.dataset.placeholder=t('binds.setPh'); sel.dataset.empty=t('binds.noSets'); }
document.getElementById('bindProfile').onchange=e=>{ const p=profiles(); if(p[e.target.value]){try{useBindProfile(p[e.target.value]); toast(t('binds.loaded')+' '+e.target.value,'success');}catch{toast(t('binds.fileErr'),'error');}} };
document.getElementById('bCancel').onclick=()=>{ if(_bindsBusy) return; bindsDiscard(); toast(t('binds.discarded'),'info'); };
document.getElementById('bSave').onclick=async()=>{
  const btn=document.getElementById('bSave'); if(_bindsBusy||btn.disabled) return;
  const changes=BINDS.filter(b=>dirty.has(b.id)).map(b=>({actionId:b.id, buttons:pcChips(b).map(c=>({code:c.code,event:c.event||null}))}));
  if(!changes.length){ toast(t('binds.noChanges'),'info'); return; }
  _bindsBusy=true; setButtonBusy(btn,true,t('binds.saving')); document.getElementById('bCancel').disabled=true;
  try{ const r=await call('saveBinds',JSON.stringify(changes)); dirty=new Set();
       const msg=t('binds.savedPreset')+' '+(r.saved||changes.length)+' '+t('binds.actions');
       _bindsResult={kind:'ok',text:msg}; toast(msg,'success'); await loadBinds(); }
  catch(e){ const msg=t('binds.saveErr')+' '+(e.message||t('binds.saveFail')); _bindsResult={kind:'error',text:msg}; toast(msg,'error'); }
  finally{ _bindsBusy=false; setButtonBusy(btn,false); bindsUpdateBar(); }
};

// Перевод строк мониторинга от бэкенда (заголовки секций, сообщения, метки и значения метрик).
// Применяется только для EN; целые фразы - первыми, затем динамические шаблоны с числами/единицами.
const MON_PHRASES=[
  ['Всё в порядке, никаких действий не требуется','Everything is fine, no action needed'],
  ['Датчики недоступны (нужны права администратора)','Sensors unavailable (administrator rights required)'],
  ['Ни один датчик температуры не доступен','No temperature sensor is available'],
  ['Температуры в норме','Temperatures are normal'],
  ['Нет данных датчика','No sensor data'],
  ['Критическая нехватка памяти','Critically low memory'],
  ['Мало свободной памяти','Low free memory'],
  ['Одноканальный режим - поставьте вторую планку для +FPS','Single-channel mode - add a second stick for +FPS'],
  ['ОЗУ работает ниже заявленной частоты - включите XMP/EXPO в BIOS','RAM runs below its rated speed - enable XMP/EXPO in BIOS'],
  ['Папка с игрой DayZ не найдена','DayZ game folder not found'],
  ['Мало места на системном диске (<10%)','Low space on the system drive (<10%)'],
  ['DayZ установлена на HDD - долгие загрузки и фризы','DayZ is installed on an HDD - long loads and stutters'],
  ['Система на HDD - медленная работа ОС','The OS is on an HDD - slow system performance'],
  // метки метрик и заголовки секций (длинные - раньше коротких)
  ['Оперативная память','RAM'],
  ['Загрузка CPU','CPU load'],
  ['Загрузка GPU','GPU load'],
  ['Системный диск','System drive'],
  ['Диск с игрой','Game drive'],
  ['Температура','Temperature'],
  ['Модули','Modules'],
  ['Частота','Frequency'],
  ['Объём','Capacity'],
  ['ОЗУ','RAM'],
  ['Диск','Disk'],
];
function tMon(s){
  if(I18N.lang!=='en' || s==null) return s;
  let x=String(s).replace(/[—–]/g,'-');
  for(const [ru,en] of MON_PHRASES) x=x.split(ru).join(en);
  x=x.replace(/Свободно на /g,'Free on ')
     .replace(/Свободно /g,'Free ')
     .replace(/Занято /g,'Used ')
     .replace(/занято /g,'used ')
     .replace(/ - обратите внимание/g,' - needs attention')
     .replace(/: перегрев /g,': overheat ')
     .replace(/: высокая температура /g,': high temperature ')
     .replace(/ шт · двухканальный/g,' pcs · dual-channel')
     .replace(/ шт · одноканальный/g,' pcs · single-channel')
     .replace(/\(заявлено /g,'(rated ')
     .replace(/ ГБ/g,' GB')
     .replace(/ МГц/g,' MHz')
     .replace(/неизвестно/g,'unknown');
  return x;
}
// Статус раздела мониторинга: иконка + слово (цвет не единственный признак).
const MON_BADGE={good:'applied',middle:'attention',bad:'error',unknown:'unknown'};
function monBadge(level,texts){ const k=({Good:'good',Middle:'middle',Bad:'bad',Unknown:'unknown'})[level]||'unknown'; return statusBadge(MON_BADGE[k],texts[level]||level||t('mon.lvl.unknown')); }
async function refreshStats(){
  try{const d=await call('getMonitoring');
    const s=d.sensors||{};
    const cpuName=(d.cpu.name||'').replace(/\(R\)|\(TM\)|CPU|Processor/g,'').trim();
    const osName=(d.os?.caption||'Windows').replace(/Microsoft |Майкрософт /g,'');
    const sl=document.getElementById('sysLine'); if(sl)sl.textContent=`${osName} · ${t('mon.build')} ${d.os?.build||'-'}`;
    const mh=document.getElementById('monitor'); const lvl={Good:'good',Middle:'middle',Bad:'bad',Unknown:'unknown'};
    const lvlText={Good:t('mon.lvl.good'),Middle:t('mon.lvl.middle'),Bad:t('mon.lvl.bad'),Unknown:t('mon.lvl.unknown')};
    let cpuCard=null, ramCard=null, diskCard=null; const otherCards=[];
    (d.sections||[]).forEach(sec=>{
      const isTemp = sec.id==='temperature-monitoring' || sec.title==='Температура';
      const isRam = sec.id==='ram-monitoring' || sec.title==='Оперативная память';
      const isDisk = sec.id==='disk-monitoring' || sec.title==='Диск';
      const title = isTemp ? t('mon.cpu') : (isRam ? t('mon.ram') : tMon(sec.title));
      let metrics = sec.metrics||[];
      let messages = sec.messages||[];
      let level = sec.level;
      if(isTemp){
        metrics = metrics.filter(m=>!/gpu|видеокарт/i.test(m.label))
          .map(m=> m.label==='CPU' ? {label:t('mon.temp'),value:m.value}
                : /загрузка cpu/i.test(m.label) ? {label:t('mon.load'),value:m.value} : m);
        messages = messages.filter(x=>!/gpu|видеокарт/i.test(x));
        const cpuT=s.cpuTempC;
        if(cpuT!=null) level = cpuT<=80?'Good':(cpuT<=90?'Middle':'Bad');
        if(!messages.length) messages=[ level==='Good'?t('mon.tempOk'):(level==='Bad'?t('mon.tempHighCpu'):t('mon.tempElevCpu')) ];
        metrics = metrics.slice();
        if(s.cpuClockMhz!=null) metrics.push({label:t('mon.clock'),value:(s.cpuClockMhz/1000).toFixed(2)+' '+t('unit.ghz')});
        if(s.cpuPowerW!=null) metrics.push({label:t('mon.power'),value:Math.round(s.cpuPowerW)+' '+t('unit.w')});
      }
      if(isDisk && s.diskActivityPercent!=null){
        metrics = [{label:t('mon.diskActivity'),value:Math.round(s.diskActivityPercent)+'%'}, ...metrics];
      }
      if(isRam){
        metrics = metrics.filter(m=>!/модул/i.test(m.label));
        const vi = metrics.findIndex(m=>/объ[её]м/i.test(m.label));
        if(vi>=0){
          const parts = String(metrics[vi].value||'').split(/·\s*занято\s*/i);
          if(parts.length===2) metrics.splice(vi,1,
            {label:t('mon.used'), value:parts[1].trim()},
            {label:t('mon.capacity'), value:parts[0].trim()});
        }
      }
      const sub = isTemp ? `${cpuName} · ${d.cpu.cores} ${t('mon.cores')}` : '';
      const c=document.createElement('div'); c.className='mcard '+(lvl[level]||'');
      c.innerHTML=`<div class="t">${title}${monBadge(level,lvlText)}</div>`+
        (sub?`<div class="sub">${sub}</div>`:'')+
        metrics.map(m=>`<div class="m"><span>${tMon(m.label)}</span><b>${tMon(m.value)}</b></div>`).join('')+
        messages.map(x=>`<div class="msg">${tMon(x)}</div>`).join('');
      if(isTemp) cpuCard=c; else if(isRam) ramCard=c; else if(isDisk) diskCard=c; else otherCards.push(c);
    });
    const gt=s.gpuTempC, gl=s.gpuLoad, vram=d.gpu?.vramGb;
    const gLevel = gt!=null ? (gt<=75?'good':(gt<=85?'middle':'bad')) : 'unknown';
    const gTxt={good:t('mon.gpu.good'),middle:t('mon.gpu.middle'),bad:t('mon.gpu.bad'),unknown:t('mon.gpu.unknown')}[gLevel];
    const gpuCard=document.createElement('div'); gpuCard.className='mcard '+gLevel;
    let gm='';
    if(gt!=null) gm+=`<div class="m"><span>${t('mon.temp')}</span><b>${gt} °C</b></div>`;
    if(gl!=null) gm+=`<div class="m"><span>${t('mon.load')}</span><b>${gl}%</b></div>`;
    if(s.gpuClockMhz!=null) gm+=`<div class="m"><span>${t('mon.clock')}</span><b>${Math.round(s.gpuClockMhz)} ${t('unit.mhz')}</b></div>`;
    if(s.gpuMemUsedMb!=null){
      const used=(s.gpuMemUsedMb/1024).toFixed(1);
      const totGb=s.gpuMemTotalMb!=null?(s.gpuMemTotalMb/1024).toFixed(1):(vram!=null?vram:null);
      gm+=`<div class="m"><span>${t('mon.vramUsed')}</span><b>${used}${totGb?(' / '+totGb):''} ${t('bytes.GB')}</b></div>`;
    } else if(vram!=null) gm+=`<div class="m"><span>${t('mon.vram')}</span><b>${vram} ${t('bytes.GB')}</b></div>`;
    if(s.gpuPowerW!=null) gm+=`<div class="m"><span>${t('mon.power')}</span><b>${Math.round(s.gpuPowerW)} ${t('unit.w')}</b></div>`;
    const gMsg = gLevel==='bad' ? `<div class="msg">${t('mon.gpuOverheat')}${gt!=null?` (${gt} °C)`:''}</div>`
               : gLevel==='middle' ? `<div class="msg">${t('mon.gpuElev')}</div>`
               : (gt!=null?`<div class="msg">${t('mon.tempOk')}</div>`:'');
    gpuCard.innerHTML=`<div class="t">${t('mon.gpu')}${statusBadge(MON_BADGE[gLevel]||'unknown',gTxt)}</div>`+
      `<div class="sub">${d.gpu?.name||'-'}${d.gpu?.driverVersion?' · '+t('mon.driver')+' '+d.gpu.driverVersion:''}</div>`+gm+gMsg;
    let coolingCard=null;
    if(s.moboTempC!=null || s.fanRpm!=null){
      coolingCard=document.createElement('div'); coolingCard.className='mcard';
      let cm='';
      if(s.moboTempC!=null) cm+=`<div class="m"><span>${t('mon.mobo')}</span><b>${s.moboTempC} °C</b></div>`;
      if(s.fanRpm!=null) cm+=`<div class="m"><span>${t('mon.fan')}</span><b>${s.fanRpm} ${t('unit.rpm')}</b></div>`;
      coolingCard.innerHTML=`<div class="t">${t('mon.cooling')}</div>`+cm;
    }
    // Верхний блок - процессор и видеокарта; нижний - ОЗУ, диск, охлаждение.
    const top=[cpuCard, gpuCard].filter(Boolean);
    const bot=[ramCard, diskCard, coolingCard, ...otherCards].filter(Boolean);
    const colsCls=n=>n<=1?' cols-1':(n===2?' cols-2':' cols-3');
    const topRow=document.createElement('div'); topRow.className='mcards'+colsCls(top.length);
    top.forEach(c=>topRow.appendChild(c));
    const botRow=document.createElement('div'); botRow.className='mcards mcards-row2'+colsCls(bot.length);
    bot.forEach(c=>botRow.appendChild(c));
    mh.innerHTML=''; mh.appendChild(topRow); if(botRow.children.length) mh.appendChild(botRow);
    if(s.available===false){ const n=document.createElement('div'); n.className='note is-spaced';
      n.textContent=t('mon.sensorsUnavail')+' '+(s.error||t('mon.sensorsAdmin')); mh.appendChild(n); }
  }catch(e){ const sl=document.getElementById('sysLine'); if(sl)sl.textContent=e.message;
    document.getElementById('monitor').innerHTML=`<div class="note">${e.message}</div>`;}
}
// ===== Мониторинг, «В игре» и «Сессии» на общей странице =====
let _statsSection='monitor';
function buildStatsSide(){
  const host=document.getElementById('statsSide'); if(!host) return;
  const monitor=suiteIsMonitor(),page=document.getElementById('stats'),title=document.getElementById('statsTitle'),lead=page.querySelector('.lead');
  const titleKey=monitor?'nav.monitor':_statsSection==='sessions'?'nav.sessions':'nav.inGame';
  const leadKey=monitor?'stats.monitorLead':_statsSection==='sessions'?'stats.sessionsLead':'stats.inGameLead';
  page.classList.toggle('stats-single',!monitor);host.parentElement.hidden=!monitor;
  page.classList.toggle('stats-processes',_statsSection==='processes');
  title.setAttribute('data-i18n',titleKey);title.textContent=t(titleKey);
  lead.setAttribute('data-i18n',leadKey);lead.textContent=t(leadKey);
  if(typeof navigationRender==='function')navigationRender('stats');
}
function selectStatsSection(key){
  const changed=_statsSection!==key;
  _statsSection=key;
  buildStatsSide();
  const show=(id,on)=>{ const el=document.getElementById(id); if(el) el.style.display=on?'':'none'; };
  show('statsMonitorView',key==='monitor');
  show('statsProcessesView',key==='processes');
  show('statsFrametimeView',key==='frametime');
  show('statsSessionsView',key==='sessions');
  if(typeof navigationSync==='function')navigationSync();
  if(key==='frametime'){ initFpsOverlayCard(); renderFpsExtra(); refreshFpsLive(); }
  else if(key==='sessions') loadSessions();
  else if(key==='processes')loadSuiteResources();
  else refreshStats();
  if(changed){ const page=document.getElementById('stats'); if(page) page.scrollTop=0; }
}
async function loadStats(){ buildStatsSide(); selectStatsSection(_statsSection); }
let statsTimer=null;
function refreshActiveStats(){
  if(_statsSection==='monitor') refreshStats();
  else if(_statsSection==='processes')loadSuiteResources();
  else if(_statsSection==='frametime') refreshFpsLive();
  else if(_statsSection==='sessions') loadSessions();
}
function startStatsLive(){ stopStatsLive(); if(document.hidden) return;
  buildStatsSide();
  refreshActiveStats();
  statsTimer=setInterval(()=>{ if(!document.hidden) refreshActiveStats(); }, 5000); }
function stopStatsLive(){ if(statsTimer){ clearInterval(statsTimer); statsTimer=null; } }
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) stopStatsLive();
  else if(document.querySelector('#stats.page.active')) startStatsLive();
});

let _ovOn=false, _fpsInited=false, _ovCorner='TopRight', _ovColor='#FFFFFF', _ovScale=1;
const FPS_OV_CORNERS=[['TopLeft','↖ Сверху слева'],['TopRight','↗ Сверху справа'],['BottomLeft','↙ Снизу слева'],['BottomRight','↘ Снизу справа']];
const FPS_OV_COLORS=['#FFFFFF','#5BE37A','#35D9E0','#FFD23F','#FF8A3D','#FF5D73'];
const FPS_OV_SIZES=[['Маленький',0.8],['Средний',1],['Большой',1.3]];
const FPS_MAX_POINTS=180;
const _fpsHist=[];
let _fpsSum=0, _fpsCount=0, _fpsPeak=0;

function initFpsOverlayCard(){
  const fc=document.getElementById('fpsCard'); if(!fc) return;
  if(_fpsInited){ redrawFpsGraph(); return; }
  _fpsInited=true;
  const GEAR=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>`;
  fc.innerHTML=`
    <div class="row fps-card-row"><div class="main">
      <div class="name fps-title"><span data-i18n="fps.title">${t('fps.title')}</span>
        <span class="sw" id="fpsOvSw" role="switch" title="${t('fps.enableTitle')}" data-i18n-title="fps.enableTitle"></span>
        <button class="iconbtn icon-only" id="fpsOvGear" title="${t('fps.gearTitle')}" aria-label="${t('fps.gearTitle')}" data-i18n-title="fps.gearTitle">${GEAR}</button></div>
      <div class="hint" data-i18n="fps.hint">${t('fps.hint')}</div></div>
      <div class="ft-live">
        <div class="ft-now"><span class="ft-num" id="fpsCur">-</span><span class="ft-unit" data-i18n="unit.fps">${t('unit.fps')}</span></div>
        <div class="ft-aux"><span><b id="fpsAvg">-</b> <i data-i18n="ft.sAvg">${t('ft.sAvg')}</i></span><span><b id="fpsMax">-</b> <i data-i18n="ft.sMax">${t('ft.sMax')}</i></span></div>
      </div>
    </div>`;

  const sw=document.getElementById('fpsOvSw');
  sw.onclick=async()=>{
    try{
      if(!_ovOn){ await call('startFpsOverlay'); _ovOn=true; sw.classList.add('on'); resetFpsStats(); }
      else { await call('stopFpsOverlay'); _ovOn=false; sw.classList.remove('on'); }
    }catch(e){ toast(e.message,'error'); }
  };

  document.getElementById('fpsOvGear').onclick=openFpsSettings;

  (async()=>{
    try{ const s=await call('getOverlaySettings'); if(!s) return;
      if(s.corner) _ovCorner=s.corner;
      if(s.color){ _ovColor=s.color;
        const g=id=>document.getElementById(id);
        if(g('fpsLive'))g('fpsLive').style.color=_ovColor;
        if(g('fpsCur'))g('fpsCur').style.color=_ovColor; }
      if(s.size) _ovScale=s.size;
    }catch(e){}
  })();
}

function openFpsSettings(){
  const back=document.createElement('div'); back.className='modal-back';
  const pressed=(on)=>`aria-pressed="${on?'true':'false'}"`;
  back.innerHTML=`<div class="modal fps-modal" role="dialog" aria-modal="true" aria-labelledby="fpsSetTitle" aria-describedby="fpsSetDesc">
    <h3 id="fpsSetTitle">${t('fps.settingsT')}</h3>
    <p id="fpsSetDesc">${t('fps.settingsDesc')}</p>
    <div class="name fps-sec">${t('fps.position')}</div>
    <div id="mCorners" class="fps-grid" role="group" aria-label="${t('fps.position')}">
      ${FPS_OV_CORNERS.map(([c])=>`<button type="button" class="bbtn choice" data-corner="${c}" ${pressed(c===_ovCorner)}>${t('fps.corner.'+c)}</button>`).join('')}
    </div>
    <div class="name fps-sec">${t('fps.color')}</div>
    <div class="fps-row" id="mColors" role="group" aria-label="${t('fps.color')}">
      ${FPS_OV_COLORS.map(c=>`<button type="button" class="swatch${c===_ovColor?' on':''}" data-color="${c}" title="${c}" aria-label="${c}" aria-pressed="${c===_ovColor}" style="background:${c}"></button>`).join('')}
    </div>
    <div class="name fps-sec">${t('fps.size')}</div>
    <div class="fps-row" id="mSizes" role="group" aria-label="${t('fps.size')}">
      ${FPS_OV_SIZES.map(([l,v])=>`<button type="button" class="bbtn choice" data-size="${v}" ${pressed(v===_ovScale)}>${t('fps.size.'+(v<1?'small':v>1?'large':'medium'))}</button>`).join('')}
    </div>
    <div class="acts"><button type="button" class="bbtn primary" data-act="close">${t('common.done')}</button></div>
  </div>`;
  document.body.appendChild(back);
  requestAnimationFrame(()=>back.classList.add('show'));
  const close=()=>{ back.classList.remove('show'); setTimeout(()=>back.remove(),160); };
  back.addEventListener('click',e=>{ if(e.target===back) close(); });
  back.querySelector('[data-act="close"]').onclick=close;

  back.querySelectorAll('#mCorners [data-corner]').forEach(b=>{
    b.onclick=async()=>{
      try{ await call('setOverlayCorner', b.dataset.corner); _ovCorner=b.dataset.corner;
        back.querySelectorAll('#mCorners [data-corner]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      }catch(e){ toast(e.message,'error'); }
    };
  });

  back.querySelectorAll('#mColors [data-color]').forEach(b=>{
    b.onclick=async()=>{
      try{ await call('setOverlayColor', b.dataset.color); _ovColor=b.dataset.color;
        back.querySelectorAll('#mColors [data-color]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});
        const g=id=>document.getElementById(id);
        if(g('fpsLive'))g('fpsLive').style.color=_ovColor;
        if(g('fpsCur'))g('fpsCur').style.color=_ovColor;
      }catch(e){ toast(e.message,'error'); }
    };
  });

  back.querySelectorAll('#mSizes [data-size]').forEach(b=>{
    b.onclick=async()=>{
      try{ const v=parseFloat(b.dataset.size); await call('setOverlaySize', v); _ovScale=v;
        back.querySelectorAll('#mSizes [data-size]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      }catch(e){ toast(e.message,'error'); }
    };
  });
}

function resetFpsStats(){
  _fpsHist.length=0; _fpsSum=0; _fpsCount=0; _fpsPeak=0;
  const g=id=>document.getElementById(id);
  ['fpsCur','fpsAvg','fpsMax'].forEach(i=>{const e=g(i); if(e)e.textContent='-';});
  redrawFpsGraph();
}

function pushFps(v){
  if(!isFinite(v)||v<=0) return;
  const live=document.getElementById('fpsLive'); if(live) live.textContent=v;
  _fpsHist.push(v); if(_fpsHist.length>FPS_MAX_POINTS) _fpsHist.shift();
  _fpsSum+=v; _fpsCount++; if(v>_fpsPeak)_fpsPeak=v;
  const g=id=>document.getElementById(id);
  if(g('fpsCur'))g('fpsCur').textContent=v;
  if(g('fpsAvg'))g('fpsAvg').textContent=Math.round(_fpsSum/_fpsCount);
  if(g('fpsMax'))g('fpsMax').textContent=_fpsPeak;
  redrawFpsGraph();
}

function redrawFpsGraph(){
  const line=document.getElementById('fpsLine'); if(!line) return;
  const fill=document.getElementById('fpsLineFill');
  const W=560,H=90,n=_fpsHist.length;
  if(n<2){ line.setAttribute('points',''); if(fill)fill.setAttribute('points',''); return; }
  const hi=Math.max(..._fpsHist), lo=Math.min(..._fpsHist);
  const top=hi+2, bot=Math.max(0,lo-2), span=Math.max(1,top-bot);
  const pts=_fpsHist.map((v,i)=>`${(i/(n-1)*W).toFixed(1)},${(H-(v-bot)/span*H).toFixed(1)}`).join(' ');
  line.setAttribute('points',pts);
  if(fill)fill.setAttribute('points',`0,${H} ${pts} ${W},${H}`);
}

// ===== Раздел «Фреймтайм»: плитки low/стоттеры, сравнение «до/после» =====
function renderFpsExtra(){
  const host=document.getElementById('fpsExtra'); if(!host) return;
  host.innerHTML=`
    <div class="tiles tiles--top">
      <div class="tile"><div class="l">${t('ft.low1')}</div><div class="b" id="ftLow1">-</div><div class="s">${t('ft.low1Hint')}</div></div>
      <div class="tile"><div class="l">${t('ft.low01')}</div><div class="b" id="ftLow01">-</div><div class="s">${t('ft.low01Hint')}</div></div>
      <div class="tile"><div class="l">${t('ft.stutter')}</div><div class="b" id="ftStut">-</div><div class="s" id="ftStutHint"></div></div>
    </div>`;
}

async function refreshFpsLive(){
  const g=id=>document.getElementById(id);
  if(!g('ftStut')) return;
  let d; try{ d=await call('getFpsLive'); }catch(e){ return; }
  const su=d&&d.summary, n=su?su.sampleCount:0;
  if(!n){
    ['ftLow1','ftLow01','ftStut'].forEach(i=>{const e=g(i); if(e)e.textContent='-';});
    if(g('ftStutHint')) g('ftStutHint').textContent='';
    return;
  }
  const r=Math.round;
  if(g('ftLow1'))g('ftLow1').textContent=r(su.onePercentLow);
  if(g('ftLow01'))g('ftLow01').textContent=r(su.pointOnePercentLow);
  if(g('ftStut'))g('ftStut').textContent=su.stutterCount;
  if(g('ftStutHint'))g('ftStutHint').textContent=`> ${r(su.stutterThresholdMs)} ${t('unit.ms')}`;
}

// ===== Раздел «Сессии» =====
function fmtDur(min){
  const m=Math.round(min||0);
  if(m<60) return m+' '+t('unit.min');
  return Math.floor(m/60)+' '+t('unit.h')+' '+(m%60)+' '+t('unit.min');
}
async function loadSessions(){
  const list=document.getElementById('sessionsList'), sum=document.getElementById('sessionsSummary');
  if(!list) return;
  let arr; try{ arr=await call('getSessions'); }catch(e){ list.innerHTML=`<div class="note">${e.message}</div>`; return; }
  if(!arr||!arr.length){ if(sum)sum.textContent=''; list.innerHTML=`<div class="note">${t('sess.empty')}</div>`; return; }
  const totalMin=arr.reduce((a,s)=>a+(s.durationMinutes||0),0);
  if(sum) sum.textContent=t('sess.summary')
    .replace('{count}',arr.length).replace('{hours}',(totalMin/60).toFixed(1)).replace('{avg}',fmtDur(totalMin/arr.length));
  const loc=I18N.locale();
  list.innerHTML='<div class="tiles tiles--list">'+arr.map(s=>{
    const d=new Date(s.startUtc);
    const when=isNaN(d)?s.startUtc:d.toLocaleString(loc,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    const parts=[fmtDur(s.durationMinutes)];
    if(s.avgFps!=null) parts.push(`${t('ft.avg')} ${Math.round(s.avgFps)}`);
    if(s.onePercentLow!=null) parts.push(`1% low ${Math.round(s.onePercentLow)}`);
    if(s.peakCpuTempC!=null) parts.push(`CPU ${Math.round(s.peakCpuTempC)}°`);
    if(s.peakGpuTempC!=null) parts.push(`GPU ${Math.round(s.peakGpuTempC)}°`);
    return `<div class="tile fps-sess">
      <div><div class="b">${when}</div><div class="s">${parts.join(' · ')}</div></div></div>`;
  }).join('')+'</div>';
}

// Ник профиля: пустые, «-» и числа из 10+ цифр (SteamID) ником не считаются.
function isRealNick(v){ const s=String(v==null?'':v).trim(); return !!s && s!=='-' && s!=='—' && !/^\d{10,}$/.test(s); }
const nickInitial=nick=>{ const m=String(nick||'').trim().match(/^[\p{L}\p{N}]/u); return m?m[0].toUpperCase():''; };
const profileDebugOn=()=>{ try{ return localStorage.getItem('dztDebug')==='profile'; }catch{ return false; } };
// Аватар и подпись внизу меню: картинка, иначе первая буква/цифра ника, иначе иконка; подпись - ник или «Профиль».
function setTopProfile(persona,avatarUrl){
  const ta=document.getElementById('topAvatar'),tn=document.getElementById('topNick');
  const icon=()=>{ if(ta) ta.innerHTML=MenuConfig.svg('user'); };
  if(ta){
    const initial=nickInitial(persona);
    if(avatarUrl){ const img=document.createElement('img'); img.alt=''; img.onerror=icon; img.src=avatarUrl; ta.textContent=''; ta.appendChild(img); }
    else if(initial) ta.textContent=initial;
    else icon();
  }
  if(tn){ tn.textContent=persona||t('profile.btn'); tn.title=persona||''; }
}
async function loadProfile(){
  let p={},st={},pErr=null,sErr=null;
  try{ p=(await call('getProfileStats'))||{}; }catch(e){ pErr=e; }
  try{ st=(await call('getSteamProfile'))||{}; }catch(e){ sErr=e; }
  const card=document.getElementById('profileCard');
  if(profileDebugOn()) console.debug('[dzt] profile raw',{personaName:st.personaName,accountName:st.accountName,nick:p.nick,avatar:st.avatar?String(st.avatar).slice(0,40):st.avatar,pErr:pErr&&pErr.message,sErr:sErr&&sErr.message});
  if(pErr&&sErr&&card){
    const pt0=document.getElementById('profileTiles'); if(pt0) pt0.innerHTML='';
    showStateError(card,t('profile.errTitle'),sErr.message||pErr.message,()=>loadProfile());
    setTopProfile('','');
    return;
  }
  const persona = [st.personaName, st.accountName, p.nick].find(isRealNick) || '';
  const personaText = persona ? String(persona).trim() : '';
  const dayzNick = isRealNick(p.nick) ? String(p.nick).trim() : '-';
  const hn=document.getElementById('homeName');
  if(hn) hn.textContent = personaText || t('home.player');
  const avatarUrl = safeImgUrl(st.avatar);
  setTopProfile(personaText,avatarUrl);
  const initial=nickInitial(personaText);
  const avatarHtml = avatarUrl ? `<img class="avatar-lg" src="${escAttr(avatarUrl)}" alt="">` : `<div class="avatar-lg">${initial?esc(initial):MenuConfig.svg('user')}</div>`;
  if(profileDebugOn()){ const ta=document.getElementById('topAvatar'),tn=document.getElementById('topNick'); console.debug('[dzt] profile shown',{persona:personaText,topAvatar:ta&&ta.textContent,topNick:tn&&tn.textContent,homeName:hn&&hn.textContent}); }
  const hours = st.hoursDayZ!=null ? (Math.round(st.hoursDayZ)+' '+t('unit.hours')) : '-';
  const hoursHint = st.hoursDayZ==null ? t('profile.noData') : '';
  const twoWk = st.hours2weeks!=null ? (st.hours2weeks+' '+t('unit.hours')) : '-';
  let created = '-';
  if(st.memberSince){ const d=new Date(st.memberSince); created = isNaN(d) ? st.memberSince : d.toLocaleDateString(I18N.locale()); }
  const privHint = st.profilePublic===false ? t('profile.hidden') : '';
  let bansTxt='-', bansHint=privHint, bansCls='';
  if(st.bans){
    if(st.bans.banned){ bansTxt=t('profile.bansYes'); bansCls=' is-crit';
      bansHint=(st.bans.types||[]).map(x=>I18N.td(x)).join(', '); }
    else { bansTxt=t('profile.bansNo'); bansCls=' is-ok'; }
  }
  const pt=document.getElementById('profileTiles');
  if(pt) pt.innerHTML=`
    <div class="tile"><div class="l">${t('profile.hours')}</div><div class="b">${hours}</div><div class="s">${hoursHint||t('profile.steamAcc')}</div></div>
    <div class="tile"><div class="l">${t('profile.activity')}</div><div class="b">${twoWk}</div><div class="s">${t('profile.last2weeks')}</div></div>
    <div class="tile"><div class="l">${t('profile.bans')}</div><div class="b${bansCls}">${esc(bansTxt)}</div><div class="s">${esc(bansHint||'')}</div></div>`;
  const steamWarn=sErr?`<p class="note warn">${esc(t('profile.steamFail'))} ${esc(sErr.message)}</p>`:'';
  document.getElementById('profileCard').innerHTML=steamWarn+`
    <div class="phead">${avatarHtml}<div><div class="pn">${esc(personaText||t('profile.btn'))}</div><div class="pid">SteamID64: ${esc(st.steamId64||'-')}</div></div></div>
    <div class="row"><div class="main"><div class="name">${t('profile.lastNick')}</div><div class="hint">${t('profile.inDayZ')}</div></div><span class="val">${esc(dayzNick)}</span></div>
    <div class="row"><div class="main"><div class="name">${t('profile.lastServer')}</div><div class="hint">${esc(p.lastServerName||'-')}</div></div><span class="val">${esc(p.lastServerIp||'')}</span></div>
    <div class="row"><div class="main"><div class="name">${t('profile.created')}</div><div class="hint">${t('profile.steamAcc')}</div></div><span class="val">${esc(created)}</span></div>`;
}
document.getElementById('profileRefresh')?.addEventListener('click',async e=>{
  const b=e.currentTarget; setButtonBusy(b,true,t('profile.refreshing'));
  try{ await loadProfile(); } finally{ setButtonBusy(b,false); b.disabled=false; b.textContent=t('common.refresh'); }
});

// ===== Логи и резервные копии (в «Настройках») =====
document.getElementById('openLogs')?.addEventListener('click',async()=>{
  try{ await call('openLogsFolder'); toast(t('settings.logsOpened'),'success'); }
  catch(e){ toast(e.message||t('settings.logsFail'),'error'); }
});
document.getElementById('openSysRestore')?.addEventListener('click',async()=>{
  try{ await call('openSystemRestore'); }catch(e){ toast(e.message||t('settings.openFail'),'error'); }
});
let _backupItems=[], _backupIndex=0, _backupMode='loading', _backupError='', _backupResize=null;
function backupPage(items,index,size){
  size=Math.max(1,Math.floor(Number(size)||1));
  const pages=Math.max(1,Math.ceil(items.length/size));
  const page=Math.min(pages-1,Math.max(0,Math.floor(Number(index)||0)));
  return {items:items.slice(page*size,(page+1)*size),page,pages};
}
function backupRowsForHeight(height,rowHeight=54,gap=8){
  return Math.max(1,Math.floor((Math.max(0,Number(height)||0)+gap)/(rowHeight+gap)));
}
function renderBackups(){
  const host=document.getElementById('backupList'),pager=document.getElementById('backupPager'); if(!host||!pager)return;
  if(_backupMode==='ready'&&_backupItems.length&&host.clientHeight===0)return;
  pager.hidden=true; host.innerHTML='';
  if(_backupMode!=='ready'||!_backupItems.length){
    const message=document.createElement('div'); message.className='backup-empty';
    message.textContent=_backupMode==='loading'?t('backup.loading'):_backupMode==='error'?t('backup.loadFail'):t('backup.none');
    if(_backupMode==='error'){
      message.title=_backupError;
      const retry=document.createElement('button');retry.type='button';retry.className='bbtn';retry.textContent=t('common.refresh');
      retry.onclick=()=>loadBackups();message.appendChild(document.createElement('br'));message.appendChild(retry);
    }
    host.removeAttribute('role');host.appendChild(message);return;
  }
  // The footer stays outside the row viewport; show it before measuring available row space.
  pager.hidden=false;host.setAttribute('role','list');
  const rowHeight=parseFloat(getComputedStyle(host).getPropertyValue('--backup-row-height'))||54;
  const page=backupPage(_backupItems,_backupIndex,backupRowsForHeight(host.clientHeight,rowHeight));
  _backupIndex=page.page;
  page.items.forEach(it=>host.appendChild(backupRow(it)));
  document.getElementById('backupPageInfo').textContent=t('backup.page').replace('{page}',page.page+1).replace('{total}',page.pages);
  document.getElementById('backupPrev').disabled=page.page===0;
  document.getElementById('backupNext').disabled=page.page===page.pages-1;
}
function initBackupPager(){
  const host=document.getElementById('backupList');if(!host)return;
  document.getElementById('backupPrev').onclick=()=>{_backupIndex--;renderBackups();};
  document.getElementById('backupNext').onclick=()=>{_backupIndex++;renderBackups();};
  if(typeof ResizeObserver!=='undefined'){
    _backupResize=new ResizeObserver(()=>renderBackups());_backupResize.observe(host);
  }else window.addEventListener('resize',renderBackups);
}
async function loadBackups(preserve=false){
  if(preserve&&_backupMode==='ready'){renderBackups();return;}
  _backupMode='loading';renderBackups();
  try{_backupItems=await call('getBackups');_backupMode='ready';}
  catch(e){_backupItems=[];_backupMode='error';_backupError=e.message||'';}
  renderBackups();
}
const RP_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
function backupRow(it){
  const el=document.createElement('div'); el.className='rp-item'; el.setAttribute('role','listitem');
  const d=it.whenUtc?new Date(it.whenUtc):null;
  const when=(d&&!isNaN(d))?d.toLocaleString(I18N.locale(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  el.innerHTML=`<div class="rp-ic">${RP_IC}</div>
    <div class="main"><div class="name">${esc(I18N.restorePointName(it.name)||t('backup.defName'))}</div><div class="hint">${when}</div></div>`;
  el.querySelector('.name').title=I18N.restorePointName(it.name)||t('backup.defName');
  return el;
}

// Автозапуск: на время вызова aria-busy, при ошибке тост и тумблер остаётся в прежнем положении.
async function loadSettings(){ try{const a=await call('getAutostart'); const sw=document.getElementById('autostartSw');
    sw.classList.toggle('on',!!a.enabled);
    sw.onclick=async()=>{
      if(sw.getAttribute('aria-busy')==='true') return;
      const nv=!sw.classList.contains('on'); sw.setAttribute('aria-busy','true');
      try{await call('setAutostart',nv); sw.classList.toggle('on',nv);}
      catch(e){toast(e.message||t('settings.autostartFail'),'error');}
      finally{sw.setAttribute('aria-busy','false');}
    };
  }catch(e){}
}

const LOG_CAT_KEYS=['tweak','graphics','binds','restore','startup','power','cleanup','support','app'];
const LOG_ACT_KEYS=['apply','restore','restore-all','create-point','reset','verify','save','export','clear','enable','disable','delete','set-scheme','delete-scheme','clean','clean-all'];
function logCatLabel(c){ return LOG_CAT_KEYS.includes(c) ? t('logcat.'+c) : c; }
function logActLabel(a){ return LOG_ACT_KEYS.includes(a) ? t('logact.'+a) : a; }
// Карта названий твиков RU→EN (из каталога твиков) - для перевода текста записей журнала.
let _tweakRu2En=null;
async function ensureTweakNames(){
  if(_tweakRu2En) return _tweakRu2En;
  const map={};
  try{ (await call('getWindowsTweaks')||[]).forEach(x=>{ const o=I18N.TWEAK_EN[x.id] || (x.englishName?{name:x.englishName}:null); if(o&&x.name) map[x.name]=o.name; }); }
  catch(e){}
  _tweakRu2En=map; return map;
}
function logTarget(e){
  const s=e.target||'';
  if(I18N.lang!=='en') return s;
  if(e.category==='tweak' && _tweakRu2En && _tweakRu2En[s]) return _tweakRu2En[s];
  return I18N.logText(s);
}
function logTime(iso){ const d=new Date(iso); if(isNaN(d))return iso||'';
  return d.toLocaleString(I18N.locale(),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }
let _logItems=[], _logCat='all', _logErrOnly=false;
const LOG_RES={ok:['applied','log.res.ok'],fail:['error','log.res.fail'],deferred:['attention','log.res.deferred'],info:['not-applied','log.res.info','info']};
async function loadLog(){
  const host=document.getElementById('logList'); if(!host) return;
  host.innerHTML=skeletonRows(5); host.setAttribute('aria-busy','true');
  await ensureTweakNames();
  const fb=document.getElementById('logFilter');
  try{ _logItems=await call('getActionLog',200); }
  catch(e){ showStateError(host,t('log.errTitle'),e.message,()=>loadLog()); if(fb) fb.innerHTML=''; return; }
  if(!_logItems.length){
    showEmpty(host,t('log.emptyTitle'),t('log.empty'));
    if(fb) fb.innerHTML=''; return;
  }
  host.setAttribute('aria-busy','false');
  buildLogFilter(); renderLog();
}
function buildLogFilter(){
  const fb=document.getElementById('logFilter'); if(!fb) return;
  const cats=[...new Set(_logItems.map(e=>e.category))];
  const errCount=_logItems.filter(e=>e.result==='fail').length;
  const chip=(id,label,cls)=>`<button type="button" class="fchip${cls||''}" data-cat="${id}" aria-pressed="${cls?'true':'false'}">${label}</button>`;
  let html=chip('all',t('cat.all'),_logCat==='all'?' on':'')
    + cats.map(c=>chip(c,logCatLabel(c),_logCat===c?' on':'')).join('');
  if(errCount){ html+=`<span class="fb-sp"></span>`
    + `<button type="button" class="fchip err${_logErrOnly?' on':''}" id="logErrBtn" aria-pressed="${_logErrOnly}">${t('log.errorsOnly')}<span class="fcount">${errCount}</span></button>`; }
  fb.innerHTML=html;
  fb.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{ _logCat=b.dataset.cat; buildLogFilter(); renderLog(); });
  const eb=fb.querySelector('#logErrBtn'); if(eb) eb.onclick=()=>{ _logErrOnly=!_logErrOnly; buildLogFilter(); renderLog(); };
}
function renderLog(){
  const host=document.getElementById('logList'); if(!host) return;
  const items=_logItems.filter(e=>(_logCat==='all'||e.category===_logCat) && (!_logErrOnly||e.result==='fail'));
  if(!items.length){ showEmpty(host,t('log.emptyFilter')); return; }
  const card=document.createElement('div'); card.className='card';
  items.forEach(e=>{
    const cat=esc(logCatLabel(e.category)), act=esc(logActLabel(e.action)), tgt=esc(logTarget(e));
    const row=document.createElement('div'); row.className='logrow res-'+(e.result||'info');
    const rs=LOG_RES[e.result]||LOG_RES.info;
    row.innerHTML=`${statusBadge(rs[0],t(rs[1]),rs[2])}<span class="logcat">${cat}</span>
      <div class="main"><div class="name">${tgt} <span class="logact">· ${act}</span></div>
        ${e.detail?`<div class="hint">${esc(I18N.logText(e.detail))}</div>`:''}</div>
      <span class="logtime">${esc(logTime(e.timeUtc))}</span>`;
    card.appendChild(row);
  });
  host.innerHTML=''; host.appendChild(card);
}
document.getElementById('logClear').onclick=()=>{
  confirmModal(t('log.clearT'),t('log.clearB'),t('log.clearOk'),async()=>{
    try{ await call('clearActionLog'); toast(t('log.cleared'),'success'); loadLog(); }
    catch(e){ toast(e.message||t('log.clearFail'),'error'); }
  },{danger:true});
};
// opts.danger: необратимое действие - кнопка подтверждения .primary.danger, роль alertdialog; фокус на «Отмена».
function confirmModal(title, body, okLabel, onOk, opts){
  const danger=!!(opts&&opts.danger);
  const back=document.createElement('div'); back.className='modal-back'; const id='dlg'+(++_dlgSeq);
  back.innerHTML=`<div class="modal" role="${danger?'alertdialog':'dialog'}" aria-modal="true" aria-labelledby="${id}T" aria-describedby="${id}B">
    <h3 id="${id}T">${title}</h3><p id="${id}B">${body}</p>
    <div class="acts"><button class="bbtn" data-act="cancel">${t('common.cancel')}</button>
      <button class="bbtn primary${danger?' danger':''}" data-act="ok">${okLabel||t('common.ok')}</button></div></div>`;
  document.body.appendChild(back);
  requestAnimationFrame(()=>back.classList.add('show'));
  let closed=false;
  const close=(confirmed=false)=>{if(closed)return;closed=true;back.classList.remove('show');setTimeout(()=>back.remove(),160);if(!confirmed)opts?.onCancel?.();};
  back.querySelector('[data-act="cancel"]').onclick=()=>close();
  back.addEventListener('click',e=>{ if(e.target===back) close(); });
  back.querySelector('[data-act="ok"]').onclick=()=>{if(closed)return;close(true);onOk&&onOk();};
}

function initSwitch(sw){
  if(sw.dataset.swInit) return; sw.dataset.swInit='1';
  sw.setAttribute('role','switch');
  // Доступное имя: заголовок строки (или title) - иначе скринридер читает «переключатель» без смысла.
  if(!sw.hasAttribute('aria-label')&&!sw.hasAttribute('aria-labelledby')){
    const nm=sw.closest('.row,.rp-item')?.querySelector('.name');
    const t=(sw.getAttribute('title')||'').trim() || (nm?nm.textContent.trim():'');
    if(t) sw.setAttribute('aria-label',t);
  }
  const dis=sw.classList.contains('disabled');
  if(dis){ sw.setAttribute('aria-disabled','true'); }
  else{ if(!sw.hasAttribute('tabindex')) sw.tabIndex=0; }
  const sync=()=>sw.setAttribute('aria-checked', sw.classList.contains('on')?'true':'false'); sync();
  new MutationObserver(sync).observe(sw,{attributes:true,attributeFilter:['class']});
  if(!dis) sw.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); sw.click(); } });
}
function upgradeSwitches(root){ (root||document).querySelectorAll('.sw').forEach(initSwitch); }

// Доступность модальных окон: начальный фокус, ловушка Tab, закрытие по Escape, возврат фокуса.
function enhanceModal(back){
  if(back.dataset.a11y) return; back.dataset.a11y='1';
  const app=document.querySelector('.app');
  if(app){
    if(!app.dataset.modalCount) app.dataset.modalPriorInert=String(app.inert);
    app.dataset.modalCount=String(Number(app.dataset.modalCount||0)+1); app.inert=true;
    // Пока открыта модалка, гасим живые обновления главной: иначе спарклайны
    // перерисовываются под backdrop-blur окна и пересчёт блюра лагает меню/фон.
    if(app.dataset.modalCount==='1'){ try{ homePoller.stop(); }catch{} }
  }
  const prev=document.activeElement;
  const modal=back.querySelector('.modal')||back;
  if(!modal.hasAttribute('tabindex')) modal.setAttribute('tabindex','-1');
  const focusables=()=>[...back.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter(el=>!el.disabled && el.offsetParent!==null);
  // задержка, чтобы окно успело стать видимым (fade-in) - иначе элементы ещё не фокусируемы
  // Фокус при открытии (12.5.3): «Отмена»/«Позже» у разрушительных (alertdialog), иначе основная кнопка.
  setTimeout(()=>{
    const safe=back.querySelector('.modal[role="alertdialog"] [data-act="cancel"],.modal[role="alertdialog"] [data-act="later"]');
    const primary=back.querySelector('.bbtn.primary:not([hidden])');
    (safe||(primary&&!primary.disabled?primary:null)||focusables()[0]||modal).focus?.();
  }, 80);
  back.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      // закрываем только диалоги с «безопасной» кнопкой (не подтверждаем деструктив);
      // индикаторы без кнопок (busy/прогресс) Escape не закрывает.
      const dismiss=back.querySelector('[data-act="cancel"],[data-act="later"],[data-act="close"],[data-act="done"]');
      if(dismiss && !dismiss.closest?.('[hidden]')){ e.preventDefault(); dismiss.click(); }
    } else if(e.key==='Tab'){
      const fs=focusables(); if(!fs.length){e.preventDefault();modal.focus();return;}
      const first=fs[0], last=fs[fs.length-1];
      if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
    }
  });
  const mo=new MutationObserver(()=>{ if(!document.body.contains(back)){ mo.disconnect();
    if(app){ const count=Math.max(0,Number(app.dataset.modalCount||1)-1);
      if(count) app.dataset.modalCount=String(count);
      else {app.inert=app.dataset.modalPriorInert==='true'; delete app.dataset.modalCount; delete app.dataset.modalPriorInert;
        // Последняя модалка закрыта — возвращаем живые обновления, если главная активна и вкладка видима.
        try{ if(!document.hidden && document.querySelector('#home.page.active')) homePoller.start(); }catch{} }
    }
    try{ if(prev?.isConnected && !prev.closest?.('[inert]')) prev.focus?.(); }catch{} } });
  mo.observe(document.body,{childList:true});
}
new MutationObserver(ms=>{ for(const m of ms) for(const n of m.addedNodes){
  if(n.nodeType===1 && n.classList?.contains('modal-back')) enhanceModal(n); } })
  .observe(document.body,{childList:true});
new MutationObserver(ms=>{ for(const m of ms) for(const n of m.addedNodes){ if(n.nodeType!==1) continue;
  if(n.classList&&n.classList.contains('sw')) initSwitch(n);
  if(n.querySelectorAll) n.querySelectorAll('.sw').forEach(initSwitch); } })
  .observe(document.body,{childList:true,subtree:true});

// Свой выпадающий список (12.5.1) вместо нативных select; без компонента остаются обычные select.
if(window.Dropdown&&window.Dropdown.enhance){
  [['bindProfile',{width:'240px'}]].forEach(([id,o])=>{
    const el=document.getElementById(id); if(el) window.Dropdown.enhance(el,o);
  });
}

function hideSplash(){
  const s=document.getElementById('splash');
  if(!s||s.classList.contains('hide')) return;
  s.classList.add('hide');
  setTimeout(()=>{
    cancelAnimationFrame(splashRAF);
    splashAnimations.forEach(a=>a.cancel());
    splashAnimations=[];
    s.remove();
  },300);
}
loadGraphics(); loadWinTweaks(); loadBinds(); refreshProfiles(); loadStats(); loadSettings(); loadProfile();
syncInitialLanguage();
initBackupPager();
upgradeSwitches();
const splashBarEl=document.getElementById('splashBar');
const splashPctEl=document.getElementById('splashPct');
let splashCur=0, splashRAF=0, splashFrom=0, splashTo=0;
let splashAnimations=[];
function splashProgress(){
  const progress=splashAnimations[0]?.effect.getComputedTiming().progress;
  return progress==null?splashCur:splashFrom+(splashTo-splashFrom)*progress;
}
function splashRender(){
  const percent=Math.round(splashCur);
  if(splashPctEl && splashPctEl.textContent!==percent+'%'){
    splashPctEl.textContent=percent+'%';
    splashBarEl?.parentElement.setAttribute('aria-valuenow',String(percent));
  }
}
function tweenSplash(to,dur){
  splashCur=splashProgress();
  cancelAnimationFrame(splashRAF);
  splashAnimations.forEach(a=>a.cancel());
  splashAnimations=[];
  splashFrom=splashCur; splashTo=to;
  const scale=p=>'scaleX('+(p/100).toFixed(5)+')';
  if(splashBarEl) splashBarEl.style.transform=scale(to);

  // Native animations keep the bar moving while JS loads the interface.
  const timing={duration:dur,easing:'linear',fill:'forwards'};
  if(splashBarEl) splashAnimations.push(splashBarEl.animate(
    [{transform:scale(splashFrom)},{transform:scale(to)}],timing));
  (function step(){
    splashCur=splashProgress(); splashRender();
    if(splashCur<to) splashRAF=requestAnimationFrame(step);
  })();
}
// Непрерывное движение до готовности; 100% - перед открытием приложения.
tweenSplash(82,1750);
const splashSlow=setTimeout(()=>tweenSplash(95,5250),1750);
let splashFinished=false;
function finishSplash(){
  if(splashFinished) return;
  splashFinished=true;
  clearTimeout(splashSlow); clearTimeout(splashMax);
  tweenSplash(100,300); setTimeout(hideSplash,360);
}
const splashMin=new Promise(r=>setTimeout(r,1750));
const splashMax=setTimeout(finishSplash,7000);
homePoller.start();
Promise.all([loadHome(), splashMin]).catch(()=>{}).finally(()=>{ clearTimeout(splashMax); finishSplash(); });

(function bgfx(){
  const cv=document.getElementById('bgfx'); if(!cv) return;
  // Фон сейчас статичная картинка (#bgfx{display:none}) - не крутим пустой rAF-цикл вхолостую.
  if(getComputedStyle(cv).display==='none') return;
  const ctx=cv.getContext('2d'); if(!ctx) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU=Math.PI*2, SLOPE=-0.34;
  let W=0,H=0,DPR=1,raf=0,paused=false,folds=[];

  function build(){
    const n=6; folds=[];
    for(let i=0;i<n;i++){
      const t=(i+0.5)/n;
      folds.push({
        base: t*1.22-0.11 + (Math.random()-0.5)*0.05,
        a1: 64+Math.random()*86, a2: 30+Math.random()*52,
        f1: 0.55+Math.random()*0.5, f2: 1.2+Math.random()*1.1,
        p1: Math.random()*TAU, p2: Math.random()*TAU,
        gf: 0.9+Math.random()*1.5, gph: Math.random()*TAU,
        bright: 0.55+Math.random()*0.45,
        drift: (Math.random()*0.5+0.5)*(Math.random()<0.5?-1:1)
      });
    }
  }
  const BUNDLE=9, GAP=3.1;

  // Тонкие монохромные линии-«пучки» (как на референсе).
  function drawFold(f,t,pal){
    const step=Math.max(5,W/280);
    for(let k=0;k<BUNDLE;k++){
      const off=(k-(BUNDLE-1)/2)*GAP;
      ctx.beginPath();
      for(let x=-60;x<=W+60;x+=step){
        const y=H*f.base + SLOPE*(x-W*0.5) + off
          + f.a1*Math.sin(x*f.f1*TAU/W + f.p1 + t*0.6)
          + f.a2*Math.sin(x*f.f2*TAU/W + f.p2 - t*0.4);
        if(x<=-60) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      const g=ctx.createLinearGradient(0,0,W,0);
      for(let s=0;s<=1.0001;s+=0.08){
        const glint=Math.max(0,Math.sin(s*TAU*f.gf + f.gph + t*f.drift));
        const a=(pal.aBase + pal.aGlint*glint*glint)*f.bright;
        g.addColorStop(Math.min(1,s),'rgba('+pal.col+','+a.toFixed(3)+')');
      }
      ctx.strokeStyle=g; ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.globalAlpha=1; ctx.lineWidth=1; ctx.stroke();
    }
  }

  function resize(){
    DPR=Math.min(2,window.devicePixelRatio||1);
    W=cv.clientWidth||innerWidth; H=cv.clientHeight||innerHeight;
    cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR);
    ctx.setTransform(DPR,0,0,DPR,0,0);
    if(!folds.length) build();
  }
  function palette(){
    return { base:['#0a0a0c','#010102','#060608'], blend:'lighter', col:'226,231,242', aBase:0.05, aGlint:0.5 };
  }
  function frame(now){
    if(!W||!H){ raf=reduce?0:requestAnimationFrame(frame); return; }
    const t=reduce?0:now*0.00013, pal=palette();
    ctx.globalCompositeOperation='source-over';
    const bg=ctx.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,pal.base[0]); bg.addColorStop(0.5,pal.base[1]); bg.addColorStop(1,pal.base[2]);
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation=pal.blend;
    for(const f of folds) drawFold(f,t,pal);
    ctx.globalCompositeOperation='source-over';
    if(!reduce && !paused) raf=requestAnimationFrame(frame);
  }
  resize();
  addEventListener('resize',()=>{ cancelAnimationFrame(raf); resize(); if(reduce)frame(0); else raf=requestAnimationFrame(frame); });
  document.addEventListener('visibilitychange',()=>{
    paused=document.hidden;
    if(!paused && !reduce){ cancelAnimationFrame(raf); raf=requestAnimationFrame(frame); }
  });
  new MutationObserver(()=>{ if(reduce && !paused) frame(0); })
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(reduce) frame(0); else raf=requestAnimationFrame(frame);
})();
