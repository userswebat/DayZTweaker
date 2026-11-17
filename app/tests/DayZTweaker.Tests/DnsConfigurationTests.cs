using DayZTweaker.Optimization;
using DayZTweaker.Core.Optimization;
using Xunit;
namespace DayZTweaker.Tests;
public class DnsConfigurationTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Repeated_changes_preserve_original_mode_and_order(bool automatic)
    {
        var root = Path.Combine(Path.GetTempPath(), "dt_dns_" + Guid.NewGuid().ToString("N"));
        try
        {
            var original = new DnsConfiguration(automatic, automatic ? [] : new[]{"192.0.2.1","192.0.2.2"}); var current = original;
            var manager = new DnsConfigurationManager(new FileSnapshotStore(root), _ => current, (_, value) => current = value); var id = Guid.NewGuid();
            await manager.ChangeAsync(id, new(false, new[]{"1.1.1.1"})); await manager.ChangeAsync(id, new(false, new[]{"9.9.9.9"}));
            await manager.ChangeAsync(id, null); Assert.Equal(original.Automatic, current.Automatic); Assert.Equal(original.Servers, current.Servers);
            await Assert.ThrowsAsync<InvalidOperationException>(() => manager.ChangeAsync(id, null));
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
    [Fact]
    public async Task Failed_verification_retains_snapshot_and_invalid_address_cannot_execute()
    {
        var root = Path.Combine(Path.GetTempPath(), "dt_dns_" + Guid.NewGuid().ToString("N"));
        try
        {
            var store = new FileSnapshotStore(root); int writes = 0; var id = Guid.NewGuid();
            var manager = new DnsConfigurationManager(store, _ => new(true, []), (_, _) => writes++);
            await Assert.ThrowsAsync<InvalidDataException>(() => manager.ChangeAsync(id, new(false, new[]{"1.1.1.1';bad"}))); Assert.Equal(0, writes);
            await Assert.ThrowsAsync<IOException>(() => manager.ChangeAsync(id, new(false, new[]{"1.1.1.1"})));
            Assert.True(await store.ExistsAsync(OptimizationId.NetworkDns, id.ToString("D")));
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
    [Fact]
    public void Dns_packets_require_matching_id_success_and_answers()
    {
        var query = new byte[]{1,2,1,0,0,1,0,0,0,0,0,0,1,97,0,0,1,0,1};
        var answer = new byte[query.Length+16]; query.CopyTo(answer,0);answer[2]=0x81;answer[7]=1;
        Assert.True(NetworkDiagnosticsService.IsDnsAnswer(answer,query));answer[1]=3;Assert.False(NetworkDiagnosticsService.IsDnsAnswer(answer,query));
        answer[1]=2;answer[3]=3;Assert.False(NetworkDiagnosticsService.IsDnsAnswer(answer,query));
    }
    [Fact]
    public void Dns_header_without_the_requested_question_is_not_a_successful_sample()
    {
        var query = new byte[]{1,2,1,0,0,1,0,0,0,0,0,0,1,97,0,0,1,0,1};
        var answer = new byte[12];answer[0]=1;answer[1]=2;answer[2]=0x80;answer[7]=1;
        Assert.False(NetworkDiagnosticsService.IsDnsAnswer(answer,query));
    }
}
