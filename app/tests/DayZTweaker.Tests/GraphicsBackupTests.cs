using DayZTweaker.Profile.Graphics;
using Xunit;

namespace DayZTweaker.Tests;
public sealed class GraphicsBackupTests
{
    [Fact]
    public void Rapid_writes_keep_each_original_version()
    {
        var root = Path.Combine(Path.GetTempPath(), "dz-graphics-tests-" + Guid.NewGuid());
        Directory.CreateDirectory(root);
        try
        {
            var settings = Path.Combine(root, "settings.DayZProfile"); var cfg = Path.Combine(root, "DayZ.cfg");
            File.WriteAllText(settings, "viewDistance=1600;"); File.WriteAllText(cfg, "WindowWidth=1920;\nWindowHeight=1080;");
            var backup = Path.Combine(root, "backups");
            for (int i = 0; i < 5; i++) new GraphicsSettingsService().Write(settings, cfg, [("viewDistance", SettingFile.Settings, 1700 + i)], backup);
            var files = Directory.GetFiles(backup, "settings.*.bak");
            Assert.Equal(5, files.Length);
            Assert.Contains(files, path => File.ReadAllText(path).Contains("viewDistance=1600;"));
        }
        finally { Directory.Delete(root, true); }
    }

    [Fact]
    public void Failed_second_file_write_does_not_leave_first_file_changed()
    {
        var root=Path.Combine(Path.GetTempPath(),"dz-graphics-tests-"+Guid.NewGuid());Directory.CreateDirectory(root);
        try
        {
            var settings=Path.Combine(root,"settings.DayZProfile");var cfg=Path.Combine(root,"DayZ.cfg");
            File.WriteAllText(settings,"viewDistance=1600;");File.WriteAllText(cfg,"VSync=1;");
            using(var locked=new FileStream(cfg,FileMode.Open,FileAccess.Read,FileShare.Read))
            {
                var error=Record.Exception(()=>new GraphicsSettingsService().Write(settings,cfg,
                    [("viewDistance",SettingFile.Settings,1700),("VSync",SettingFile.Cfg,0)],Path.Combine(root,"backups")));
                Assert.True(error is IOException or UnauthorizedAccessException);
            }
            Assert.Equal("viewDistance=1600;",File.ReadAllText(settings));Assert.Equal("VSync=1;",File.ReadAllText(cfg));
        }
        finally{Directory.Delete(root,true);}
    }
}
