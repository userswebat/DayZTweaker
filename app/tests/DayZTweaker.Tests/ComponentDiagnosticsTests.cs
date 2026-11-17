using System.Text;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization;
using DayZTweaker.Optimization.Optimizations;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class ComponentDiagnosticsTests : IDisposable
{
    private readonly string _root=Path.Combine(Path.GetTempPath(),"dz-diagnostics-"+Guid.NewGuid());
    private FileSnapshotStore Store=>new(_root);
    [Fact]
    public async Task Stale_service_key_is_skipped_when_scm_reports_1060()
    {
        var calls=new List<string>();int goodStart=3;
        (int,string,string) Run(string _,string a)
        {
            calls.Add(a);if(a=="query Fax")return(1060,"Service does not exist","");
            if(a.StartsWith("query"))return(0,"STATE : 1 STOPPED","");
            if(a.StartsWith("config"))goodStart=4;
            return(0,"","");
        }
        var opt=new ServiceStartupOptimization(OptimizationId.DisableUnusedServices,Store,Run,s=>s=="Fax"?4:goodStart,"Fax","Present");
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.DoesNotContain(calls,a=>a!="query Fax"&&a.EndsWith(" Fax"));
        Assert.False(await Store.ExistsAsync(opt.Id,"state:Fax"));
    }
    [Fact]
    public async Task Stdout_failure_includes_service_command_code_and_details()
    {
        int first=2;
        (int,string,string) Run(string _,string a)
        {
            if(a.StartsWith("query"))return(0,"STATE : 1 STOPPED","");
            if(a.StartsWith("config DoSvc"))return(5,"[SC] OpenService FAILED 5: Access is denied","");
            if(a.StartsWith("config"))first=4;return(0,"","");
        }
        var opt=new ServiceStartupOptimization(OptimizationId.DisableDrtp,Store,Run,s=>s=="DiagTrack"?first:3,"DiagTrack","DoSvc");
        var result=await opt.ApplyAsync();Assert.False(result.Success);
        Assert.Contains("DoSvc",result.Message);Assert.Contains("5",result.Message);Assert.Contains("Access is denied",result.Message);
        Assert.True(await Store.ExistsAsync(opt.Id,"state:DoSvc"));
    }
    [Fact]
    public async Task Localized_state_is_read_by_numeric_value()
    {
        int start=3;
        var opt=new ServiceStartupOptimization(OptimizationId.DisableUnusedServices,Store,(_,a)=>{
            if(a.StartsWith("query"))return(0,"ТИП : 10 WIN32_OWN_PROCESS\nСОСТОЯНИЕ : 1 ОСТАНОВЛЕНА\nКОД_ВЫХОДА_WIN32 : 0 (0x0)","");
            if(a.StartsWith("config"))start=4;return(0,"","");},_=>start,"Present");
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.False((await Store.LoadAsync<ServiceStartupOptimization.ServiceState>(opt.Id,"state:Present"))!.WasRunning);
    }
    [Fact]
    public async Task Service_group_with_only_missing_scm_entries_is_unsupported()
    {
        var opt=new ServiceStartupOptimization(OptimizationId.DisableUnusedServices,Store,(_,_) =>(1060,"Missing",""),_=>4,"Fax");
        Assert.Equal(OptimizationState.Unsupported,await opt.GetStateAsync());
        var result=await opt.ApplyAsync();Assert.False(result.Success);Assert.Equal(OptimizationState.Unsupported,result.State);
        Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Native_crlf_service_state_is_read_and_running_original_restores()
    {
        int start=2,state=4;
        var opt=new ServiceStartupOptimization(OptimizationId.DisableSysMain,Store,(_,a)=>{
            if(a.StartsWith("query"))return(0,$"SERVICE_NAME: Present\r\n        TYPE : 10 WIN32_OWN_PROCESS\r\n        STATE : {state} {(state==4?"RUNNING":"STOPPED")}\r\n        WIN32_EXIT_CODE : 0 (0x0)\r\n","");
            if(a.StartsWith("config"))start=a.Contains("disabled")?4:2;
            if(a.StartsWith("stop"))state=1;
            if(a.StartsWith("start"))state=4;
            return(0,"","");},_=>start,"Present");
        Assert.True((await opt.ApplyAsync()).Success);
        Assert.True((await Store.LoadAsync<ServiceStartupOptimization.ServiceState>(opt.Id,"state:Present"))!.WasRunning);
        Assert.True((await opt.RestoreAsync()).Success);
        Assert.Equal(2,start);Assert.Equal(4,state);Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Stop_command_without_stopped_readback_is_not_success()
    {
        int start=2;
        var opt=new ServiceStartupOptimization(OptimizationId.DisableDrtp,Store,(_,a)=>{
            if(a.StartsWith("query"))return(0,"STATE : 4 RUNNING","");
            if(a.StartsWith("config"))start=4;return(0,"","");},_=>start,"Present");
        Assert.False((await opt.ApplyAsync()).Success);Assert.True(await Store.ExistsAsync(opt.Id,"state:Present"));
    }
    [Fact]
    public async Task Defender_missing_game_folder_is_reported_without_any_command()
    {
        int calls=0;var opt=new DefenderExclusionOptimization(()=>null,Store,(_,_)=>{calls++;return(0,"{}","");});
        var result=await opt.ApplyAsync();Assert.False(result.Success);Assert.Contains("Папка игры",result.Message);Assert.Equal(0,calls);
    }
    private static string Ps(string a)=>Encoding.Unicode.GetString(Convert.FromBase64String(a.Split(' ')[^1]));
    [Fact]
    public async Task Defender_off_is_unsupported_and_never_creates_exclusions_or_snapshot()
    {
        var commands=new List<string>();
        var opt=new DefenderExclusionOptimization(()=>@"C:\Games\DayZ",Store,(_,a)=>{
            var text=Ps(a);commands.Add(text);
            return text.Contains("Get-MpComputerStatus")?(0,"{\"AMServiceEnabled\":false,\"AMRunningMode\":\"Not running\"}",""):(1,"","Operation failed: 0x800106ba");});
        var result=await opt.ApplyAsync();Assert.Equal(OptimizationState.Unsupported,result.State);Assert.Contains("остановлен",result.Message);
        Assert.DoesNotContain(commands,c=>c.Contains("Add-MpPreference"));Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Defender_access_error_is_not_reported_as_missing_game_folder()
    {
        var opt=new DefenderExclusionOptimization(()=>@"C:\Games\DayZ",Store,(_,a)=>Ps(a).Contains("Get-MpComputerStatus")?(1,"","denied"):(5,"","Access is denied"));
        var result=await opt.ApplyAsync();Assert.False(result.Success);Assert.Contains("Get-MpPreference",result.Message);Assert.Contains("5",result.Message);Assert.Contains("Access is denied",result.Message);
        Assert.Equal(OptimizationState.Unknown,result.State);Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    [Fact]
    public async Task Malformed_defender_preferences_do_not_become_empty_original_state()
    {
        var opt=new DefenderExclusionOptimization(()=>@"C:\Games\DayZ",Store,(_,_) =>(0,"{}",""));
        Assert.False((await opt.ApplyAsync()).Success);Assert.Empty(await Store.KeysAsync(opt.Id));
    }
    public void Dispose(){if(Directory.Exists(_root))Directory.Delete(_root,true);}
}
