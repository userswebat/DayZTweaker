using System.Diagnostics;

namespace DayZTweaker.Optimization;

public sealed record MemoryProcess(int Id, string Name);
public sealed record MemoryProcessSkip(int Id, string Name, string Reason);
public sealed record MemoryCleanupResult(ulong FreedBytes, ulong AvailableBeforeBytes, ulong AvailableAfterBytes,
    int TrimmedProcesses, IReadOnlyList<MemoryProcessSkip> Skipped, IReadOnlyList<string> Errors)
{
    // The bridge uses Err for failure to start (including missing rights). This is not part of the JSON data contract.
    [System.Text.Json.Serialization.JsonIgnore] public string? FatalError { get; init; }
}

// Native effects are isolated so tests never touch real memory or process working sets.
public interface IMemoryCleanupNative
{
    int CurrentProcessId { get; }
    ulong AvailableBytes();
    IDisposable EnablePrivileges();
    void PurgeStandbyList();
    void PurgeFileCache();
    IEnumerable<MemoryProcess> EnumerateProcesses();
    void Trim(MemoryProcess process);
}

public sealed class MemoryCleanupService
{
    private static readonly HashSet<string> ProtectedNames = new(StringComparer.OrdinalIgnoreCase)
    { "idle", "system", "csrss", "wininit", "services", "lsass", "lsaiso", "svchost", "winlogon", "smss",
      "Registry", "MemCompression", "secure system", "dwm", "fontdrvhost", "audiodg", "MsMpEng", "MsSense", "SecurityHealthService" };
    private readonly IMemoryCleanupNative _native;
    private readonly TimeSpan _timeout;
    private readonly object _gate = new();
    public MemoryCleanupService() : this(new WindowsMemoryCleanupNative()) { }
    public MemoryCleanupService(IMemoryCleanupNative native, TimeSpan? timeout = null)
    { _native = native; _timeout = timeout ?? TimeSpan.FromSeconds(20); }

    public static bool CanTrim(MemoryProcess process, int ownId) => process.Id > 4 && process.Id != ownId &&
        !string.IsNullOrWhiteSpace(process.Name) && !ProtectedNames.Contains(Path.GetFileNameWithoutExtension(process.Name));

    // Transient action: no snapshot. Available-memory delta is a sample, not a guaranteed lasting gain.
    public MemoryCleanupResult FreeMemory(bool trimProcesses, CancellationToken cancellationToken = default)
    {
        lock (_gate)
        {
            var errors = new List<string>(); var skipped = new List<MemoryProcessSkip>(); int trimmed = 0; bool changed = false, started = false;
            string? fatalError = null;
            ulong before = _native.AvailableBytes(), after = before;
            var elapsed = Stopwatch.StartNew();
            void CheckDeadline()
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (elapsed.Elapsed >= _timeout) throw new TimeoutException("Memory cleanup timed out; remaining processes were not trimmed.");
            }
            try
            {
                CheckDeadline();
                using var privileges = _native.EnablePrivileges();
                started = true;
                CheckDeadline();
                try { _native.PurgeFileCache(); changed = true; } catch (Exception ex) { errors.Add("File cache: " + ex.Message); }
                CheckDeadline();
                try { _native.PurgeStandbyList(); changed = true; } catch (Exception ex) { errors.Add("Standby list: " + ex.Message); }
                if (trimProcesses)
                {
                    CheckDeadline();
                    foreach (var process in _native.EnumerateProcesses())
                    {
                        CheckDeadline();
                        if (!CanTrim(process, _native.CurrentProcessId)) { skipped.Add(new(process.Id, process.Name, "protected-or-own-process")); continue; }
                        try { _native.Trim(process); trimmed++; changed = true; }
                        catch (Exception ex)
                        {
                            skipped.Add(new(process.Id, process.Name, ex.Message));
                            errors.Add($"Process {process.Id} ({process.Name}): {ex.Message}");
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                var message = ex is OperationCanceledException ? "Memory cleanup cancelled; remaining work was not performed." : ex.Message;
                errors.Add(message); if (!started) fatalError = message;
            }
            try { after = _native.AvailableBytes(); } catch (Exception ex) { errors.Add("Memory measurement: " + ex.Message); }
            return new(changed && after > before ? after - before : 0, before, after, trimmed, skipped, errors) { FatalError = fatalError };
        }
    }
}
