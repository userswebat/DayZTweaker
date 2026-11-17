using DayZTweaker.Optimization;
using Xunit;

namespace DayZTweaker.Tests;

public class MemoryCleanupTests
{
    [Theory]
    [InlineData(0, "Idle")]
    [InlineData(4, "System")]
    [InlineData(90, "CSRSS.exe")]
    [InlineData(90, "svchost")]
    [InlineData(90, "Registry")]
    [InlineData(90, "MemCompression")]
    [InlineData(90, "lsass")]
    [InlineData(90, "wininit")]
    [InlineData(90, "services")]
    [InlineData(90, "winlogon")]
    [InlineData(90, "smss")]
    [InlineData(12, "MyApp")]
    public void Protected_and_own_processes_are_skipped(int id, string name) =>
        Assert.False(MemoryCleanupService.CanTrim(new(id, name), 12));

    [Fact]
    public void User_application_is_eligible() => Assert.True(MemoryCleanupService.CanTrim(new(55, "browser"), 12));

    [Fact]
    public void Missing_rights_reports_failure_without_mutations()
    {
        var native = new FakeNative { Denied = true };
        var result = new MemoryCleanupService(native).FreeMemory(true);
        Assert.Contains(result.Errors, x => x.Contains("administrator"));
        Assert.NotNull(result.FatalError);
        Assert.Equal(0, native.Mutations);
        Assert.Equal(0, result.TrimmedProcesses);
        Assert.Equal(0UL, result.FreedBytes);
    }

    [Fact]
    public void Partial_failures_and_skips_are_retained_and_bytes_use_available_memory()
    {
        var native = new FakeNative();
        var result = new MemoryCleanupService(native).FreeMemory(true);
        Assert.Equal(100UL, result.AvailableBeforeBytes);
        Assert.Equal(180UL, result.AvailableAfterBytes);
        Assert.Equal(80UL, result.FreedBytes);
        Assert.Equal(1, result.TrimmedProcesses);
        Assert.Contains(result.Skipped, x => x.Id == 4);
        Assert.Contains(result.Skipped, x => x.Id == 56);
        Assert.Contains(result.Errors, x => x.Contains("denied"));
        Assert.Null(result.FatalError);
    }

    [Fact]
    public void Result_json_has_only_the_six_documented_data_fields()
    {
        var result = new MemoryCleanupService(new FakeNative { Denied = true }).FreeMemory(true);
        using var json = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(result,
            new System.Text.Json.JsonSerializerOptions { PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase }));
        Assert.Equal(new[] { "availableAfterBytes", "availableBeforeBytes", "errors", "freedBytes", "skipped", "trimmedProcesses" },
            json.RootElement.EnumerateObject().Select(x => x.Name).OrderBy(x => x).ToArray());
    }

    [Fact]
    public void No_trim_does_not_enumerate_and_negative_delta_is_zero()
    {
        var native = new FakeNative { After = 50 };
        var result = new MemoryCleanupService(native).FreeMemory(false);
        Assert.Equal(0UL, result.FreedBytes);
        Assert.Equal(0, native.Enumerations);
    }

    [Fact]
    public void Cancellation_and_timeout_report_incomplete_work()
    {
        var native = new FakeNative();
        using var cts = new CancellationTokenSource(); cts.Cancel();
        var result = new MemoryCleanupService(native).FreeMemory(true, cts.Token);
        Assert.NotEmpty(result.Errors); Assert.Equal(0, native.Mutations);
        result = new MemoryCleanupService(native, TimeSpan.Zero).FreeMemory(true);
        Assert.NotEmpty(result.Errors); Assert.Equal(0, native.Mutations);
    }

    [Fact]
    public void Cache_failure_is_preserved_and_privileges_are_restored()
    {
        var native = new FakeNative { CacheFails = true };
        var result = new MemoryCleanupService(native).FreeMemory(false);
        Assert.Contains(result.Errors, x => x.Contains("File cache"));
        Assert.True(native.Restored);
        Assert.Equal(80UL, result.FreedBytes); // Standby succeeded even though file-cache trimming failed.
    }

    [Fact]
    public void Cancellation_during_enumeration_skips_remaining_processes_and_restores_privileges()
    {
        using var cts = new CancellationTokenSource();
        var native = new FakeNative { OnEnumerate = cts.Cancel };
        var result = new MemoryCleanupService(native).FreeMemory(true, cts.Token);
        Assert.Contains(result.Errors, x => x.Contains("cancelled"));
        Assert.Equal(0, result.TrimmedProcesses); Assert.True(native.Restored);
    }

    private sealed class FakeNative : IMemoryCleanupNative
    {
        public bool Denied, CacheFails, Restored; public Action? OnEnumerate;
        public int Mutations, Enumerations, Reads; public ulong After = 180;
        public int CurrentProcessId => 12;
        public ulong AvailableBytes() => Reads++ == 0 ? 100UL : After;
        public IDisposable EnablePrivileges() => Denied ? throw new UnauthorizedAccessException("administrator required") : new Scope(() => Restored = true);
        public void PurgeStandbyList() => Mutations++;
        public void PurgeFileCache() { if (CacheFails) throw new InvalidOperationException("unavailable"); Mutations++; }
        public IEnumerable<MemoryProcess> EnumerateProcesses() { Enumerations++; OnEnumerate?.Invoke(); return [new(4, "System"), new(55, "browser"), new(56, "denied")]; }
        public void Trim(MemoryProcess process) { if (process.Id == 56) throw new UnauthorizedAccessException("denied"); Mutations++; }
        private sealed class Scope(Action restore) : IDisposable { public void Dispose() => restore(); }
    }
}
