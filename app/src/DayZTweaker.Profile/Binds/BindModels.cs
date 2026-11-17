namespace DayZTweaker.Profile.Binds;

public sealed record BindButton(
    string Code,
    string? Event,
    BindDevice Device);

public enum BindDevice { Keyboard, Mouse, Gamepad, TrackIR, Other }

public sealed record BindAction(
    string Id,
    IReadOnlyList<BindButton> Buttons);

public sealed record BindPreset(
    string SourceFile,
    IReadOnlyList<BindAction> Actions)
{
    public BindAction? Find(string id) =>
        Actions.FirstOrDefault(a => a.Id.Equals(id, StringComparison.OrdinalIgnoreCase));
}
