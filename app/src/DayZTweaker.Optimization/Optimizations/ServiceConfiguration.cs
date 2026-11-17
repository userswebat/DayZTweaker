using System.ComponentModel;
using System.Runtime.InteropServices;

namespace DayZTweaker.Optimization.Optimizations;

internal interface IServiceConfigurationApi
{
    int LastError { get; }
    nint OpenManager();
    nint OpenService(nint manager, string name);
    bool ChangeStartType(nint service, int startType);
    void Close(nint handle);
}

internal static class ServiceConfiguration
{
    // Change only the startup type. sc.exe config also attempts to update the
    // optional delayed-autostart flag, which is unnecessary for this optimization.
    internal static (int Code, string Out, string Err) ChangeStartType(
        string service, int startType, IServiceConfigurationApi? api = null)
    {
        if (startType is < 0 or > 4) throw new ArgumentOutOfRangeException(nameof(startType));
        api ??= new NativeApi();
        var manager = api.OpenManager();
        if (manager == 0) return Failure(api.LastError);
        nint handle = 0;
        try
        {
            handle = api.OpenService(manager, service);
            if (handle == 0) return Failure(api.LastError);
            return api.ChangeStartType(handle, startType) ? (0, "", "") : Failure(api.LastError);
        }
        finally
        {
            if (handle != 0) api.Close(handle);
            api.Close(manager);
        }
    }

    private static (int, string, string) Failure(int error) => (error, "", new Win32Exception(error).Message);

    private sealed class NativeApi : IServiceConfigurationApi
    {
        public int LastError => Marshal.GetLastWin32Error();
        public nint OpenManager() => OpenSCManagerW(null, null, 0x0001 /* SC_MANAGER_CONNECT */);
        public nint OpenService(nint manager, string name) => OpenServiceW(manager, name, 0x0002 /* SERVICE_CHANGE_CONFIG */);
        public bool ChangeStartType(nint service, int startType) => ChangeServiceConfigW(service,
            uint.MaxValue /* SERVICE_NO_CHANGE */, (uint)startType, uint.MaxValue,
            null, null, 0, null, null, null, null);
        public void Close(nint handle) => CloseServiceHandle(handle);
    }

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
    private static extern nint OpenSCManagerW(string? machineName, string? databaseName, uint access);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
    private static extern nint OpenServiceW(nint manager, string serviceName, uint access);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool ChangeServiceConfigW(nint service, uint serviceType, uint startType, uint errorControl,
        string? binaryPath, string? loadOrderGroup, nint tagId, string? dependencies,
        string? serviceStartName, string? password, string? displayName);
    [DllImport("advapi32.dll", ExactSpelling = true, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseServiceHandle(nint handle);
}
