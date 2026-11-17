namespace DayZTweaker.Core.Optimization;

public interface ISnapshotStore
{
    Task SaveAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default);
    /// <summary>Stores the original state only when no snapshot exists; concurrent saves must not replace it.</summary>
    Task SaveIfAbsentAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default);
    Task<T?> LoadAsync<T>(OptimizationId id, string key, CancellationToken ct = default);
    Task<bool> ExistsAsync(OptimizationId id, string key, CancellationToken ct = default);
    Task DeleteAsync(OptimizationId id, string key, CancellationToken ct = default);
    Task<IReadOnlyList<string>> KeysAsync(OptimizationId id, CancellationToken ct = default);
}

public sealed record RegistryValueSnapshot(
    string Hive,
    string SubKey,
    string Name,
    object? Value,
    string ValueKind,
    bool Existed);
