using System.Text.Json;
using DayZTweaker.Core;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization;

public sealed class FileSnapshotStore : ISnapshotStore
{
    private readonly string _root;
    private static readonly JsonSerializerOptions Json = new() { WriteIndented = true };

    public FileSnapshotStore(string? rootOverride = null)
    {
        _root = rootOverride ?? AppPaths.Sub("OptimizationSnapshots");
    }

    private string PathFor(OptimizationId id, string key)
    {
        var dir = Path.Combine(_root, id.ToString());
        Directory.CreateDirectory(dir);
        var safe = string.Concat(key.Split(Path.GetInvalidFileNameChars()));
        return Path.Combine(dir, safe + ".json");
    }

    public async Task SaveAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default)
    {
        await using var fs = File.Create(PathFor(id, key));
        await JsonSerializer.SerializeAsync(fs, value, Json, ct);
    }

    public async Task SaveIfAbsentAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var path = PathFor(id, key);
        if (File.Exists(path)) return;

        // Publish a complete snapshot without replacing one saved by another call.
        // A failed/cancelled serialization must never leave a partial original.
        var temporaryPath = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            await using (var fs = new FileStream(temporaryPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await JsonSerializer.SerializeAsync(fs, value, Json, ct);

            ct.ThrowIfCancellationRequested();
            try { File.Move(temporaryPath, path); }
            catch (IOException) when (File.Exists(path)) { }
        }
        finally
        {
            File.Delete(temporaryPath);
        }
    }

    public async Task<T?> LoadAsync<T>(OptimizationId id, string key, CancellationToken ct = default)
    {
        var p = PathFor(id, key);
        if (!File.Exists(p)) return default;
        await using var fs = File.OpenRead(p);
        return await JsonSerializer.DeserializeAsync<T>(fs, Json, ct);
    }

    public Task<bool> ExistsAsync(OptimizationId id, string key, CancellationToken ct = default) =>
        Task.FromResult(File.Exists(PathFor(id, key)));

    public Task DeleteAsync(OptimizationId id, string key, CancellationToken ct = default)
    {
        var p = PathFor(id, key);
        if (File.Exists(p)) File.Delete(p);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<string>> KeysAsync(OptimizationId id, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var directory = Path.Combine(_root, id.ToString());
        return Task.FromResult<IReadOnlyList<string>>(Directory.Exists(directory)
            ? Directory.EnumerateFiles(directory, "*.json").Select(p => Path.GetFileNameWithoutExtension(p)).ToArray() : []);
    }
}
