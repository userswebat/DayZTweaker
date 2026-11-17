using System.Text.Json;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class DisableHibernationOptimizationTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Repeat_apply_keeps_original_and_restore_returns_actual_state(bool original)
    {
        var store = new MemorySnapshots();
        bool enabled = original;
        var writes = new List<bool>();
        var opt = new DisableHibernationOptimization(store, () => enabled, value =>
        {
            Assert.Single(store.Values); // Persist the original BEFORE any system action.
            writes.Add(value);
            enabled = value;
        });

        Assert.Equal(OptimizationId.DisableHibernation, opt.Id);
        Assert.Equal(original ? OptimizationState.NotApplied : OptimizationState.Applied, await opt.GetStateAsync());
        Assert.False(await opt.CanRestoreAsync());
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.Equal(1, store.Saves);
        Assert.Equal(original, Assert.Single(store.Values).Value.GetBoolean());
        Assert.True(await opt.CanRestoreAsync());
        Assert.False(enabled);

        // Restore using a new instance, as after an application restart.
        var restored = await new DisableHibernationOptimization(store, () => enabled, value =>
        {
            writes.Add(value);
            enabled = value;
        }).RestoreAsync();
        Assert.True(restored.Success);
        Assert.Equal(original, enabled);
        Assert.Equal(await opt.GetStateAsync(), restored.State);
        Assert.Equal(original ? OptimizationState.NotApplied : OptimizationState.Applied, restored.State);
        Assert.Equal(new[] { false, false, original }, writes);
        Assert.Contains(original ? "включена" : "отключена", restored.Message!);
        Assert.Empty(store.Values);
        Assert.False(await opt.CanRestoreAsync());
    }

    [Fact]
    public async Task No_snapshot_means_no_restore_and_no_system_action()
    {
        var opt = new DisableHibernationOptimization(new MemorySnapshots(),
            () => throw new InvalidOperationException("Unexpected read"),
            _ => throw new InvalidOperationException("Unexpected write"));
        Assert.False(await opt.CanRestoreAsync());
        var result = await opt.RestoreAsync();
        Assert.False(result.Success);
        Assert.Equal(OptimizationState.Unknown, result.State);
        Assert.Contains("Нет снимка", result.Message!);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Failed_restore_retains_original_for_retry(bool throws)
    {
        var store = new MemorySnapshots();
        bool enabled = true;
        var opt = new DisableHibernationOptimization(store, () => enabled, value => enabled = value);
        await opt.ApplyAsync();
        var broken = new DisableHibernationOptimization(store, () => enabled, _ =>
        {
            if (throws) throw new InvalidOperationException("powercfg failed");
        });

        var result = await broken.RestoreAsync();
        Assert.False(result.Success);
        Assert.Equal(OptimizationState.Applied, result.State);
        Assert.True(await broken.CanRestoreAsync());
        Assert.True(Assert.Single(store.Values).Value.GetBoolean());
        Assert.True((await opt.RestoreAsync()).Success);
        Assert.True(enabled);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Failed_apply_is_not_reported_as_success_and_keeps_snapshot(bool throws)
    {
        var store = new MemorySnapshots();
        var opt = new DisableHibernationOptimization(store, () => true, _ =>
        {
            if (throws) throw new InvalidOperationException("powercfg failed");
        });
        var result = await opt.ApplyAsync();
        Assert.False(result.Success);
        Assert.Equal(OptimizationState.NotApplied, result.State);
        Assert.True(await opt.CanRestoreAsync());
        Assert.True(Assert.Single(store.Values).Value.GetBoolean());
    }

    [Fact]
    public async Task Failed_snapshot_prevents_system_write()
    {
        var store = new MemorySnapshots { FailSave = true };
        int writes = 0;
        var opt = new DisableHibernationOptimization(store, () => true, _ => writes++);
        await Assert.ThrowsAsync<IOException>(() => opt.ApplyAsync());
        Assert.Equal(0, writes);
        Assert.Empty(store.Values);
    }

    [Fact]
    public async Task Cancelled_apply_does_not_read_write_or_save()
    {
        var store = new MemorySnapshots();
        var opt = new DisableHibernationOptimization(store,
            () => throw new InvalidOperationException("Unexpected read"),
            _ => throw new InvalidOperationException("Unexpected write"));
        using var cts = new CancellationTokenSource();
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => opt.ApplyAsync(cts.Token));
        Assert.Empty(store.Values);
    }

    private sealed class MemorySnapshots : ISnapshotStore
    {
        public Dictionary<(OptimizationId Id, string Key), JsonElement> Values { get; } = new();
        public int Saves { get; private set; }
        public bool FailSave { get; init; }

        public Task SaveAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default) =>
            throw new InvalidOperationException("Original snapshots must never be overwritten.");

        public Task SaveIfAbsentAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default)
        {
            ct.ThrowIfCancellationRequested();
            if (FailSave) throw new IOException("Snapshot write failed");
            if (Values.TryAdd((id, key), JsonSerializer.SerializeToElement(value))) Saves++;
            return Task.CompletedTask;
        }

        public Task<T?> LoadAsync<T>(OptimizationId id, string key, CancellationToken ct = default) =>
            Task.FromResult(Values.TryGetValue((id, key), out var value) ? value.Deserialize<T>() : default);

        public Task<bool> ExistsAsync(OptimizationId id, string key, CancellationToken ct = default) =>
            Task.FromResult(Values.ContainsKey((id, key)));

        public Task DeleteAsync(OptimizationId id, string key, CancellationToken ct = default)
        {
            Values.Remove((id, key));
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<string>> KeysAsync(OptimizationId id, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<string>>(Values.Keys.Where(k => k.Id == id).Select(k => k.Key).ToArray());
    }
}
