using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class RestoreAvailabilityTests : IDisposable
{
    private readonly string _root=Path.Combine(Path.GetTempPath(),"dz-restore-availability-"+Guid.NewGuid());
    private FileSnapshotStore Store=>new(_root);
    [Fact]
    public async Task Availability_tracks_snapshots_without_reading_or_changing_system_settings()
    {
        var store=Store;var registry=new OptimizationRegistry(store);
        foreach(var id in new[]{OptimizationId.AutoPagefile,OptimizationId.AutoGcBuffer,OptimizationId.WindowsPowerPlan,OptimizationId.DisableHags})
        {
            Assert.False(await registry.HasSnapshotAsync(id));
            Assert.False(await registry.Get(id)!.CanRestoreAsync());
        }
        await store.SaveIfAbsentAsync(OptimizationId.AutoPagefile,"auto",false);
        Assert.True(await registry.HasSnapshotAsync(OptimizationId.AutoPagefile));
        Assert.True(await registry.Get(OptimizationId.AutoPagefile)!.CanRestoreAsync());
        await store.DeleteAsync(OptimizationId.AutoPagefile,"auto");
        Assert.False(await registry.HasSnapshotAsync(OptimizationId.AutoPagefile));
        Assert.False(await registry.Get(OptimizationId.AutoPagefile)!.CanRestoreAsync());
    }
    [Fact]
    public async Task Direct_restore_without_original_never_claims_success_or_writes_defaults()
    {
        int commands=0,writes=0;
        var options=new IOptimization[]{new AutoPagefileOptimization(Store,()=>true,_=>{writes++;return true;}),
            new MemoryCompressionOptimization(Store,(_,_)=>{commands++;return(0,"","");}),
            new PowerPlanOptimization(Store,(_,_)=>{commands++;return(0,"","");}),new DisableHagsOptimization(Store)};
        foreach(var opt in options){var result=await opt.RestoreAsync();Assert.False(result.Success);Assert.Equal(OptimizationState.Unknown,result.State);}
        Assert.Equal(0,commands);Assert.Equal(0,writes);
    }

    [Fact]
    public async Task All_non_registry_implementations_keep_snapshot_only_availability()
    {
        var store = Store;
        var registry = new OptimizationRegistry(store, () => @"C:\FakeGame");
        foreach (var opt in registry.All.Where(o => o is not RegistryTweak and not TypedRegistryTweak and not GuardedRegistryOptimization))
        {
            Assert.False(await opt.CanRestoreAsync());
            await store.SaveIfAbsentAsync(opt.Id, "availability-test", true);
            Assert.True(await opt.CanRestoreAsync());
            await store.DeleteAsync(opt.Id, "availability-test");
            Assert.False(await opt.CanRestoreAsync());
        }
    }
    public void Dispose(){if(Directory.Exists(_root))Directory.Delete(_root,true);}
}
