using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using Microsoft.Win32;
using DayZTweaker.Core.Optimization;
using DayZTweaker.Optimization.Optimizations;

namespace DayZTweaker.Optimization;

public sealed record DnsConfiguration(bool Automatic, string[] Servers);
public sealed record DnsProvider(string Id, string Name, string[] Servers);
public sealed record NetworkAdapterReading(string Id, string Name, string Description, string Status,
    string[] Addresses, string[] Gateways, string[] DnsServers, DnsConfiguration? Ipv4Configuration, string? Error, bool CanRestore);
public sealed record DnsBenchmark(string Id, string Name, string[] Servers, double? MedianMs, int Successful, int Attempted);

public static class NetworkAdapterFilter
{
    private static readonly string[] Markers =
    {
        "QoS Packet Scheduler", "WFP Native MAC Layer", "WFP 802.3 MAC Layer", "LightWeight Filter", "Lightweight Filter",
        "Filter Driver", "ISATAP", "6to4", "Teredo", "Wi-Fi Direct Virtual", "Kernel Debug Network",
        "Loopback"
    };
    /// <summary>Оставляет реальные интерфейсы; отбрасывает фильтры LWF, NotPresent, туннельные служебные и скрытые адаптеры.</summary>
    public static bool IsRealAdapter(string name, string description, string status, string type, bool hasSnapshot = false)
    {
        if (hasSnapshot) return true; // адаптер со снимком DNS нужен для отката
        if (type is "Loopback" || status is "NotPresent") return false;
        foreach (var m in Markers)
            if (name.Contains(m, StringComparison.OrdinalIgnoreCase) || description.Contains(m, StringComparison.OrdinalIgnoreCase)) return false;
        // WAN Miniport скрываем только неактивные; активные PPPoE/встроенные VPN — реальные.
        if (status != "Up" && description.Contains("WAN Miniport", StringComparison.OrdinalIgnoreCase)) return false;
        // Имена вида "Подключение по локальной сети* 6" — скрытые виртуальные адаптеры (Wi-Fi Direct и т.п.).
        if (System.Text.RegularExpressions.Regex.IsMatch(name, @"\*\s*\d*\s*$")) return false;
        return true;
    }
}

public sealed class DnsConfigurationManager
{
    private readonly ISnapshotStore _store;
    private readonly Func<Guid, DnsConfiguration> _read;
    private readonly Action<Guid, DnsConfiguration> _write;
    private readonly SemaphoreSlim _gate = new(1, 1);
    public DnsConfigurationManager(ISnapshotStore store, Func<Guid, DnsConfiguration> read, Action<Guid, DnsConfiguration> write)
    { _store = store; _read = read; _write = write; }
    public static void Validate(DnsConfiguration config)
    {
        if (config.Automatic) { if (config.Servers.Length != 0) throw new InvalidDataException("Автоматический DNS не должен содержать статические адреса."); return; }
        if (config.Servers.Length is < 1 or > 8 || config.Servers.Any(x => !IPAddress.TryParse(x, out var ip) || ip.AddressFamily != AddressFamily.InterNetwork))
            throw new InvalidDataException("Некорректная конфигурация IPv4 DNS.");
    }
    private static bool Same(DnsConfiguration a, DnsConfiguration b) => a.Automatic == b.Automatic && a.Servers.SequenceEqual(b.Servers);
    public async Task ChangeAsync(Guid adapter, DnsConfiguration? requested, CancellationToken ct = default)
    {
        await _gate.WaitAsync(ct);
        try
        {
            var key = adapter.ToString("D"); DnsConfiguration desired;
            if (requested is null)
                desired = await _store.LoadAsync<DnsConfiguration>(OptimizationId.NetworkDns, key, ct) ?? throw new InvalidOperationException("Нет сохранённых исходных настроек DNS.");
            else
            {
                Validate(requested); var original = _read(adapter); Validate(original);
                await _store.SaveIfAbsentAsync(OptimizationId.NetworkDns, key, original, ct); desired = requested;
            }
            Validate(desired); ct.ThrowIfCancellationRequested(); _write(adapter, desired);
            if (!Same(_read(adapter), desired)) throw new IOException("Не удалось подтвердить настройки DNS; исходный снимок сохранён.");
            if (requested is null) await _store.DeleteAsync(OptimizationId.NetworkDns, key, ct);
        }
        finally { _gate.Release(); }
    }
}

