// Compiles only when the (out-of-solution, untracked) installer project is
// present on disk; the test project defines HAS_INSTALLER in that case.
#if HAS_INSTALLER
using System.Text;
using DTweaker.Setup.Core;
using Xunit;

namespace DayZTweaker.Tests;

public sealed class SetupWizardTests
{
    [Fact]
    public void Agreement_and_valid_directory_are_required_before_installation()
    {
        var wizard=new SetupWizardState();
        wizard.Next();Assert.Equal(SetupStage.License,wizard.Stage);
        Assert.False(wizard.CanNext);Assert.Throws<InvalidOperationException>(()=>wizard.Next());
        wizard.AcceptedLicense=true;wizard.Next();Assert.Equal(SetupStage.Location,wizard.Stage);
        Assert.False(wizard.CanNext);wizard.TargetIsValid=true;wizard.Next();wizard.Next();
        Assert.Equal(SetupStage.Ready,wizard.Stage);
        wizard.AcceptedLicense=false;Assert.Throws<InvalidOperationException>(()=>wizard.BeginInstall());
        wizard.AcceptedLicense=true;wizard.BeginInstall();
        Assert.False(wizard.CanBack);Assert.Throws<InvalidOperationException>(()=>wizard.BeginInstall());
        wizard.Complete();Assert.Equal(SetupStage.Complete,wizard.Stage);
    }

    [Fact]
    public void Failure_returns_to_review_without_claiming_success()
    {
        var w=new SetupWizardState{AcceptedLicense=true,TargetIsValid=true};
        for(int i=0;i<4;i++)w.Next();
        w.BeginInstall();w.InstallFailed();Assert.Equal(SetupStage.Ready,w.Stage);
        Assert.True(w.CanBack);w.Back();Assert.Equal(SetupStage.Tasks,w.Stage);
    }

    [Fact]
    public void Autostart_quotes_paths_and_requests_elevation_only_when_user_runs_it()
    {
        var exe=Path.Combine(Path.GetTempPath(),"O'Brien & Test","DayZTweaker.exe");
        var command=InstallerAutostart.BuildCommand(exe);
        var script=Encoding.Unicode.GetString(Convert.FromBase64String(command.Split(' ')[^1]));
        Assert.Contains("O''Brien & Test",script);Assert.Contains("-Verb RunAs",script);
        Assert.Contains("-NoProfile",command);Assert.DoesNotContain("ExecutionPolicy",command);
        Assert.True(InstallerAutostart.IsOwned(command,exe));
        Assert.True(InstallerAutostart.IsOwned('"'+exe+'"',exe));
        Assert.False(InstallerAutostart.IsOwned("\"C:\\Other\\DayZTweaker.exe\"",exe));
    }
}

#endif
