using System.Text.Json;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization.Monitoring;

public sealed class HardwareAnalysisService
{
    private readonly WindowsCommand _run;
    public HardwareAnalysisService() : this((file, args) => ProcessRunner.Run(file, args, 45000, ProcessRunner.OutputEncodingFor(file))) { }
    internal HardwareAnalysisService(WindowsCommand run) => _run = run;

    // Fixed read-only probes. A failed probe stays unknown and cannot imply a recommendation.
    internal const string Script = """
        $result = [ordered]@{}
        function Probe($name, [scriptblock]$read) {
          try { $result[$name] = @{ok=$true; value=(& $read)} }
          catch { $result[$name] = @{ok=$false; error=$_.Exception.Message; value=$null} }
        }
        Probe 'bios' { Get-CimInstance Win32_BIOS | Select-Object Manufacturer,SMBIOSBIOSVersion,@{n='ReleaseDate';e={if ($_.ReleaseDate) {$_.ReleaseDate.ToString('yyyy-MM-dd')}}} }
        Probe 'board' { Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer,Product,Version }
        Probe 'firmware' { (Get-ComputerInfo -Property BiosFirmwareType).BiosFirmwareType.ToString() }
        Probe 'cpu' { @(Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors,VirtualizationFirmwareEnabled) }
        Probe 'gpu' { @(Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,DriverDate) }
        Probe 'ram' { @(Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,PartNumber,Capacity,Speed,ConfiguredClockSpeed) }
        Probe 'disks' { @(Get-PhysicalDisk | Select-Object FriendlyName,@{n='MediaType';e={$_.MediaType.ToString()}},Size,@{n='HealthStatus';e={$_.HealthStatus.ToString()}}) }
        Probe 'volumes' { @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID,Size,FreeSpace) }
        Probe 'secureBoot' { Confirm-SecureBootUEFI }
        Probe 'tpm' { Get-Tpm | Select-Object TpmPresent,TpmReady,TpmEnabled }
        Probe 'smb1' { (Get-WindowsOptionalFeature -Online -FeatureName SMB1Protocol).State.ToString() }
        Probe 'trim' { $text = (& fsutil.exe behavior query DisableDeleteNotify 2>&1 | Out-String); if ($LASTEXITCODE -ne 0) {throw $text}; $match=[regex]::Match($text,'NTFS\s+DisableDeleteNotify\s*=\s*([01])'); if (!$match.Success) {throw 'NTFS TRIM status could not be parsed'}; [int]$match.Groups[1].Value }
        Probe 'networkPower' { @(Get-NetAdapterPowerManagement | Select-Object Name,@{n='AllowComputerToTurnOffDevice';e={$_.AllowComputerToTurnOffDevice.ToString()}},@{n='SelectiveSuspend';e={$_.SelectiveSuspend.ToString()}}) }
        Probe 'windows' { Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber }
        $result | ConvertTo-Json -Depth 7 -Compress
        """;

    public object Read()
    {
        var result = ProcessRunner.PowerShell(_run, Script);
        if (result.Code != 0) throw new InvalidOperationException(ProcessRunner.Failure("Hardware analysis", result));
        using var json = JsonDocument.Parse(result.Out);
        if (json.RootElement.ValueKind != JsonValueKind.Object) throw new InvalidDataException("Invalid hardware report.");
        return new { capturedAt = DateTimeOffset.UtcNow, probes = json.RootElement.Clone() };
    }
}
