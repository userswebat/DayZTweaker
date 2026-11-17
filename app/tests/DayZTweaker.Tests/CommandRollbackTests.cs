using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class CommandRollbackTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dz-commands-tests-" + Guid.NewGuid());
    private FileSnapshotStore Store => new(_root);

    [Fact]
    public async Task Service_retry_keeps_first_snapshot()
    {
        int start = 2;
        (int, string, string) Run(string f, string a) { if (a.StartsWith("config")) start = 4; return (0, "STOPPED", ""); }
        var opt = new ServiceStartupOptimization(OptimizationId.DisableSysMain, Store, Run, _ => start, "FakeService");
        await opt.ApplyAsync(); await opt.ApplyAsync();
        var original = await Store.LoadAsync<ServiceStartupOptimization.ServiceState>(opt.Id, "state:FakeService");
        Assert.Equal(2, original!.StartValue);
    }

    [Fact]
    public async Task Failed_service_restore_keeps_snapshot_and_reports_failure()
    {
        await Store.SaveAsync(OptimizationId.DisableSysMain, "state:FakeService", new ServiceStartupOptimization.ServiceState(2, false));
        var opt = new ServiceStartupOptimization(OptimizationId.DisableSysMain, Store, (_, _) => (5, "", "access denied"), _ => 4, "FakeService");
        Assert.False((await opt.RestoreAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id, "state:FakeService"));
    }

    [Fact]
    public async Task Tcp_restore_without_snapshot_does_not_execute_commands()
    {
        int calls = 0;
        var opt = new TcpOptimization(Store, (_, _) => { calls++; return (0, "", ""); });
        await opt.RestoreAsync();
        Assert.Equal(0, calls);
    }

    [Fact]
    public async Task Power_plan_repeat_keeps_original()
    {
        const string original = "11111111-1111-1111-1111-111111111111";
        string active = original;
        (int, string, string) Run(string f, string a) { if(a.StartsWith("/setactive")) active = a.Split(' ')[1]; return (0, active, ""); }
        var opt = new PowerPlanOptimization(Store, Run);
        await opt.ApplyAsync(); await opt.ApplyAsync();
        Assert.Equal(original, await Store.LoadAsync<string>(opt.Id, "activeScheme"));
    }

    private sealed class TestPower(ISnapshotStore store, WindowsCommand run) : PowerCfgValueOptimization(store, run)
    {
        public override OptimizationId Id => OptimizationId.DisableCoreParking;
        protected override IReadOnlyList<(string Setting, uint Desired, string Key)> Settings => [("setting", 100u, "value")];
        protected override string AppliedMessage => "applied";
        protected override string RestoredMessage => "restored";
    }

    [Fact]
    public async Task Power_restores_both_values_in_original_scheme_without_switching_active_scheme()
    {
        const string a = "11111111-1111-1111-1111-111111111111", b = "22222222-2222-2222-2222-222222222222";
        string active = a;
        var states = new Dictionary<string, (uint Ac, uint Dc)> { [a] = (50, 20), [b] = (7, 8) };
        (int, string, string) Run(string f, string args)
        {
            var parts = args.Split(' ');
            if (parts[0] == "/getactivescheme") return (0, active, "");
            if (parts[0] == "/query") { var s = states[parts[1]]; return (0, $"0x{s.Ac:X8}\n0x{s.Dc:X8}", ""); }
            if (parts[0] == "/setactive") active = parts[1];
            if (parts[0] == "/setacvalueindex") states[parts[1]] = (uint.Parse(parts[^1]), states[parts[1]].Dc);
            if (parts[0] == "/setdcvalueindex") states[parts[1]] = (states[parts[1]].Ac, uint.Parse(parts[^1]));
            return (0, "", "");
        }
        var opt = new TestPower(Store, Run);
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.True((await opt.ApplyAsync()).Success);
        active = b;
        Assert.True((await opt.RestoreAsync()).Success);
        Assert.Equal((50u, 20u), states[a]); Assert.Equal((7u, 8u), states[b]); Assert.Equal(b, active);
    }

    [Fact]
    public async Task Failed_power_restore_keeps_snapshot()
    {
        await Store.SaveAsync(OptimizationId.DisableCoreParking, "value", new PowerSettingSnapshot("11111111-1111-1111-1111-111111111111", 50, 20));
        var opt = new TestPower(Store, (_, _) => (5, "", "failed"));
        Assert.False((await opt.RestoreAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id, "value"));
    }

    [Fact]
    public async Task Fresh_restore_all_has_no_work_and_executes_no_optimizations()
    {
        Assert.Empty(await new OptimizationRegistry(Store, () => "C:\\FakeGame").RestoreAllAsync());
    }

    [Fact]
    public async Task Tcp_round_trip_preserves_original_and_partial_failure_keeps_snapshot()
    {
        var state = new TcpOptimization.TcpState("restricted", "cubic");
        bool fail = false;
        (int, string, string) Run(string f, string args)
        {
            if (f == "powershell") return (0, System.Text.Json.JsonSerializer.Serialize(state), "");
            var value = args.Split('=')[^1];
            if (args.Contains("autotuninglevel")) state = state with { AutoTuningLevelLocal = value };
            else if (fail) return (5, "", "rejected");
            else state = state with { CongestionProvider = value };
            return (0, "", "");
        }
        var opt = new TcpOptimization(Store, Run);
        Assert.Equal(OptimizationState.NotApplied, await opt.GetStateAsync());
        Assert.True((await opt.ApplyAsync()).Success);
        await opt.ApplyAsync(); fail = true;
        Assert.False((await opt.RestoreAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id, "tcpGlobal"));
        fail = false;
        Assert.True((await opt.RestoreAsync()).Success);
        Assert.Equal(new TcpOptimization.TcpState("restricted", "cubic"), state);
    }

    [Fact]
    public async Task Pagefile_failed_write_is_not_success_and_keeps_original()
    {
        var opt = new AutoPagefileOptimization(Store, () => false, _ => false);
        Assert.False((await opt.ApplyAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id, "auto"));
        Assert.False((await opt.RestoreAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id, "auto"));
    }


    [Fact]
    public async Task Unreadable_service_state_prevents_any_mutation()
    {
        var commands=new List<string>();
        var opt=new ServiceStartupOptimization(OptimizationId.DisableSysMain,Store,
            (_,args)=>{commands.Add(args);return (5,"","denied");},_=>2,"FakeService");
        Assert.False((await opt.ApplyAsync()).Success);
        Assert.DoesNotContain(commands,c=>c.StartsWith("config")||c.StartsWith("stop"));
        Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Power_plan_retains_snapshot_when_readback_disagrees()
    {
        const string original="11111111-1111-1111-1111-111111111111",other="22222222-2222-2222-2222-222222222222";
        await Store.SaveAsync(OptimizationId.WindowsPowerPlan,"activeScheme",original);
        var opt=new PowerPlanOptimization(Store,(_,_) => (0,other,""));
        Assert.False((await opt.RestoreAsync()).Success);
        Assert.True(await Store.ExistsAsync(opt.Id,"activeScheme"));
    }

    public void Dispose() { if (Directory.Exists(_root)) Directory.Delete(_root, true); }
}
