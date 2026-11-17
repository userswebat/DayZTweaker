using System.Text.Json;
using DayZTweaker.Core.Models;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Steam;

namespace DayZTweaker.Optimization.Optimizations;

public sealed class SteamLaunchOptionsOptimization : IOptimization
{
    private const string SnapshotKey = "launchOptions";
    public sealed record SteamOriginal(string ConfigPath, string AccountId, int AppId, string LaunchOptions);
    private readonly ISnapshotStore _snapshots;
    private readonly Func<string?> _path;
    private readonly Func<string, string> _read;
    private readonly Func<string, string, Task<SteamLaunchOptions.ApplyResult>> _write;
    private readonly Func<string> _recommended;
    public OptimizationId Id => OptimizationId.SteamLaunchOptions;
    public SteamLaunchOptionsOptimization(ISnapshotStore snapshots)
    {
        _snapshots = snapshots;
        var resolver = new SteamPathResolver();
        var steam = new SteamLaunchOptions(resolver, new SteamUserLocator(resolver));
        _path = steam.GetConfigPathForCurrentUser;
        _read = path => steam.ReadRawLaunchOptions(File.ReadAllText(path), SteamConstants.DayZAppId);
        _write = (path, text) => steam.ApplyRawAsync(path, text);
        _recommended = () => LaunchOptionsText.Build(DayZLaunchRecommender.Recommend());
    }
    internal SteamLaunchOptionsOptimization(ISnapshotStore snapshots, Func<string?> path,
        Func<string, string> read, Func<string, string, Task<SteamLaunchOptions.ApplyResult>> write, Func<string> recommended)
    { _snapshots = snapshots; _path = path; _read = read; _write = write; _recommended = recommended; }
    private static bool SamePath(string? a, string? b) => a is not null && b is not null &&
        string.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase);
    private async Task<SteamOriginal?> Original(CancellationToken ct)
    {
        var json = await _snapshots.LoadAsync<JsonElement>(Id, SnapshotKey, ct);
        return json.ValueKind == JsonValueKind.Object ? json.Deserialize<SteamOriginal>() : null;
    }
    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snapshots.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) => Task.FromResult(_path() is not null);
    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        var path = _path();
        return Task.FromResult(path is null ? OptimizationState.NotApplied :
            _read(path).Trim() == _recommended().Trim() ? OptimizationState.Applied : OptimizationState.NotApplied);
    }
    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var path = _path();
        if (path is null) return new(false, OptimizationState.Unsupported, "Не найден аккаунт Steam.");
        if (await _snapshots.ExistsAsync(Id, SnapshotKey, ct))
        {
            var old = await Original(ct);
            if (old is null || !SamePath(old.ConfigPath, path))
                return new(false, OptimizationState.Unknown, "Снимок принадлежит другому аккаунту либо имеет старый формат. Сначала восстановите исходный аккаунт.");
        }
        var account = Directory.GetParent(path)?.Parent?.Name ?? "";
        await _snapshots.SaveIfAbsentAsync(Id, SnapshotKey, new SteamOriginal(path, account, SteamConstants.DayZAppId, _read(path)), ct);
        var expected = _recommended();
        var result = await _write(path, expected);
        var written = result.Written && SamePath(result.ConfigPath, path) && _read(path) == expected;
        return new(written, written ? OptimizationState.Applied : OptimizationState.Unknown,
            written ? "Параметры Steam записаны для текущего аккаунта." : "Параметры не записаны; снимок сохранён.");
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snapshots.ExistsAsync(Id, SnapshotKey, ct)) return new(true, OptimizationState.NotApplied, "Нет изменений приложения.");
        var old = await Original(ct);
        if (old is null || old.AppId != SteamConstants.DayZAppId || !SamePath(old.ConfigPath, _path()))
            return new(false, OptimizationState.Unknown, "Войдите в исходный аккаунт Steam. Снимок другого аккаунта или старого формата сохранён.");
        var result = await _write(old.ConfigPath, old.LaunchOptions);
        if (!result.Written || !SamePath(result.ConfigPath, old.ConfigPath) || _read(old.ConfigPath) != old.LaunchOptions) return new(false, OptimizationState.Unknown, "Steam не восстановлен; снимок сохранён.");
        await _snapshots.DeleteAsync(Id, SnapshotKey, ct);
        return new(true, OptimizationState.NotApplied, "Исходная строка параметров Steam восстановлена.");
    }
}
