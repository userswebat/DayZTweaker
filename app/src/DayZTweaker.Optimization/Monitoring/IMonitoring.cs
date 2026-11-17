namespace DayZTweaker.Optimization.Monitoring;

public enum MonitoringLevel { Good, Middle, Bad, Unknown }

public sealed record Metric(string Label, string Value);

public sealed record MonitoringResult(
    string Id,
    string Title,
    MonitoringLevel Level,
    IReadOnlyList<string> Messages,
    IReadOnlyList<Metric> Metrics);

public interface IMonitoring
{
    string Id { get; }
    Task<MonitoringResult> GetAsync(CancellationToken ct = default);
}
