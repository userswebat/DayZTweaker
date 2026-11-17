using System.Text;
using System.Text.Json;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class OwnedChangesTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dz-owned-tests-" + Guid.NewGuid());
    [Fact]
    public async Task Startup_keeps_each_original_and_retains_failed_restores()
    {
        var store=new FileSnapshotStore(_root); bool fail=false;
        var enabled=new Dictionary<string,bool>{{"Spotify",true}};
        var restored=new List<RegistryValueSnapshot>();
        var opt=new CleanStartupOptimization(store, ()=>enabled.Select(k=>(0,k.Key,k.Value)).ToArray(),
            (_,name)=>new("HKEY_CURRENT_USER", @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run",name,
                new byte[]{2,0,17,255},"Binary",true),
            (_,name)=>enabled[name]=false,
            s=>{if(fail)throw new IOException("denied");restored.Add(s);});
        Assert.True((await opt.ApplyAsync()).Success);
        enabled["GoogleUpdate"]=true;
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.Equal(2,(await store.KeysAsync(opt.Id)).Count);
        fail=true; Assert.False((await opt.RestoreAsync()).Success);
        Assert.Equal(2,(await store.KeysAsync(opt.Id)).Count);
        fail=false; Assert.True((await opt.RestoreAsync()).Success);
        Assert.Equal(2,restored.Count);
        Assert.All(restored,s=>Assert.Equal(new byte[]{2,0,17,255},Assert.IsType<JsonElement>(s.Value).GetBytesFromBase64()));
        Assert.Empty(await store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Defender_preserves_preexisting_exclusions_and_retains_snapshot_on_command_failure()
    {
        var store=new FileSnapshotStore(_root); bool hasPath=true,hasProcess=false,fail=false;
        int changes=0;
        (int,string,string) Run(string file,string args)
        {
            var ps=Encoding.Unicode.GetString(Convert.FromBase64String(args.Split(' ')[^1]));
            if(ps.Contains("Get-MpPreference"))return (0,JsonSerializer.Serialize(new{
                ExclusionPath=hasPath?new[]{@"C:\Games\DayZ"}:Array.Empty<string>(),
                ExclusionProcess=hasProcess?new[]{"DayZ_x64.exe"}:Array.Empty<string>()}),"");
            changes++; if(fail)return (5,"","denied");
            if(ps.Contains("ExclusionProcess"))hasProcess=ps.Contains("Add-MpPreference");
            if(ps.Contains("ExclusionPath"))hasPath=ps.Contains("Add-MpPreference");
            return (0,"","");
        }
        var opt=new DefenderExclusionOptimization(()=>@"C:\Games\DayZ",store,Run);
        await opt.RestoreAsync(); Assert.Equal(0,changes);
        Assert.True((await opt.ApplyAsync()).Success); Assert.True((await opt.ApplyAsync()).Success);
        fail=true;Assert.False((await opt.RestoreAsync()).Success);Assert.True(await store.ExistsAsync(opt.Id,"path"));
        fail=false;Assert.True((await opt.RestoreAsync()).Success);
        Assert.True(hasPath);Assert.False(hasProcess);Assert.False(await store.ExistsAsync(opt.Id,"path"));
    }
    public void Dispose(){if(Directory.Exists(_root))Directory.Delete(_root,true);}
}
