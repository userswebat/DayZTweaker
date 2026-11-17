using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32.SafeHandles;

namespace DayZTweaker.Optimization;

internal sealed class WindowsMemoryCleanupNative : IMemoryCleanupNative
{
    public int CurrentProcessId => Environment.ProcessId;
    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length, Load;
        public ulong TotalPhysical, AvailablePhysical, TotalPageFile, AvailablePageFile, TotalVirtual, AvailableVirtual, AvailableExtendedVirtual;
    }
    [StructLayout(LayoutKind.Sequential)] private struct Luid { public uint Low; public int High; }
    [StructLayout(LayoutKind.Sequential)] private struct TokenPrivileges { public uint Count; public Luid Luid; public uint Attributes; }
    private static void Check(bool success) { if (!success) throw new Win32Exception(Marshal.GetLastWin32Error()); }

    public ulong AvailableBytes()
    {
        var memory = new MemoryStatus { Length = (uint)Marshal.SizeOf<MemoryStatus>() };
        Check(GlobalMemoryStatusEx(ref memory)); return memory.AvailablePhysical;
    }

    public IDisposable EnablePrivileges()
    {
        using var identity = WindowsIdentity.GetCurrent();
        if (!new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator))
            throw new UnauthorizedAccessException("Memory cleanup requires administrator rights.");
        Check(OpenProcessToken(GetCurrentProcess(), 0x20 | 0x8, out var token));
        var scope = new PrivilegeScope(token);
        try
        {
            scope.Enable("SeProfileSingleProcessPrivilege"); scope.Enable("SeIncreaseQuotaPrivilege"); return scope;
        }
        catch { scope.Dispose(); throw; }
    }

    private sealed class PrivilegeScope(SafeAccessTokenHandle token) : IDisposable
    {
        private readonly List<TokenPrivileges> _previous = [];
        public void Enable(string name)
        {
            Check(LookupPrivilegeValue(null, name, out var luid));
            var next = new TokenPrivileges { Count = 1, Luid = luid, Attributes = 2 };
            Check(AdjustTokenPrivileges(token, false, ref next, (uint)Marshal.SizeOf<TokenPrivileges>(), out var previous, out _));
            var error = Marshal.GetLastWin32Error();
            if (error != 0) throw new Win32Exception(error, $"Privilege {name} is unavailable (Win32 {error}).");
            _previous.Add(previous);
        }
        public void Dispose()
        {
            var errors = new List<Exception>();
            try
            {
                foreach (var saved in _previous.AsEnumerable().Reverse())
                {
                    var restore = saved;
                    try { Check(RestoreTokenPrivileges(token, false, ref restore, 0, IntPtr.Zero, IntPtr.Zero)); }
                    catch (Exception ex) { errors.Add(ex); }
                }
            }
            finally { token.Dispose(); }
            if (errors.Count != 0) throw new AggregateException("Could not restore process privileges.", errors);
        }
    }

    public void PurgeStandbyList()
    {
        int command = 4; // SystemMemoryListInformation / MemoryPurgeStandbyList (phnt).
        int status = NtSetSystemInformation(80, ref command, sizeof(int));
        if (status != 0) throw new Win32Exception((int)RtlNtStatusToDosError(status), $"NtSetSystemInformation: NTSTATUS 0x{status:X8}.");
    }
    public void PurgeFileCache() => Check(SetSystemFileCacheSize(nuint.MaxValue, nuint.MaxValue, 0));

    public IEnumerable<MemoryProcess> EnumerateProcesses()
    {
        var processes = Process.GetProcesses();
        try
        {
            foreach (var process in processes)
            {
                string name;
                try { name = process.ProcessName; } catch { name = ""; }
                yield return new(process.Id, name);
            }
        }
        finally { foreach (var process in processes) process.Dispose(); }
    }

    public void Trim(MemoryProcess process)
    {
        // Revalidate on the very handle passed to EmptyWorkingSet (PID reuse cannot bypass protection).
        using var handle = OpenProcess(0x1000 | 0x100, false, process.Id); // QUERY_LIMITED_INFORMATION | SET_QUOTA
        if (handle.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error());
        Check(IsProcessCritical(handle, out var critical));
        if (critical) throw new UnauthorizedAccessException("critical-process");
        Check(ProcessIdToSessionId((uint)process.Id, out var session));
        Check(ProcessIdToSessionId((uint)CurrentProcessId, out var ownSession));
        if (session == 0 || session != ownSession) throw new UnauthorizedAccessException("not-current-user-session");
        var image = new System.Text.StringBuilder(32768); uint length = (uint)image.Capacity;
        Check(QueryFullProcessImageName(handle, 0, image, ref length));
        string path = image.ToString();
        string windows = Path.TrimEndingDirectorySeparator(Environment.GetFolderPath(Environment.SpecialFolder.Windows)) + Path.DirectorySeparatorChar;
        if (!MemoryCleanupService.CanTrim(new(process.Id, Path.GetFileName(path)), CurrentProcessId) || path.StartsWith(windows, StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("system-or-protected-process");
        Check(OpenProcessToken(handle.DangerousGetHandle(), 0x8, out var token));
        using (token)
        {
            _ = GetTokenInformation(token, 1, IntPtr.Zero, 0, out var size);
            if (size == 0) throw new Win32Exception(Marshal.GetLastWin32Error());
            var buffer = Marshal.AllocHGlobal((int)size);
            try
            {
                Check(GetTokenInformation(token, 1, buffer, size, out _));
                var user = new SecurityIdentifier(Marshal.ReadIntPtr(buffer));
                using var current = WindowsIdentity.GetCurrent();
                if (current.User is null || !user.Equals(current.User)) throw new UnauthorizedAccessException("not-current-user-process");
            }
            finally { Marshal.FreeHGlobal(buffer); }
        }
        Check(EmptyWorkingSet(handle));
    }

    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool GlobalMemoryStatusEx(ref MemoryStatus memory);
    [DllImport("kernel32.dll")] private static extern IntPtr GetCurrentProcess();
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool OpenProcessToken(IntPtr process, uint access, out SafeAccessTokenHandle token);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern bool LookupPrivilegeValue(string? system, string name, out Luid luid);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool AdjustTokenPrivileges(SafeAccessTokenHandle token, bool disableAll, ref TokenPrivileges next, uint size, out TokenPrivileges previous, out uint returned);
    [DllImport("advapi32.dll", EntryPoint = "AdjustTokenPrivileges", SetLastError = true)] private static extern bool RestoreTokenPrivileges(SafeAccessTokenHandle token, bool disableAll, ref TokenPrivileges next, uint size, IntPtr previous, IntPtr returned);
    [DllImport("ntdll.dll")] private static extern int NtSetSystemInformation(int informationClass, ref int information, int length);
    [DllImport("ntdll.dll")] private static extern uint RtlNtStatusToDosError(int status);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool SetSystemFileCacheSize(nuint minimum, nuint maximum, uint flags);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern SafeProcessHandle OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool IsProcessCritical(SafeProcessHandle process, out bool critical);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool ProcessIdToSessionId(uint pid, out uint session);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern bool QueryFullProcessImageName(SafeProcessHandle process, uint flags, System.Text.StringBuilder image, ref uint size);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool GetTokenInformation(SafeAccessTokenHandle token, int type, IntPtr buffer, uint size, out uint needed);
    [DllImport("psapi.dll", SetLastError = true)] private static extern bool EmptyWorkingSet(SafeProcessHandle process);
}
