using DayZTweaker.Optimization.Monitoring;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class SessionShutdownTests
{
    [Fact]
    public async Task Stop_flushes_running_session_before_returning()
    {
        var root = Path.Combine(Path.GetTempPath(), "dz-session-tests-" + Guid.NewGuid());
        var file = Path.Combine(root, "sessions.json");
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var tracker = new SessionTracker(pathOverride: file,
            isRunning: () => true, processStartUtc: () => { started.TrySetResult(); return DateTime.UtcNow.AddMinutes(-5); });
        try
        {
            tracker.Start(); await started.Task.WaitAsync(TimeSpan.FromSeconds(5));
            await tracker.StopAsync();
            Assert.Single(tracker.GetRecent());
            Assert.Single(new SessionTracker(pathOverride: file).GetRecent());
            await tracker.StopAsync();
            Assert.Single(tracker.GetRecent());
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
}
