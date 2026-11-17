using System.Globalization;
using System.Text;

namespace DayZTweaker.Optimization.Optimizations;

public sealed record RestorePointInfo(int Sequence, string Description, DateTime When);

public static class SystemRestorePoint
{
    public const string Tag = "DayZTweaker";

    /// <summary>All Windows restore points on the system, newest first.</summary>
    public static IReadOnlyList<RestorePointInfo> List()
    {
        // Single-quoted format string avoids quote nesting; UTF-8 keeps Cyrillic descriptions readable.
        var (code, outp) = RunPsUtf8(
            "Get-ComputerRestorePoint | Sort-Object SequenceNumber -Descending | ForEach-Object { " +
            "'{0}|{1}|{2}' -f $_.SequenceNumber,$_.Description," +
            "([Management.ManagementDateTimeConverter]::ToDateTime($_.CreationTime).ToString('o')) }");
        if (code != 0) return Array.Empty<RestorePointInfo>();

        var list = new List<RestorePointInfo>();
        foreach (var line in outp.Replace("\r", "").Split('\n'))
        {
            var parts = line.Split('|');
            if (parts.Length >= 3
                && int.TryParse(parts[0].Trim(), out var seq)
                && DateTime.TryParse(parts[^1].Trim(), null, DateTimeStyles.RoundtripKind, out var when))
            {
                var desc = string.Join("|", parts[1..^1]).Trim();
                list.Add(new RestorePointInfo(seq, desc, when));
            }
        }
        return list;
    }

    private static (int Code, string Out) RunPsUtf8(string script)
    {
        var (code, o, _) = ProcessRunner.Run("powershell",
            "-NoProfile -NonInteractive -Command \"[Console]::OutputEncoding=[Text.Encoding]::UTF8; " + script + "\"",
            60000, Encoding.UTF8);
        return (code, o);
    }

    public static bool ExistsForApp()
    {
        var (code, outp, _) = ProcessRunner.Run("powershell",
            "-NoProfile -NonInteractive -Command \"@(Get-ComputerRestorePoint | " +
            $"Where-Object {{ $_.Description -like '*{Tag}*' }}).Count\"",
            60000);
        return code == 0
            && int.TryParse(outp.Trim(), out var n)
            && n > 0;
    }

    /// <summary>
    /// Creation time of the most recent DayZTweaker restore point, read from Windows,
    /// or null if none is found / the query fails.
    /// </summary>
    public static DateTime? LastCreated()
    {
        var (code, outp, _) = ProcessRunner.Run("powershell",
            "-NoProfile -NonInteractive -Command \"$p=Get-ComputerRestorePoint | " +
            $"Where-Object {{ $_.Description -like '*{Tag}*' }} | " +
            "Sort-Object CreationTime -Descending | Select-Object -First 1; " +
            "if($p){ [Management.ManagementDateTimeConverter]::ToDateTime($p.CreationTime).ToString('o') }\"",
            60000);
        if (code != 0) return null;
        return DateTime.TryParse(outp.Trim(), null,
            System.Globalization.DateTimeStyles.RoundtripKind, out var dt) ? dt : null;
    }

    public static (bool Ok, bool Created, string Message) EnsureCreated(string description)
    {
        if (ExistsForApp())
            return (true, false, "Точка восстановления уже создана ранее — повторная не требуется.");

        var (ok, msg) = Create(description);
        return (ok, ok, msg);
    }

    public static (bool Ok, string Message) Create(string description)
    {
        ProcessRunner.Run("reg",
            @"add ""HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore"" /v SystemRestorePointCreationFrequency /t REG_DWORD /d 0 /f");

        var safe = description.Replace("'", " ").Replace("\"", " ");
        var (code, _, err) = ProcessRunner.Run("powershell",
            $"-NoProfile -NonInteractive -Command \"Checkpoint-Computer -Description '{safe}' -RestorePointType MODIFY_SETTINGS\"",
            60000);

        if (code == 0)
            return (true, "Точка восстановления создана.");
        return (false, string.IsNullOrWhiteSpace(err)
            ? "Не удалось создать точку восстановления (возможно, защита системы отключена)."
            : err.Trim());
    }
}
