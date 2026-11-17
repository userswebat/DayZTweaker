using DayZTweaker.Core.Localization;
using DayZTweaker.Services;
using System.Windows;
using System.Windows.Threading;
using DayZTweaker.Core.Logging;

namespace DayZTweaker.App;

public partial class App : System.Windows.Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        AppLanguage.Current = new AppSettingsService().Get(AppLanguage.SettingsKey) ?? "ru";
        base.OnStartup(e);

        // UI-thread exceptions: log a crash report, tell the user, and keep running.
        DispatcherUnhandledException += OnDispatcherUnhandledException;

        // Non-UI / terminating exceptions: best-effort log before the process dies.
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
            Log.Crash("Необработанное исключение приложения",
                args.ExceptionObject as Exception,
                args.IsTerminating ? "Процесс завершается." : null);

        // Faulted tasks whose exception was never observed.
        System.Threading.Tasks.TaskScheduler.UnobservedTaskException += (_, args) =>
        {
            Log.Crash("Необработанное исключение в фоновой задаче", args.Exception);
            args.SetObserved();
        };
    }

    private void OnDispatcherUnhandledException(object sender, DispatcherUnhandledExceptionEventArgs e)
    {
        var path = Log.Crash("Необработанное исключение в интерфейсе", e.Exception);
        e.Handled = true;

        var where = string.IsNullOrEmpty(path) ? AppLanguage.Text("error.folder") : path;
        MessageBox.Show(
            string.Format(AppLanguage.Text("error.report"), where),
            "DayZ Tweaker",
            MessageBoxButton.OK,
            MessageBoxImage.Warning);
    }
}
