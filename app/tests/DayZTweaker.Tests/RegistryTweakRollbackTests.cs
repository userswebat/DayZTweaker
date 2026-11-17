using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Microsoft.Win32;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class RegistryTweakRollbackTests : IDisposable
{
    private readonly string _subKey = @"Software\DayZTweakerTests\" + Guid.NewGuid().ToString("N");
    private readonly string _snapshotRoot = Path.Combine(Path.GetTempPath(), "dz_rollback_" + Guid.NewGuid().ToString("N"));
    private const string ValueName = "Setting";
    private const OptimizationId Id = OptimizationId.EnableGameMode;

    private IOptimization Create(bool typed)
    {
        var store = new FileSnapshotStore(_snapshotRoot);
        return typed
            ? new TypedRegistryTweak(Id, store,
                new TypedRegistryValue(Registry.CurrentUser, _subKey, ValueName, "applied", RegistryValueKind.String))
            : new RegistryTweak(Id, store,
                new RegistryTweakValue(Registry.CurrentUser, _subKey, ValueName, 1));
    }

    private void SetOriginal(bool typed, bool existed)
    {
        using var key = Registry.CurrentUser.CreateSubKey(_subKey);
        if (existed)
            key.SetValue(ValueName, typed ? "original" : 42,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Restore_without_snapshot_or_disabled_value_does_not_claim_to_disable(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue(ValueName, typed ? "applied" : 1,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);

        var tweak = Create(typed);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.False(await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();

        Assert.False(result.Success);
        Assert.Equal(OptimizationState.Applied, result.State);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.Empty(await new FileSnapshotStore(_snapshotRoot).KeysAsync(Id));
    }

    private IOptimization CreateWithDisabledValue(bool typed, bool delete, ISnapshotStore? store = null)
    {
        store ??= new FileSnapshotStore(_snapshotRoot);
        return typed
            ? new TypedRegistryTweak(Id, store,
                new TypedRegistryValue(Registry.CurrentUser, _subKey, ValueName, "applied", RegistryValueKind.String,
                    DisabledValue: delete ? null : "disabled", HasDisabledValue: true))
            : new RegistryTweak(Id, store,
                new RegistryTweakValue(Registry.CurrentUser, _subKey, ValueName, 1,
                    DisabledValue: delete ? null : 0, HasDisabledValue: true));
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Applied_without_snapshot_can_be_disabled_and_exactly_restored_after_reopening(bool typed, bool delete)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue(ValueName, typed ? "applied" : 1,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);

        var tweak = CreateWithDisabledValue(typed, delete);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.True(await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();
        Assert.True(result.Success);
        Assert.Equal(OptimizationState.NotApplied, result.State);
        Assert.Equal(result.State, await tweak.GetStateAsync());
        using (var key = Registry.CurrentUser.OpenSubKey(_subKey))
            Assert.Equal(delete ? null : typed ? "disabled" : (object)0, key!.GetValue(ValueName));

        var store = new FileSnapshotStore(_snapshotRoot);
        var original = await store.LoadAsync<RegistryValueSnapshot>(Id, "v0");
        Assert.NotNull(original);
        Assert.True(original.Existed);
        var originalJson = System.Text.Json.JsonSerializer.Serialize(original);
        // Re-apply must retain the state captured BEFORE the fallback disable.
        await CreateWithDisabledValue(typed, delete).ApplyAsync();
        Assert.Equal(originalJson, System.Text.Json.JsonSerializer.Serialize(
            await store.LoadAsync<RegistryValueSnapshot>(Id, "v0")));
        var restored = await CreateWithDisabledValue(typed, delete).RestoreAsync();
        Assert.True(restored.Success);
        Assert.Equal(OptimizationState.Applied, restored.State);
        using (var key = Registry.CurrentUser.OpenSubKey(_subKey))
        {
            Assert.Equal(typed ? "applied" : (object)1, key!.GetValue(ValueName));
            Assert.Equal(typed ? RegistryValueKind.String : RegistryValueKind.DWord, key.GetValueKind(ValueName));
        }
        Assert.Empty(await store.KeysAsync(Id));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Saved_original_takes_precedence_over_disabled_value_and_returns_actual_state(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue(ValueName, typed ? "applied" : 1,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);
        var tweak = CreateWithDisabledValue(typed, delete: true);
        await tweak.RestoreAsync(); // Fallback: disable while retaining the enabled original.

        var result = await CreateWithDisabledValue(typed, delete: true).RestoreAsync();
        Assert.True(result.Success);
        Assert.Equal(OptimizationState.Applied, result.State);
        Assert.Equal(result.State, await tweak.GetStateAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Fallback_does_not_write_when_snapshot_cannot_be_saved(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue(ValueName, typed ? "applied" : 1,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);
        Directory.CreateDirectory(_snapshotRoot);
        var blockedRoot = Path.Combine(_snapshotRoot, "file-instead-of-directory");
        File.WriteAllText(blockedRoot, "blocked");
        var tweak = CreateWithDisabledValue(typed, delete: false, new FileSnapshotStore(blockedRoot));

        await Assert.ThrowsAnyAsync<IOException>(() => tweak.RestoreAsync());
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Incomplete_disabled_configuration_is_unavailable_and_does_not_write(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
        {
            key.SetValue("First", typed ? "applied" : 1);
            key.SetValue("Second", typed ? "applied" : 1);
        }
        var store = new FileSnapshotStore(_snapshotRoot);
        IOptimization tweak = typed
            ? new TypedRegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", "applied", RegistryValueKind.String, null, true),
                new(Registry.CurrentUser, _subKey, "Second", "applied", RegistryValueKind.String))
            : new RegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", 1, 0, true),
                new(Registry.CurrentUser, _subKey, "Second", 1));
        Assert.False(await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();
        Assert.False(result.Success);
        Assert.Equal(OptimizationState.Applied, result.State);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.Empty(await store.KeysAsync(Id));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Existing_snapshot_enables_restore_without_disabled_configuration(bool typed)
    {
        SetOriginal(typed, existed: true);
        var tweak = Create(typed);
        Assert.False(await tweak.CanRestoreAsync());
        await tweak.ApplyAsync();
        Assert.True(await Create(typed).CanRestoreAsync());
        var result = await Create(typed).RestoreAsync();
        Assert.True(result.Success);
        Assert.Equal(await tweak.GetStateAsync(), result.State);
        Assert.False(await tweak.CanRestoreAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Unreadable_null_snapshot_prevents_fallback_from_discarding_the_original(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue(ValueName, typed ? "applied" : 1,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);
        var store = new FileSnapshotStore(_snapshotRoot);
        await store.SaveAsync<RegistryValueSnapshot?>(Id, "v0", null);
        var tweak = CreateWithDisabledValue(typed, delete: false);

        Assert.False(await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();
        Assert.False(result.Success);
        Assert.Equal(OptimizationState.Applied, result.State);
        Assert.Equal(OptimizationState.Applied, await tweak.GetStateAsync());
        Assert.True(await store.ExistsAsync(Id, "v0"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Partial_snapshot_restores_only_saved_values_and_reports_remaining_applied_state(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
        {
            key.SetValue("First", typed ? "applied" : 1);
            key.SetValue("Second", typed ? "applied" : 1);
        }
        var store = new FileSnapshotStore(_snapshotRoot);
        await store.SaveIfAbsentAsync(Id, "v0", new RegistryValueSnapshot(
            Registry.CurrentUser.Name, _subKey, "First", typed ? "original" : 42,
            typed ? nameof(RegistryValueKind.String) : nameof(RegistryValueKind.DWord), true));
        IOptimization tweak = typed
            ? new TypedRegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", "applied", RegistryValueKind.String, null, true),
                new(Registry.CurrentUser, _subKey, "Second", "applied", RegistryValueKind.String, null, true))
            : new RegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", 1, null, true),
                new(Registry.CurrentUser, _subKey, "Second", 1, null, true));
        Assert.True(await tweak.CanRestoreAsync());
        var result = await tweak.RestoreAsync();
        Assert.True(result.Success);
        Assert.Equal(OptimizationState.PartiallyApplied, result.State);
        Assert.Equal(result.State, await tweak.GetStateAsync());
        using var restored = Registry.CurrentUser.OpenSubKey(_subKey);
        Assert.Equal(typed ? "original" : (object)42, restored!.GetValue("First"));
        Assert.Equal(typed ? "applied" : (object)1, restored.GetValue("Second"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Fallback_captures_all_values_before_any_write(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
            key.SetValue("First", typed ? "applied" : 1);
        var store = new FailingSnapshotStore(new FileSnapshotStore(_snapshotRoot));
        // Persistence of the second snapshot fails. The first setting must still be untouched.
        IOptimization tweak = typed
            ? new TypedRegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", "applied", RegistryValueKind.String, null, true),
                new(Registry.CurrentUser, _subKey, "Second", "applied", RegistryValueKind.String, null, true))
            : new RegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", 1, null, true),
                new(Registry.CurrentUser, _subKey, "Second", 1, null, true));
        await Assert.ThrowsAsync<IOException>(() => tweak.RestoreAsync());
        using var keyAfter = Registry.CurrentUser.OpenSubKey(_subKey);
        Assert.Equal(typed ? "applied" : (object)1, keyAfter!.GetValue("First"));
        Assert.True(await store.ExistsAsync(Id, "v0"));
    }

    private sealed class FailingSnapshotStore(ISnapshotStore inner) : ISnapshotStore
    {
        public Task SaveAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default) =>
            inner.SaveAsync(id, key, value, ct);
        public Task SaveIfAbsentAsync<T>(OptimizationId id, string key, T value, CancellationToken ct = default) =>
            key == "v1" ? throw new IOException("Simulated snapshot write failure") : inner.SaveIfAbsentAsync(id, key, value, ct);
        public Task<T?> LoadAsync<T>(OptimizationId id, string key, CancellationToken ct = default) =>
            inner.LoadAsync<T>(id, key, ct);
        public Task<bool> ExistsAsync(OptimizationId id, string key, CancellationToken ct = default) =>
            inner.ExistsAsync(id, key, ct);
        public Task DeleteAsync(OptimizationId id, string key, CancellationToken ct = default) =>
            inner.DeleteAsync(id, key, ct);
        public Task<IReadOnlyList<string>> KeysAsync(OptimizationId id, CancellationToken ct = default) =>
            inner.KeysAsync(id, ct);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Failed_snapshot_restore_keeps_all_originals_for_retry(bool typed)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
        {
            key.SetValue("First", typed ? "applied" : 1);
            key.SetValue("Second", typed ? "applied" : 1);
        }
        var store = new FileSnapshotStore(_snapshotRoot);
        await store.SaveIfAbsentAsync(Id, "v0", new RegistryValueSnapshot(Registry.CurrentUser.Name,
            _subKey, "First", typed ? "original" : 42,
            typed ? nameof(RegistryValueKind.String) : nameof(RegistryValueKind.DWord), true));
        await store.SaveIfAbsentAsync(Id, "v1", new RegistryValueSnapshot(Registry.CurrentUser.Name,
            _subKey, "Second", "not-an-integer", nameof(RegistryValueKind.DWord), true));
        IOptimization tweak = typed
            ? new TypedRegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", "applied", RegistryValueKind.String),
                new(Registry.CurrentUser, _subKey, "Second", "applied", RegistryValueKind.String))
            : new RegistryTweak(Id, store,
                new(Registry.CurrentUser, _subKey, "First", 1),
                new(Registry.CurrentUser, _subKey, "Second", 1));

        await Assert.ThrowsAsync<FormatException>(() => tweak.RestoreAsync());
        Assert.True(await store.ExistsAsync(Id, "v0"));
        Assert.True(await store.ExistsAsync(Id, "v1"));
        using var keyAfter = Registry.CurrentUser.OpenSubKey(_subKey);
        Assert.Equal(typed ? "original" : (object)42, keyAfter!.GetValue("First"));
        Assert.Equal(typed ? "applied" : (object)1, keyAfter.GetValue("Second"));
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Repeated_apply_after_reopening_preserves_the_original_state(bool typed, bool existed)
    {
        SetOriginal(typed, existed);
        Assert.True((await Create(typed).ApplyAsync()).Success);
        using (var key = Registry.CurrentUser.OpenSubKey(_subKey))
            Assert.Equal(typed ? "applied" : 1, key!.GetValue(ValueName));

        // Recreate both the optimization and file store to simulate an app restart.
        Assert.True((await Create(typed).ApplyAsync()).Success);
        Assert.True((await Create(typed).RestoreAsync()).Success);

        using var restored = Registry.CurrentUser.OpenSubKey(_subKey);
        if (existed)
        {
            Assert.Equal(typed ? "original" : 42, restored!.GetValue(ValueName));
            Assert.Equal(typed ? RegistryValueKind.String : RegistryValueKind.DWord,
                restored.GetValueKind(ValueName));
        }
        else
        {
            Assert.Null(restored!.GetValue(ValueName));
        }
        Assert.False(await new FileSnapshotStore(_snapshotRoot).ExistsAsync(Id, "v0"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Apply_after_restore_captures_a_new_original(bool typed)
    {
        SetOriginal(typed, existed: true);
        var tweak = Create(typed);
        await tweak.ApplyAsync();
        await tweak.RestoreAsync();

        using (var key = Registry.CurrentUser.OpenSubKey(_subKey, writable: true))
            key!.SetValue(ValueName, typed ? "new-original" : 99,
                typed ? RegistryValueKind.String : RegistryValueKind.DWord);

        await tweak.ApplyAsync();
        await tweak.RestoreAsync();

        using var restored = Registry.CurrentUser.OpenSubKey(_subKey);
        Assert.Equal(typed ? "new-original" : 99, restored!.GetValue(ValueName));
    }

    [Fact]
    public async Task Typed_tweak_restores_mixed_value_kinds_and_absent_values()
    {
        using (var key = Registry.CurrentUser.CreateSubKey(_subKey))
        {
            key.SetValue("Number", 42, RegistryValueKind.DWord);
            key.SetValue("Text", "original", RegistryValueKind.String);
        }
        var tweak = new TypedRegistryTweak(Id, new FileSnapshotStore(_snapshotRoot),
            new TypedRegistryValue(Registry.CurrentUser, _subKey, "Number", 1, RegistryValueKind.DWord),
            new TypedRegistryValue(Registry.CurrentUser, _subKey, "Text", "applied", RegistryValueKind.String),
            new TypedRegistryValue(Registry.CurrentUser, _subKey, "Missing", "created", RegistryValueKind.String));

        await tweak.ApplyAsync();
        await tweak.ApplyAsync();
        await tweak.RestoreAsync();

        using var restored = Registry.CurrentUser.OpenSubKey(_subKey);
        Assert.Equal(42, restored!.GetValue("Number"));
        Assert.Equal(RegistryValueKind.DWord, restored.GetValueKind("Number"));
        Assert.Equal("original", restored.GetValue("Text"));
        Assert.Equal(RegistryValueKind.String, restored.GetValueKind("Text"));
        Assert.Null(restored.GetValue("Missing"));
    }

    public void Dispose()
    {
        Registry.CurrentUser.DeleteSubKeyTree(_subKey, throwOnMissingSubKey: false);
        if (Directory.Exists(_snapshotRoot)) Directory.Delete(_snapshotRoot, recursive: true);
    }
}
