namespace DayZTweaker.Core.Optimization;

public enum OptimizationState
{
    Unknown,
    NotApplied,
    Applied,
    PartiallyApplied,
    Unsupported
}

public sealed record OptimizationResult(
    bool Success,
    OptimizationState State,
    string? Message = null);

public interface IOptimization
{
    OptimizationId Id { get; }

    Task<bool> IsSupportedAsync(CancellationToken ct = default);

    Task<OptimizationState> GetStateAsync(CancellationToken ct = default);

    /// <summary>Whether restore is available: normally a saved original, or an explicit safe disabled state.</summary>
    Task<bool> CanRestoreAsync(CancellationToken ct = default);

    Task<OptimizationResult> ApplyAsync(CancellationToken ct = default);

    Task<OptimizationResult> RestoreAsync(CancellationToken ct = default);
}

/// <summary>Optional reason for a component being unavailable, captured during its state query.</summary>
public interface IOptimizationDiagnostics
{
    string? Diagnostic { get; }
}
