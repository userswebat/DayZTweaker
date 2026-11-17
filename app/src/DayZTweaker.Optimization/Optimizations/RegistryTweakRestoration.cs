using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

/// <summary>Restores saved originals, or captures the current state before an explicit fallback disable.</summary>
internal sealed class RegistryTweakRestoration(
    OptimizationId id, ISnapshotStore store, IReadOnlyList<RegistryTweakEntry> entries,
    Func<CancellationToken, Task<bool>>? isSupported = null)
{
    private bool HasDisabledValues => entries.Count > 0 && entries.All(e => e.HasDisabledValue);

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        bool found = false;
        for (int i = 0; i < entries.Count; i++)
        {
            if (!await store.ExistsAsync(id, "v" + i, ct)) continue;
            // An existing null snapshot blocks SaveIfAbsentAsync and cannot protect a write.
            if (await store.LoadAsync<RegistryValueSnapshot>(id, "v" + i, ct) is null) return false;
            found = true;
        }
        return found || (HasDisabledValues && (isSupported is null || await isSupported(ct)));
    }

    public async Task<OptimizationResult> RestoreAsync(
        Func<CancellationToken, Task<OptimizationState>> getState, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var saved = new List<(string Key, RegistryValueSnapshot Value)>();
        for (int i = 0; i < entries.Count; i++)
        {
            var key = "v" + i;
            if (await store.LoadAsync<RegistryValueSnapshot>(id, key, ct) is { } value)
                saved.Add((key, value));
            else if (await store.ExistsAsync(id, key, ct))
                return new(false, await getState(ct), "Снимок не содержит исходного значения; выключение отменено.");
        }

        // Existing (including partial) snapshots take precedence. Never invent missing originals.
        if (saved.Count > 0)
        {
            foreach (var item in saved)
            {
                ct.ThrowIfCancellationRequested();
                RegistryHelper.RestoreFrom(item.Value);
            }
            var state = await getState(ct);
            // Keep all originals if any restoration or state query fails.
            foreach (var item in saved) await store.DeleteAsync(id, item.Key, ct);
            return new(true, state, "Сохранённые исходные значения восстановлены.");
        }

        if (!HasDisabledValues || (isSupported is not null && !await isSupported(ct)))
            return new(false, await getState(ct), "Нет снимка или доступного способа выключения для всех значений.");

        // Capture EVERY value before the first write. The snapshot remains available to undo this disable.
        for (int i = 0; i < entries.Count; i++)
        {
            ct.ThrowIfCancellationRequested();
            var entry = entries[i];
            await store.SaveIfAbsentAsync(id, "v" + i,
                RegistryHelper.Capture(entry.Hive, entry.SubKey, entry.Name), ct);
        }
        foreach (var entry in entries)
        {
            ct.ThrowIfCancellationRequested();
            if (entry.DisabledValue is { } disabled)
                RegistryHelper.Write(entry.Hive, entry.SubKey, entry.Name, disabled, entry.Kind);
            else
            {
                using var key = entry.Hive.OpenSubKey(entry.SubKey, writable: true);
                key?.DeleteValue(entry.Name, throwOnMissingValue: false);
            }
        }
        var disabledState = await getState(ct);
        return new(disabledState == OptimizationState.NotApplied, disabledState,
            disabledState == OptimizationState.NotApplied
                ? "Задано выключенное/стандартное состояние, а не исторические значения. Состояние перед выключением сохранено."
                : "Не удалось подтвердить выключение. Состояние перед выключением сохранено.");
    }
}
