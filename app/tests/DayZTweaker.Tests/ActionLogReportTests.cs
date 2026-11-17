using DayZTweaker.Services;
using Xunit;

namespace DayZTweaker.Tests;

public class ActionLogReportTests
{
    [Fact]
    public void FormatReport_has_header_summary_and_translated_rows()
    {
        var entries = new List<ActionLogEntry>
        {
            new("2026-10-24T15:12:33.000Z", "tweak", "apply", "Игровой режим Windows", "ok", null),
            new("2026-10-24T15:12:34.000Z", "tweak", "apply", "Алгоритм Нейгла", "fail", "Требуются права администратора"),
            new("2026-10-24T15:10:00.000Z", "restore", "create-point", "точка восстановления Windows", "ok", null),
        };

        var text = ActionLogService.FormatReport(entries);

        Assert.Contains("DayZ Tweaker — отчёт о действиях", text);
        Assert.Contains("Всего записей: 3  (успешно: 2, с ошибками: 1)", text);
        Assert.Contains("Твик · Игровой режим Windows — применено", text);
        Assert.Contains("[СБОЙ]", text);
        Assert.Contains("Подробно: Требуются права администратора", text);
        Assert.Contains("создана точка восстановления", text);
    }

    [Fact]
    public void FormatReport_handles_empty_log()
    {
        var text = ActionLogService.FormatReport(new List<ActionLogEntry>());
        Assert.Contains("Всего записей: 0", text);
        Assert.Contains("Записей пока нет", text);
    }
}
