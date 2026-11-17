using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using DayZTweaker.Steam;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class SteamAccountRollbackTests
{
    [Fact]
    public async Task Original_raw_options_are_restored_only_to_original_account()
    {
        var root = Path.Combine(Path.GetTempPath(), "dz-steam-tests-" + Guid.NewGuid());
        try
        {
            var store = new FileSnapshotStore(root);
            string a = Path.Combine(root, "userdata", "1", "config", "localconfig.vdf"),
                b = Path.Combine(root, "userdata", "2", "config", "localconfig.vdf");
            string current = a; bool fail = false;
            var values = new Dictionary<string, string> { [a] = "-custom=42 -name=Original", [b] = "-other" };
            var opt = new SteamLaunchOptionsOptimization(store, () => current, p => values[p], (p, v) =>
            { if (!fail) values[p] = v; return Task.FromResult(new SteamLaunchOptions.ApplyResult(!fail, false, v, p)); }, () => "-recommended");
            Assert.True((await opt.ApplyAsync()).Success); Assert.True((await opt.ApplyAsync()).Success);
            current = b;
            Assert.False((await opt.RestoreAsync()).Success); Assert.False((await opt.ApplyAsync()).Success);
            Assert.Equal("-other", values[b]); Assert.True(await store.ExistsAsync(opt.Id, "launchOptions"));
            current = a; fail = true;
            Assert.False((await opt.RestoreAsync()).Success); Assert.True(await store.ExistsAsync(opt.Id, "launchOptions"));
            fail = false; Assert.True((await opt.RestoreAsync()).Success);
            Assert.Equal("-custom=42 -name=Original", values[a]); Assert.False(await store.ExistsAsync(opt.Id, "launchOptions"));
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
}
