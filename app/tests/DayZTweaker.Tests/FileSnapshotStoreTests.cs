using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class FileSnapshotStoreTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dz_snapshot_" + Guid.NewGuid().ToString("N"));
    private const OptimizationId Id = OptimizationId.EnableGameMode;

    [Fact]
    public async Task Concurrent_saves_from_reopened_stores_do_not_replace_the_original()
    {
        await new FileSnapshotStore(_root).SaveIfAbsentAsync(Id, "value", 42);
        await Task.WhenAll(Enumerable.Range(0, 20).Select(value =>
            new FileSnapshotStore(_root).SaveIfAbsentAsync(Id, "value", value)));

        Assert.Equal(42, await new FileSnapshotStore(_root).LoadAsync<int>(Id, "value"));
    }

    [Fact]
    public async Task Concurrent_first_saves_publish_one_complete_snapshot_and_clean_temporary_files()
    {
        var values = Enumerable.Range(0, 20).Select(i => new string((char)('a' + i), 10000)).ToArray();
        await Task.WhenAll(values.Select(value =>
            new FileSnapshotStore(_root).SaveIfAbsentAsync(Id, "value", value)));

        Assert.Contains(await new FileSnapshotStore(_root).LoadAsync<string>(Id, "value"), values);
        Assert.Single(Directory.GetFiles(_root, "*", SearchOption.AllDirectories));
    }

    [Fact]
    public async Task Deleted_snapshot_allows_a_new_original_and_regular_saves_remain_replaceable()
    {
        var store = new FileSnapshotStore(_root);
        await store.SaveIfAbsentAsync(Id, "value", 42);
        await store.DeleteAsync(Id, "value");
        await store.SaveIfAbsentAsync(Id, "value", 99);
        Assert.Equal(99, await store.LoadAsync<int>(Id, "value"));

        await store.SaveAsync(Id, "value", 123);
        Assert.Equal(123, await store.LoadAsync<int>(Id, "value"));
    }

    [Fact]
    public async Task Failed_serialization_does_not_publish_a_snapshot_or_leave_temporary_files()
    {
        var store = new FileSnapshotStore(_root);
        await Assert.ThrowsAsync<NotSupportedException>(() =>
            store.SaveIfAbsentAsync(Id, "value", typeof(FileSnapshotStore)));

        Assert.False(await store.ExistsAsync(Id, "value"));
        Assert.Empty(Directory.GetFiles(_root, "*", SearchOption.AllDirectories));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
    }
}
