using DayZTweaker.Services;
using Xunit;
namespace DayZTweaker.Tests;
public sealed class CleanupReviewTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "dt_review_" + Guid.NewGuid().ToString("N"));
    private DateTimeOffset _now = DateTimeOffset.UtcNow;
    private string File(string name, int size, bool old = true)
    {
        Directory.CreateDirectory(_root); var path = Path.Combine(_root, name); System.IO.File.WriteAllBytes(path, new byte[size]);
        if (old) System.IO.File.SetLastWriteTimeUtc(path, _now.AddHours(-2).UtcDateTime); return path;
    }
    private CleanupReviewService Service() => new(new[]{new CleanupCategory("temp", new[]{new CleanupLocation(_root)})}, () => _now, TimeSpan.FromHours(1));
    [Fact]
    public void Preview_counts_root_files_but_protects_recent_files()
    {
        File("old.tmp", 20); File("recent.tmp", 30, false); var preview = Service().Preview();
        Assert.Equal(20, preview.Items.Single().Bytes); Assert.Equal(30, preview.Items.Single().RecentBytes); Assert.Equal(1, preview.Items.Single().FileCount);
    }
    [Fact]
    public void Execution_deletes_only_reviewed_unchanged_files_once()
    {
        var old = File("old.tmp", 20); var changed = File("changed.tmp", 10); var service = Service(); var preview = service.Preview();
        System.IO.File.WriteAllBytes(changed, new byte[50]); var added = File("new-after-preview.tmp", 15);
        var result = service.Execute(preview.Token, new[]{"temp"}); Assert.Equal(20, result.DeletedBytes); Assert.Equal(1, result.DeletedFiles); Assert.Equal(1, result.SkippedFiles);
        Assert.False(System.IO.File.Exists(old)); Assert.True(System.IO.File.Exists(changed)); Assert.True(System.IO.File.Exists(added));
        Assert.Throws<InvalidOperationException>(() => service.Execute(preview.Token, new[]{"temp"}));
    }
    [Fact]
    public void Expired_or_unknown_selection_never_deletes()
    {
        var path = File("old.tmp", 10); var service = Service(); var preview = service.Preview();
        Assert.Throws<ArgumentException>(() => service.Execute(preview.Token, new[]{"downloads"}));
        _now = _now.AddMinutes(11); Assert.Throws<InvalidOperationException>(() => service.Execute(preview.Token, new[]{"temp"}));
        Assert.True(System.IO.File.Exists(path));
    }
    public void Dispose() { if (Directory.Exists(_root)) Directory.Delete(_root, true); }
}
