using System.Text;
using DayZTweaker.Core.Optimization;

namespace DayZTweaker.Optimization.Optimizations;

/// <summary>
/// Отключает сжатие памяти Windows (MMAgent Memory Compression). Сжатие экономит RAM, но
/// тратит время CPU на упаковку/распаковку страниц — на машинах с достатком памяти это даёт
/// лишние микрофризы. Состояние читается/меняется через PowerShell-командлеты MMAgent; снимок
/// хранит исходное значение, откат его возвращает. Нужны права администратора.
/// </summary>
public sealed class MemoryCompressionOptimization : IOptimization
{
    private readonly ISnapshotStore _snap;
    private readonly WindowsCommand _run;
    public OptimizationId Id => OptimizationId.AutoGcBuffer;

    public MemoryCompressionOptimization(ISnapshotStore snap, WindowsCommand? run = null) { _snap = snap; _run = run ?? ProcessRunner.Execute; }

    private (int Code, string Out, string Err) Ps(string command) => ProcessRunner.PowerShell(_run, command);

    // true = сжатие включено, false = выключено, null = не удалось определить.
    private bool? ReadCompression()
    {
        var (code, outp, _) = Ps("(Get-MMAgent).MemoryCompression");
        if (code != 0) return null;
        var t = outp.Trim();
        if (t.Equals("True", StringComparison.OrdinalIgnoreCase)) return true;
        if (t.Equals("False", StringComparison.OrdinalIgnoreCase)) return false;
        return null;
    }

    public async Task<bool> CanRestoreAsync(CancellationToken ct = default) =>
        (await _snap.KeysAsync(Id, ct)).Count > 0;

    public Task<bool> IsSupportedAsync(CancellationToken ct = default) =>
        Task.FromResult(ReadCompression() is not null);

    public Task<OptimizationState> GetStateAsync(CancellationToken ct = default) =>
        Task.FromResult(ReadCompression() switch
        {
            false => OptimizationState.Applied,    // сжатие выключено => твик применён
            true => OptimizationState.NotApplied,
            _ => OptimizationState.Unsupported,
        });

    public async Task<OptimizationResult> ApplyAsync(CancellationToken ct = default)
    {
        var current = ReadCompression();
        if (current is null)
            return new OptimizationResult(false, OptimizationState.Unsupported, "Не удалось прочитать состояние сжатия памяти.");

        await _snap.SaveIfAbsentAsync(Id, "mc", current.Value, ct);
        var (code, _, err) = Ps("Disable-MMAgent -MemoryCompression");
        if (code != 0)
            return new OptimizationResult(false, OptimizationState.NotApplied,
                string.IsNullOrWhiteSpace(err) ? "Не удалось отключить сжатие памяти (нужны права администратора)." : err.Trim());
        return new OptimizationResult(true, OptimizationState.Applied, "Сжатие памяти отключено.");
    }

    public async Task<OptimizationResult> RestoreAsync(CancellationToken ct = default)
    {
        if (!await _snap.ExistsAsync(Id, "mc", ct))
            return new OptimizationResult(false, OptimizationState.Unknown, "Нет снимка настроек сжатия памяти.");

        var original = await _snap.LoadAsync<bool>(Id, "mc", ct);
        var cmd = original ? "Enable-MMAgent -MemoryCompression" : "Disable-MMAgent -MemoryCompression";
        var (code, _, err) = Ps(cmd);
        if (code != 0 || ReadCompression() != original)
            return new OptimizationResult(false, OptimizationState.Unknown,
                string.IsNullOrWhiteSpace(err) ? "Не удалось восстановить сжатие памяти." : err.Trim());
        await _snap.DeleteAsync(Id, "mc", ct);
        return new OptimizationResult(true, OptimizationState.NotApplied, "Настройка сжатия памяти восстановлена.");
    }
}
