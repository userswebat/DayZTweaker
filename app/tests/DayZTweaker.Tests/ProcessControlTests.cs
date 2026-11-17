using System.Diagnostics;
using System.Text.Json;
using DayZTweaker.Optimization;
using DayZTweaker.Services;
using Xunit;

namespace DayZTweaker.Tests;

public class ProcessControlTests
{
    [Theory]
    [InlineData("Idle", ProcessPriorityClass.Idle)]
    [InlineData("BelowNormal", ProcessPriorityClass.BelowNormal)]
    [InlineData("Normal", ProcessPriorityClass.Normal)]
    [InlineData("AboveNormal", ProcessPriorityClass.AboveNormal)]
    [InlineData("High", ProcessPriorityClass.High)]
    public void Allowed_priorities_are_applied_to_fake_process(string name, ProcessPriorityClass expected)
    {
        var native = new FakeNative();
        var result = Create(native).SetPriority(55, name);
        Assert.True(result.Ok, result.Message);
        Assert.Equal(expected, native.Process.Priority);
        Assert.Equal(1, native.Process.PriorityWrites);
        Assert.True(native.Process.Disposed);
    }

    [Theory]
    [InlineData("RealTime")]
    [InlineData("garbage")]
    [InlineData("128")]
    [InlineData("256")]
    [InlineData("Normal, High")]
    [InlineData("")]
    [InlineData(null)]
    public void Invalid_priority_is_rejected_before_finding_a_process(string? priority)
    {
        var native = new FakeNative();
        var result = Create(native).SetPriority(55, priority!);
        Assert.False(result.Ok);
        Assert.Contains("приоритет", result.Message);
        Assert.Equal(0, native.Finds);
        Assert.Equal(0, native.Process.PriorityWrites);
    }

    [Theory]
    [InlineData("System")]
    [InlineData("Idle")]
    [InlineData("CSRSS")]
    [InlineData("wininit")]
    [InlineData("winlogon")]
    [InlineData("services")]
    [InlineData("lsass")]
    [InlineData("smss")]
    [InlineData("fontdrvhost")]
    [InlineData("dwm")]
    [InlineData("CSRSS.exe")]
    public void Critical_names_are_protected(string name) =>
        Assert.True(ProcessControlService.IsProtected(name, 55, false, 12));

    [Theory]
    [InlineData(0)]
    [InlineData(4)]
    [InlineData(12)]
    public void Special_and_own_ids_are_protected(int pid) =>
        Assert.True(ProcessControlService.IsProtected("browser", pid, false, 12));

    [Fact]
    public void System_location_is_protected_but_unknown_location_is_not_assumed_system()
    {
        Assert.True(ProcessControlService.IsProtected("browser", 55, true, 12));
        Assert.False(ProcessControlService.IsProtected("browser", 55, false, 12));
        Assert.False(ProcessControlService.IsProtected("browser", 55, null, 12));
    }

    [Fact]
    public void Windows_directory_detection_respects_directory_boundary()
    {
        var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
        Assert.True(ProcessControlService.SystemLocation(Path.Combine(windows, "System32", "example.exe")));
        Assert.False(ProcessControlService.SystemLocation(windows + "-other\\example.exe"));
        Assert.Null(ProcessControlService.SystemLocation(null));
    }