public sealed class NetworkDiagnosticsService
{
    public static readonly IReadOnlyList<DnsProvider> Providers = new[]
    {
        new DnsProvider("cloudflare", "Cloudflare", new[]{"1.1.1.1","1.0.0.1"}),
        new DnsProvider("quad9", "Quad9", new[]{"9.9.9.9","149.112.112.112"}),
        new DnsProvider("google", "Google Public DNS", new[]{"8.8.8.8","8.8.4.4"})
    };
    private readonly ISnapshotStore _snapshots;
    private readonly DnsConfigurationManager _configuration;
    public NetworkDiagnosticsService(ISnapshotStore snapshots)
    { _snapshots = snapshots; _configuration = new(snapshots, ReadOriginal, WriteConfiguration); }
    private static NetworkInterface Adapter(Guid id) => NetworkInterface.GetAllNetworkInterfaces().FirstOrDefault(x => Guid.TryParse(x.Id, out var parsed) && parsed == id)
        ?? throw new InvalidOperationException("Сетевой адаптер больше недоступен.");
    private static DnsConfiguration ReadOriginal(Guid id)
    {
        _ = Adapter(id).GetIPProperties().GetIPv4Properties() ?? throw new InvalidOperationException("IPv4 недоступен для выбранного адаптера.");
        using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\{" + id.ToString("D") + "}")
            ?? throw new InvalidOperationException("Не удалось прочитать настройки IPv4 выбранного адаптера.");
        var raw = key.GetValue("NameServer");
        if (raw is not null && raw is not string) throw new InvalidDataException("Неподдерживаемый формат настроек DNS в реестре.");
        var addresses = (raw as string ?? "").Split(new[]{',',';',' ','\t'}, StringSplitOptions.RemoveEmptyEntries);
        var result = new DnsConfiguration(addresses.Length == 0, addresses); DnsConfigurationManager.Validate(result); return result;
    }
    private static void WriteConfiguration(Guid id, DnsConfiguration config)
    {
        DnsConfigurationManager.Validate(config);
        var adapterIndex = Adapter(id).GetIPProperties().GetIPv4Properties()?.Index ?? throw new InvalidOperationException("IPv4 недоступен для выбранного адаптера.");
        var setting = config.Automatic ? "-ResetServerAddresses" : "-ServerAddresses @(" + string.Join(",", config.Servers.Select(x => "'" + IPAddress.Parse(x) + "'")) + ")";
        // InputObject limits the operation to the IPv4 DNS client. IPv6 is untouched.
        var result = ProcessRunner.PowerShell(ProcessRunner.Execute,
            "$dns=Get-DnsClientServerAddress -InterfaceIndex " + adapterIndex + " -AddressFamily IPv4; if(!$dns){throw 'IPv4 DNS client unavailable'}; $dns | Set-DnsClientServerAddress " + setting + " -ErrorAction Stop");
        if (result.Code != 0) throw new IOException(ProcessRunner.Failure("Set IPv4 DNS", result));
    }
    public async Task<IReadOnlyList<NetworkAdapterReading>> GetAdaptersAsync()
    {
        var list = new List<NetworkAdapterReading>();
        foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (!Guid.TryParse(adapter.Id, out var id)) continue;
            var status = adapter.OperationalStatus.ToString(); var type = adapter.NetworkInterfaceType.ToString();
            var hasSnapshot = false;
            try { hasSnapshot = await _snapshots.ExistsAsync(OptimizationId.NetworkDns, id.ToString("D")); } catch { }
            if (!NetworkAdapterFilter.IsRealAdapter(adapter.Name, adapter.Description, status, type, hasSnapshot)) continue;
            try
            {
                var properties = adapter.GetIPProperties(); DnsConfiguration? config = null; string? error = null;
                try { config = ReadOriginal(id); } catch (Exception ex) { error = ex.Message; }
                list.Add(new(id.ToString("D"), adapter.Name, adapter.Description, adapter.OperationalStatus.ToString(),
                    properties.UnicastAddresses.Select(x => x.Address.ToString()).ToArray(), properties.GatewayAddresses.Select(x => x.Address.ToString()).ToArray(),
                    properties.DnsAddresses.Select(x => x.ToString()).ToArray(), config, error, hasSnapshot));
            }
            catch (Exception ex) { list.Add(new(id.ToString("D"), adapter.Name, adapter.Description, adapter.OperationalStatus.ToString(), [], [], [], null, ex.Message, hasSnapshot)); }
        }
        return list.OrderByDescending(x => x.Status == "Up").ThenBy(x => x.Name).ToArray();
    }
    public Task ApplyAsync(string adapterId, string providerId)
    {
        var provider = Providers.FirstOrDefault(x => x.Id == providerId) ?? throw new ArgumentException("Неизвестный DNS-провайдер.");
        return _configuration.ChangeAsync(Guid.Parse(adapterId), new(false, provider.Servers));
    }
    public Task RestoreAsync(string adapterId) => _configuration.ChangeAsync(Guid.Parse(adapterId), null);

    internal static bool IsDnsAnswer(byte[] packet, byte[] query) => query.Length >= 17 && packet.Length >= query.Length + 12 &&
        packet[0] == query[0] && packet[1] == query[1] && (packet[2] & 0x80) != 0 && (packet[2] & 0x7a) == 0 &&
        (packet[3] & 15) == 0 && packet[4] == 0 && packet[5] == 1 && (packet[6] != 0 || packet[7] != 0) &&
        packet.AsSpan(12, query.Length - 12).SequenceEqual(query.AsSpan(12));
    private static async Task<double?> QueryAsync(string server)
    {
        try
        {
            using var client = new UdpClient(AddressFamily.InterNetwork); client.Connect(IPAddress.Parse(server), 53);
            var query = new byte[]{0,0,1,0,0,1,0,0,0,0,0,0,7,101,120,97,109,112,108,101,3,99,111,109,0,0,1,0,1};
            RandomNumberGenerator.Fill(query.AsSpan(0, 2)); using var timeout = new CancellationTokenSource(1500);
            var watch = Stopwatch.StartNew(); await client.SendAsync(query, timeout.Token);
            var answer = await client.ReceiveAsync(timeout.Token);
            return IsDnsAnswer(answer.Buffer, query) ? watch.Elapsed.TotalMilliseconds : null;
        }
        catch { return null; }
    }
    public async Task<IReadOnlyList<DnsBenchmark>> BenchmarkAsync() => await Task.WhenAll(Providers.Select(async provider =>
    {
        var measurements = new List<double>();
        for (int i = 0; i < 3; i++) if (await QueryAsync(provider.Servers[0]) is { } value) measurements.Add(value);
        measurements.Sort();
        double? median = measurements.Count >= 2 ? measurements.Count == 2 ? measurements.Average() : measurements[1] : null;
        return new DnsBenchmark(provider.Id, provider.Name, provider.Servers, median is null ? null : Math.Round(median.Value, 1), measurements.Count, 3);
    }));
    public async Task<object> DiagnoseAsync(string adapterId)
    {
        var adapter = Adapter(Guid.Parse(adapterId)); var gateway = adapter.GetIPProperties().GatewayAddresses.FirstOrDefault(x => x.Address.AddressFamily == AddressFamily.InterNetwork)?.Address;
        long? gatewayMs = null; string? error = null;
        if (gateway is not null)
        { try { using var ping = new Ping(); var result = await ping.SendPingAsync(gateway, 1500); if (result.Status == IPStatus.Success) gatewayMs = result.RoundtripTime; else error = result.Status.ToString(); } catch (Exception ex) { error = ex.Message; } }
        return new { adapterId, status = adapter.OperationalStatus.ToString(), gateway = gateway?.ToString(), gatewayMs, error };
    }
}
