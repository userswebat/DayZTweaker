using Microsoft.Win32;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

/// <summary>
/// One-click «очистка автозагрузки»: отключает заведомо лишние фоновые записи автозапуска
/// (обновлялки и хелперы вендоров) тем же механизмом, что и Диспетчер задач — через блобы
/// Explorer\StartupApproved, так что исходная команда не теряется и всё обратимо.
/// Трогаются только записи из «чёрного списка» ниже; пользовательские программы не затрагиваются.
/// </summary>
public sealed class CleanStartupOptimization : IOptimization
{
    private readonly ISnapshotStore _snap;
    private readonly Func<IEnumerable<(int Loc, string Name, bool Enabled)>> _candidates = Candidates;
    private readonly Func<int, string, RegistryValueSnapshot> _capture = Capture;
    private readonly Action<int, string> _disable = (loc, name) => WriteApproved(Locs[loc].Hive, Locs[loc].ApprovedPath, name, false);
    private readonly Action<RegistryValueSnapshot> _restore = RegistryHelper.RestoreFrom;
    public OptimizationId Id => OptimizationId.CleanStartup;

    public CleanStartupOptimization(ISnapshotStore snap) => _snap = snap;

    internal CleanStartupOptimization(ISnapshotStore snap,
        Func<IEnumerable<(int Loc, string Name, bool Enabled)>> candidates,
        Func<int, string, RegistryValueSnapshot> capture, Action<int, string> disable,
        Action<RegistryValueSnapshot> restore) : this(snap)
    { _candidates = candidates; _capture = capture; _disable = disable; _restore = restore; }

    private static RegistryValueSnapshot Capture(int location, string name)
    {
        using var hive = RegistryKey.OpenBaseKey(Locs[location].Hive, RegistryView.Registry64);
        return RegistryHelper.Capture(hive, Locs[location].ApprovedPath, name);
    }
    private sealed record StartupOriginal(int Loc, string Name, RegistryValueSnapshot Original);
    private static string OriginalKey(int loc, string name) => "startup-" +
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(loc + ":" + name)));

    private const string RunPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ApprovedRun = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    private const string ApprovedRun32 = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32";

    private sealed record Loc(RegistryHive Hive, RegistryView RunView, string ApprovedPath);

    private static readonly Loc[] Locs =
    {
        new(RegistryHive.CurrentUser,  RegistryView.Registry64, ApprovedRun),
        new(RegistryHive.LocalMachine, RegistryView.Registry64, ApprovedRun),
        new(RegistryHive.LocalMachine, RegistryView.Registry32, ApprovedRun32),
    };

    // Только фоновые обновлялки и авто-хелперы, которые безопасно убрать из автозапуска —
    // приложение после этого запускается как обычно, вручную. Сравнение по подстроке (без регистра)
    // в имени записи или в команде.
    private static readonly string[] Denylist =
    {
        "edgeupdate", "microsoftedgeautolaunch", "googleupdate", "adobeaamupdater", "adobe updater",
        "ituneshelper", "quicktime", "sunjavaupdatesched", "java update", "spotify", "ccleaner",
    };

    private static bool IsBloat(string name, string cmd)
    {
        var n = name.ToLowerInvariant();
        var c = cmd.ToLowerInvariant();
        return Denylist.Any(d => n.Contains(d) || c.Contains(d));
    }

    // Блоб StartupApproved: 12 байт, младший бит байта[0] снят = включено, установлен = отключено.
    private static bool ApprovedEnabled(RegistryHive hive, string approvedPath, string name)
    {
        try
        {
            using var baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
            using var k = baseKey.OpenSubKey(approvedPath, false);
            return k?.GetValue(name) is not byte[] v || v.Length == 0 || (v[0] & 1) == 0;
        }
        catch { return true; }
    }

    private static void WriteApproved(RegistryHive hive, string approvedPath, string name, bool enabled)
    {
        var blob = new byte[12];
        blob[0] = (byte)(enabled ? 2 : 3);
        using var baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
        using var k = baseKey.CreateSubKey(approvedPath, true);
        k.SetValue(name, blob, RegistryValueKind.Binary);
    }

    private static IEnumerable<(int Loc, string Name, bool Enabled)> Candidates()
    {
        for (int i = 0; i < Locs.Length; i++)
        {
            var loc = Locs[i];
            using var baseKey = RegistryKey.OpenBaseKey(loc.Hive, loc.RunView);
            using var run = baseKey.OpenSubKey(RunPath, false);
            if (run is null) continue;
            foreach (var name in run.GetValueNames())
            {
                if (string.IsNullOrEmpty(name)) continue;
                var cmd = run.GetValue(name)?.ToString() ?? "";
                if (!IsBloat(name, cmd)) continue;
                yield return (i, name, ApprovedEnabled(loc.Hive, loc.ApprovedPath, name));
            }
        }
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(_candidates().Any());

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default)
    {
        int present = 0, disabled = 0;
        foreach (var c in _candidates()) { present++; if (!c.Enabled) disabled++; }
        if (present == 0) return Task.FromResult(OptimizationState.Unsupported);
        var state = disabled == 0 ? OptimizationState.NotApplied
                  : disabled == present ? OptimizationState.Applied
                  : OptimizationState.PartiallyApplied;
        return Task.FromResult(state);
    }

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        if (await _snap.ExistsAsync(Id, "disabled", ct))
            return new(false, OptimizationState.Unknown, "Старый снимок автозагрузки не содержит исходные значения; он сохранён.");
        var errors = new List<string>();
        foreach (var item in _candidates().Where(c => c.Enabled))
        {
            try
            {
                await _snap.SaveIfAbsentAsync(Id, OriginalKey(item.Loc, item.Name),
                    new StartupOriginal(item.Loc, item.Name, _capture(item.Loc, item.Name)), ct);
                _disable(item.Loc, item.Name);
            }
            catch (Exception ex) { errors.Add(item.Name + ": " + ex.Message); }
        }
        return errors.Count == 0 ? new(true, OptimizationState.Applied, "Автозагрузка обработана.")
            : new(false, OptimizationState.PartiallyApplied, string.Join("; ", errors));
    }
    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (await _snap.ExistsAsync(Id, "disabled", ct))
            return new(false, OptimizationState.Unknown, "Старый снимок не содержит исходные значения; автоматический откат остановлен.");
        var errors = new List<string>();
        foreach (var key in await _snap.KeysAsync(Id, ct))
        {
            if (!key.StartsWith("startup-", StringComparison.Ordinal)) continue;
            try
            {
                var item = await _snap.LoadAsync<StartupOriginal>(Id, key, ct)
                    ?? throw new InvalidDataException("Пустой снимок");
                if (item.Loc < 0 || item.Loc >= Locs.Length || item.Original.Name != item.Name ||
                    item.Original.SubKey != Locs[item.Loc].ApprovedPath ||
                    item.Original.Hive != (Locs[item.Loc].Hive == RegistryHive.CurrentUser ? "HKEY_CURRENT_USER" : "HKEY_LOCAL_MACHINE"))
                    throw new InvalidDataException("Неверный адрес снимка автозагрузки");
                _restore(item.Original);
                await _snap.DeleteAsync(Id, key, ct);
            }
            catch (Exception ex) { errors.Add(key + ": " + ex.Message); }
        }
        return errors.Count == 0 ? new(true, OptimizationState.NotApplied, "Исходные записи автозагрузки восстановлены.")
            : new(false, OptimizationState.PartiallyApplied, string.Join("; ", errors));
    }
}