    [Theory]
    [InlineData("csrss", 55, false)]
    [InlineData("browser", 12, false)]
    [InlineData("browser", 0, false)]
    [InlineData("browser", 4, false)]
    [InlineData("browser", 55, true)]
    public void Server_rechecks_protection_for_all_actions(string name, int pid, bool system)
    {
        var native = new FakeNative();
        native.Process.Name = name;
        native.Process.Id = pid;
        if (system) native.Process.Path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "example.exe");
        var service = Create(native);
        foreach (var result in new[] { service.SetPriority(pid, "High"), service.End(pid), service.OpenLocation(pid) })
        {
            Assert.False(result.Ok);
            Assert.Contains("защищён", result.Message);
        }
        Assert.Equal(0, native.Process.PriorityWrites);
        Assert.Equal(0, native.Process.Ends);
        Assert.Null(native.OpenedPath);
    }

    [Fact]
    public void Nonexistent_pid_reports_not_found_for_all_actions()
    {
        var service = new ProcessControlService();
        foreach (var result in new[] { service.SetPriority(int.MaxValue, "Normal"), service.End(int.MaxValue), service.OpenLocation(int.MaxValue) })
        {
            Assert.False(result.Ok);
            Assert.Contains("не найден", result.Message);
        }
    }

    [Fact]
    public void End_and_open_location_only_call_fake_effects()
    {
        var native = new FakeNative();
        var service = Create(native);
        Assert.True(service.End(55).Ok);
        Assert.Equal(1, native.Process.Ends);
        Assert.True(service.OpenLocation(55).Ok);
        Assert.Equal(native.Process.Path, native.OpenedPath);
    }

    [Fact]
    public void Unreadable_path_or_denied_mutation_returns_failure()
    {
        var native = new FakeNative();
        native.Process.PathDenied = true;
        var service = Create(native);
        Assert.False(service.SetPriority(55, "High").Ok);
        Assert.False(service.End(55).Ok);
        Assert.False(service.OpenLocation(55).Ok);
        Assert.Equal(0, native.Process.PriorityWrites);
        Assert.Equal(0, native.Process.Ends);
        native.Process.PathDenied = false;
        native.Process.MutationDenied = true;
        Assert.False(service.SetPriority(55, "High").Ok);
        Assert.False(service.End(55).Ok);
        native.Process.Path = null;
        Assert.False(service.OpenLocation(55).Ok);
    }

    [Fact]
    public void Game_focus_reuses_cleanup_and_preserves_its_report()
    {
        var native = new FakeNative();
        var memory = new FakeMemory();
        var result = Create(native, memory, [Reading(55, "DayZ_x64", true)]).GameFocus();
        Assert.True(result.GameFound);
        Assert.Equal("DayZ_x64", result.GameName);
        Assert.True(result.PrioritySet);
        Assert.Equal("AboveNormal", result.Priority);
        Assert.Equal(ProcessPriorityClass.AboveNormal, native.Process.Priority);
        Assert.Equal(80UL, result.FreedBytes);
        Assert.Equal(1, result.TrimmedProcesses);
        Assert.Contains(result.Skipped, p => p.Id == 4);
        Assert.Contains(result.Errors, e => e.Contains("standby denied"));
        Assert.Equal(1, memory.Enumerations);
        Assert.Equal(1, memory.Trims);
        Assert.Equal(0, native.Process.Ends);
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(result,
            new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
        Assert.Equal(new[] { "errors", "freedBytes", "gameFound", "gameName", "priority", "prioritySet", "skipped", "trimmedProcesses" },
            json.RootElement.EnumerateObject().Select(p => p.Name).OrderBy(n => n).ToArray());
    }

    [Fact]
    public void Game_focus_without_game_does_not_select_the_application_itself()
    {
        var native = new FakeNative();
        var memory = new FakeMemory();
        var result = Create(native, memory, [Reading(12, "DayZTweaker", true)]).GameFocus();
        Assert.False(result.GameFound);
        Assert.Null(result.GameName);
        Assert.False(result.PrioritySet);
        Assert.Null(result.Priority);
        Assert.Equal(0, native.Finds);
        Assert.Contains(result.Errors, e => e.Contains("не найден"));
        Assert.Equal(1, memory.Enumerations);
    }

    [Fact]
    public void Game_focus_retains_priority_failure_and_cleanup_failure()
    {
        var native = new FakeNative();
        native.Process.MutationDenied = true;
        var result = Create(native, new FakeMemory { Denied = true }, [Reading(55, "DayZ_x64", true)]).GameFocus();
        Assert.True(result.GameFound);
        Assert.False(result.PrioritySet);
        Assert.Equal("Normal", result.Priority);
        Assert.Equal(0UL, result.FreedBytes);
        Assert.Equal(0, result.TrimmedProcesses);
        Assert.Contains(result.Errors, e => e.Contains("priority denied"));
        Assert.Contains(result.Errors, e => e.Contains("administrator required"));
        Assert.Equal(0, native.Process.Ends);
    }

    private static ProcessReading Reading(int id, string name, bool game) =>
        new(id, name, 100, 100, null, false, "Normal", @"C:\Games\DayZ.exe", game, id != 12);

    private static ProcessControlService Create(FakeNative native, FakeMemory? memory = null, ProcessReading[]? readings = null) =>
        new(native, () => new ResourceReport(DateTimeOffset.UtcNow, null, null, readings ?? [], 0, readings?.Length ?? 0),
            new MemoryCleanupService(memory ?? new FakeMemory()));

    private sealed class FakeNative : IProcessControlNative
    {
        public int CurrentProcessId => 12;
        public readonly FakeProcess Process = new();
        public int Finds;
        public string? OpenedPath;
        public IControlledProcess? Find(int pid) { Finds++; return Process; }
        public void OpenLocation(string path) => OpenedPath = path;
    }

    private sealed class FakeProcess : IControlledProcess
    {
        public int Id { get; set; } = 55;
        public string Name { get; set; } = "browser";
        private string? _path = @"C:\Apps\browser.exe";
        public string? Path { get => PathDenied ? throw new UnauthorizedAccessException("path denied") : _path; set => _path = value; }
        public bool PathDenied, MutationDenied, Disposed;
        public int PriorityWrites, Ends;
        private ProcessPriorityClass _priority = ProcessPriorityClass.Normal;
        public ProcessPriorityClass Priority
        {
            get => _priority;
            set { if (MutationDenied) throw new UnauthorizedAccessException("priority denied"); PriorityWrites++; _priority = value; }
        }
        public void End() { if (MutationDenied) throw new UnauthorizedAccessException("end denied"); Ends++; }
        public void Dispose() => Disposed = true;
    }

    private sealed class FakeMemory : IMemoryCleanupNative
    {
        public int CurrentProcessId => 12;
        public bool Denied;
        public int Reads, Enumerations, Trims;
        public ulong AvailableBytes() => Reads++ == 0 ? 100UL : 180UL;
        public IDisposable EnablePrivileges() => Denied ? throw new UnauthorizedAccessException("administrator required") : new Scope();
        public void PurgeStandbyList() => throw new UnauthorizedAccessException("standby denied");
        public void PurgeFileCache() { }
        public IEnumerable<MemoryProcess> EnumerateProcesses() { Enumerations++; return [new(4, "System"), new(55, "browser")]; }
        public void Trim(MemoryProcess process) => Trims++;
        private sealed class Scope : IDisposable { public void Dispose() { } }
    }
}
