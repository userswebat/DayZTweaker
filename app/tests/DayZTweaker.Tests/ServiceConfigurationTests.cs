using System.Runtime.InteropServices;
using System.Text;
using DayZTweaker.Optimization.Optimizations;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class ServiceConfigurationTests
{
    private sealed class Api : IServiceConfigurationApi
    {
        public int LastError { get; set; } = 5;
        public nint ServiceHandle { get; set; } = 2;
        public bool CanChange { get; set; } = true;
        public readonly List<nint> Closed = [];
        public int? StartType;
        public nint OpenManager() => 1;
        public nint OpenService(nint manager, string name) { Assert.Equal((nint)1,manager); Assert.Equal("DoSvc",name); return ServiceHandle; }
        public bool ChangeStartType(nint service, int start) { Assert.Equal((nint)2,service); StartType=start; return CanChange; }
        public void Close(nint handle) => Closed.Add(handle);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    public void Startup_change_uses_only_start_type_and_releases_both_handles(int start)
    {
        var api=new Api();
        var result=ServiceConfiguration.ChangeStartType("DoSvc",start,api);
        Assert.Equal(0,result.Code);Assert.Equal(start,api.StartType);
        Assert.Equal(new nint[]{2,1},api.Closed);
    }

    [Fact]
    public void Denied_configuration_keeps_code_and_readable_error_and_closes_handles()
    {
        var api=new Api{CanChange=false};
        var result=ServiceConfiguration.ChangeStartType("DoSvc",4,api);
        Assert.Equal(5,result.Code);Assert.False(string.IsNullOrWhiteSpace(result.Err));
        Assert.Equal(new nint[]{2,1},api.Closed);
    }

    [Fact]
    public void Denied_open_never_attempts_write()
    {
        var api=new Api{ServiceHandle=0};
        Assert.Equal(5,ServiceConfiguration.ChangeStartType("DoSvc",4,api).Code);
        Assert.Null(api.StartType);Assert.Equal(new nint[]{1},api.Closed);
    }

    [DllImport("kernel32.dll")] private static extern uint GetOEMCP();
    [Fact]
    public void Sc_output_decodes_native_oem_cyrillic_instead_of_utf8()
    {
        Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
        var native=Encoding.GetEncoding((int)GetOEMCP());
        const string text="Отказано в доступе. Оптимизация доставки";
        // Compare only characters representable in the system OEM code page.
        var bytes=native.GetBytes(text);
        Assert.Equal(native.GetString(bytes),ProcessRunner.OutputEncodingFor(@"C:\Windows\System32\sc.exe")!.GetString(bytes));
        Assert.Equal(Encoding.UTF8.CodePage,ProcessRunner.OutputEncodingFor("powershell")!.CodePage);
    }
}
