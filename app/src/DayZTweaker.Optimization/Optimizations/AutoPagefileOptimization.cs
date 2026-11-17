using System.Management;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

/// <summary>
/// Возвращает управление файлом подкачки системе (AutomaticManagedPagefile = true).
/// Защищает от ситуации, когда подкачка вручную отключена или занижена — из-за чего DayZ
/// падает по памяти. Снимок хранит исходное значение, откат его возвращает. Нужны права
/// администратора; изменение применяется после перезагрузки.
/// </summary>
public sealed class AutoPagefileOptimization : IOptimization
{
    private readonly ISnapshotStore _snap;
    private readonly Func<bool?> _read = ReadAutomatic;
    private readonly Func<bool, bool> _write = WriteAutomatic;
    public OptimizationId Id => OptimizationId.AutoPagefile;

    public AutoPagefileOptimization(ISnapshotStore snap) => _snap = snap;

    internal AutoPagefileOptimization(ISnapshotStore snap, Func<bool?> read, Func<bool, bool> write) : this(snap)
    { _read = read; _write = write; }

    private static bool? ReadAutomatic()
    {
        try
        {
            using var searcher = new ManagementObjectSearcher("SELECT AutomaticManagedPagefile FROM Win32_ComputerSystem");
            foreach (var o in searcher.Get())
                return Convert.ToBoolean(o["AutomaticManagedPagefile"]);
        }
        catch { }
        return null;
    }

    private static bool WriteAutomatic(bool value)
    {
        using var searcher = new ManagementObjectSearcher("SELECT * FROM Win32_ComputerSystem");
        foreach (ManagementObject mo in searcher.Get())
        {
            mo.Scope.Options.EnablePrivileges = true;
            mo["AutomaticManagedPagefile"] = value;
            mo.Put();
            return true;
        }
        return false;
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(_read() is not null);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default) =>
        Task.FromResult(_read() switch
        {
            true => OptimizationState.Applied,
            false => OptimizationState.NotApplied,
            _ => OptimizationState.Unsupported,
        });

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var current = _read();
        if (current is null)
            return new OptimizationResult(false, OptimizationState.Unsupported, "Не удалось прочитать настройки подкачки.");

        await _snap.SaveIfAbsentAsync(Id, "auto", current.Value, ct);
        try
        {
            if (!_write(true) || _read() != true)
                return new(false, OptimizationState.PartiallyApplied, "Подкачка не изменена; снимок сохранён.");
            return new OptimizationResult(true, OptimizationState.Applied,
                "Файл подкачки переведён в авто-режим. Применится после перезагрузки.");
        }
        catch (Exception ex)
        {
            return new OptimizationResult(false, OptimizationState.NotApplied,
                "Не удалось изменить файл подкачки (нужны права администратора): " + ex.Message);
        }
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, "auto", ct))
            return new OptimizationResult(false, OptimizationState.Unknown, "Нет снимка настроек подкачки.");

        var original = await _snap.LoadAsync<bool>(Id, "auto", ct);
        try
        {
            if (!_write(original) || _read() != original)
                return new(false, OptimizationState.PartiallyApplied, "Подкачка не восстановлена; снимок сохранён.");
            await _snap.DeleteAsync(Id, "auto", ct);
            return new OptimizationResult(true, OptimizationState.NotApplied, "Настройка подкачки восстановлена.");
        }
        catch (Exception ex)
        {
            return new OptimizationResult(false, OptimizationState.Unknown, ex.Message);
        }
    }
}
