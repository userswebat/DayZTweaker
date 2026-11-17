using System.Diagnostics;
using DayZTweaker.Optimization;

namespace DayZTweaker.Services;

public sealed record GameFocusResult(bool GameFound, string? GameName, bool PrioritySet, string? Priority,
    ulong FreedBytes, int TrimmedProcesses, IReadOnlyList<MemoryProcessSkip> Skipped, IReadOnlyList<string> Errors);

// Native effects are replaceable so tests never kill or reprioritize real processes.
internal interface IControlledProcess : IDisposable
{
    int Id { get; }
    string Name { get; }
    string? Path { get; }
    ProcessPriorityClass Priority { get; set; }
    void End();
}

internal interface IProcessControlNative
{
    int CurrentProcessId { get; }
    IControlledProcess? Find(int pid);
    void OpenLocation(string path);
}

public sealed class ProcessControlService
{
    private static readonly HashSet<string> ProtectedNames = new(StringComparer.OrdinalIgnoreCase)
    { "System", "Idle", "csrss", "wininit", "winlogon", "services", "lsass", "smss", "fontdrvhost", "dwm" };

    private readonly IProcessControlNative _native;
    private readonly Func<ResourceReport> _capture;
    private readonly MemoryCleanupService _memoryCleanup;

    public ProcessControlService() : this(new ResourceInspectionService(), new MemoryCleanupService()) { }

    public ProcessControlService(ResourceInspectionService resources, MemoryCleanupService memoryCleanup)
        : this(new WindowsProcessControlNative(), resources.Capture, memoryCleanup) { }

    internal ProcessControlService(IProcessControlNative native, Func<ResourceReport> capture, MemoryCleanupService memoryCleanup)
    { _native = native; _capture = capture; _memoryCleanup = memoryCleanup; }

    public static bool IsProtected(string name, int pid, bool? systemLocation, int currentPid) =>
        pid is 0 or 4 || pid == currentPid || systemLocation == true ||
        ProtectedNames.Contains(Path.GetFileNameWithoutExtension(name));

    internal static bool IsGame(string name) => name.StartsWith("DayZ", StringComparison.OrdinalIgnoreCase);

    internal static bool? SystemLocation(string? path)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;
        var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
        if (string.IsNullOrWhiteSpace(windows)) return null;
        return Path.GetFullPath(path).StartsWith(Path.TrimEndingDirectorySeparator(windows) + Path.DirectorySeparatorChar,
            StringComparison.OrdinalIgnoreCase);
    }

    public static bool TryParsePriority(string? name, out ProcessPriorityClass priority)
    {
        priority = name?.ToUpperInvariant() switch
        {
            "IDLE" => ProcessPriorityClass.Idle,
            "BELOWNORMAL" => ProcessPriorityClass.BelowNormal,
            "NORMAL" => ProcessPriorityClass.Normal,
            "ABOVENORMAL" => ProcessPriorityClass.AboveNormal,
            "HIGH" => ProcessPriorityClass.High,
            _ => (ProcessPriorityClass)0
        };
        return priority != 0;
    }

    public (bool Ok, string Message) SetPriority(int pid, string priorityName)
    {
        if (!TryParsePriority(priorityName, out var priority))
            return (false, "Недопустимый приоритет. Разрешены Idle, BelowNormal, Normal, AboveNormal и High.");
        return WithProcess(pid, (process, _) =>
        {
            process.Priority = priority;
            return (true, $"Приоритет процесса {pid} установлен: {priority}.");
        });
    }

    public (bool Ok, string Message) End(int pid) => WithProcess(pid, (process, _) =>
    {
        process.End();
        return (true, $"Запрошено завершение процесса {pid}.");
    });

    public (bool Ok, string Message) OpenLocation(int pid) => WithProcess(pid, (_, path) =>
    {
        if (string.IsNullOrWhiteSpace(path)) return (false, "Путь к исполняемому файлу процесса недоступен.");
        _native.OpenLocation(path);
        return (true, "Расположение файла открыто в проводнике.");
    });

    private (bool Ok, string Message) WithProcess(int pid, Func<IControlledProcess, string?, (bool Ok, string Message)> action)
    {
        try
        {
            using var process = _native.Find(pid);
            if (process is null) return (false, $"Процесс {pid} не найден.");
            var name = process.Name;
            const string protectedMessage = "Процесс защищён: системные, критические процессы и само приложение недоступны для управления.";
            if (IsProtected(name, process.Id, null, _native.CurrentProcessId)) return (false, protectedMessage);
            // Do not bypass server protection when access to the executable path is denied.
            var path = process.Path;
            if (IsProtected(name, process.Id, SystemLocation(path), _native.CurrentProcessId)) return (false, protectedMessage);
            return action(process, path);
        }
        catch (Exception ex) { return (false, $"Не удалось выполнить действие с процессом {pid}: {ex.Message}"); }
    }

    public GameFocusResult GameFocus()
    {
        var errors = new List<string>();
        ProcessReading? game = null;
        bool prioritySet = false;
        try
        {
            // The app name also starts with DayZ; never mistake this instance for the game.
            game = _capture().Processes.FirstOrDefault(p => p.IsGame && p.Id != _native.CurrentProcessId);
            if (game is null) errors.Add("Процесс DayZ не найден.");
            else
            {
                var result = SetPriority(game.Id, nameof(ProcessPriorityClass.AboveNormal));
                prioritySet = result.Ok;
                if (!result.Ok) errors.Add(result.Message);
            }
        }
        catch (Exception ex) { errors.Add("Не удалось найти процесс DayZ: " + ex.Message); }

        MemoryCleanupResult? cleanup = null;
        try
        {
            cleanup = _memoryCleanup.FreeMemory(trimProcesses: true);
            errors.AddRange(cleanup.Errors);
        }
        catch (Exception ex) { errors.Add("Не удалось освободить память: " + ex.Message); }
        return new(game is not null, game?.Name, prioritySet, prioritySet ? nameof(ProcessPriorityClass.AboveNormal) : game?.Priority,
            cleanup?.FreedBytes ?? 0, cleanup?.TrimmedProcesses ?? 0, cleanup?.Skipped ?? [], errors);
    }
}

internal sealed class WindowsProcessControlNative : IProcessControlNative
{
    public int CurrentProcessId => Environment.ProcessId;

    public IControlledProcess? Find(int pid)
    {
        try { return new ControlledProcess(Process.GetProcessById(pid)); }
        catch (ArgumentException) { return null; }
    }

    public void OpenLocation(string path)
    {
        // Same shell-launch pattern as the existing bridge; no shell command interpolation.
        using var explorer = Process.Start(new ProcessStartInfo("explorer.exe", $"/select,\"{path}\"") { UseShellExecute = true });
    }

    private sealed class ControlledProcess(Process process) : IControlledProcess
    {
        public int Id => process.Id;
        public string Name => process.ProcessName;
        public string? Path => process.MainModule?.FileName;
        public ProcessPriorityClass Priority { get => process.PriorityClass; set => process.PriorityClass = value; }
        public void End() => process.Kill();
        public void Dispose() => process.Dispose();
    }
}
