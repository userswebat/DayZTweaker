using DayZTweaker.Core;
using DayZTweaker.Optimization;
using Xunit;
namespace DayZTweaker.Tests;
public class WindowSizingAndAdapterFilterTests
{
    [Theory]
    [InlineData(1366, 728, 1229, 655, 1000, 640)]
    [InlineData(1920, 1040, 1440, 900, 1000, 640)]
    [InlineData(2560, 1400, 1440, 900, 1000, 640)]
    [InlineData(1280, 680, 1152, 640, 1000, 640)]
    public void Window_size_fits_work_area(double aw, double ah, double w, double h, double minW, double minH)
    {
        var r = WindowSizing.Calculate(aw, ah);
        Assert.Equal((w, h, minW, minH), (r.Width, r.Height, r.MinWidth, r.MinHeight));
        Assert.True(r.Width <= aw && r.Height <= ah);
    }

    [Fact]
    public void Tiny_work_area_caps_minimum()
    {
        var r = WindowSizing.Calculate(800, 600);
        Assert.Equal((800d, 600d, 800d, 600d), (r.Width, r.Height, r.MinWidth, r.MinHeight));
    }

    [Theory]
    [InlineData("Беспроводная сеть-QoS Packet Scheduler-0000", "Intel(R) Wi-Fi 6 AX200 160MHz-QoS Packet Scheduler-0000", "Up", "Wireless80211")]
    [InlineData("Беспроводная сеть-WFP Native MAC Layer LightWeight Filter-0000", "Intel(R) Wi-Fi 6 AX200-WFP Native MAC Layer LightWeight Filter-0000", "Up", "Wireless80211")]
    [InlineData("Беспроводная сеть-WireSock VPN Client Filter Driver-0000", "Intel(R) Wi-Fi 6 AX200-WireSock VPN Client Filter Driver-0000", "Up", "Wireless80211")]
    [InlineData("6to4 Adapter", "Microsoft 6to4 Adapter", "NotPresent", "Tunnel")]
    [InlineData("Подключение по локальной сети* 6", "Microsoft Wi-Fi Direct Virtual Adapter #3", "Down", "Wireless80211")]
    [InlineData("Local Area Connection* 6", "Some Adapter", "Down", "Wireless80211")]
    [InlineData("Isatap", "Microsoft ISATAP Adapter", "Down", "Tunnel")]
    [InlineData("Подключение по локальной сети* 2", "WAN Miniport (IP)", "Down", "Ppp")]
    [InlineData("Loopback", "Software Loopback Interface 1", "Up", "Loopback")]
    public void Service_adapters_are_hidden(string name, string desc, string status, string type)
        => Assert.False(NetworkAdapterFilter.IsRealAdapter(name, desc, status, type));

    [Theory]
    [InlineData(1000, 640)]
    [InlineData(1001, 641)]
    [InlineData(999, 639)]
    [InlineData(1000, 500)]
    [InlineData(500, 900)]
    [InlineData(1366.5, 727.5)]
    [InlineData(7680, 4320)]
    public void Window_size_invariants(double aw, double ah)
    {
        var r = WindowSizing.Calculate(aw, ah);
        var mw = Math.Max(0, aw); var mh = Math.Max(0, ah);
        Assert.True(r.MinWidth <= r.Width && r.Width <= mw);
        Assert.True(r.MinHeight <= r.Height && r.Height <= mh);
        Assert.True(r.Width <= WindowSizing.DefaultWidth && r.Height <= WindowSizing.DefaultHeight);
        Assert.True(r.MinWidth <= WindowSizing.MinWidthLimit && r.MinHeight <= WindowSizing.MinHeightLimit);
    }

    [Fact]
    public void Exact_minimum_work_area_gives_minimum_window()
    {
        var r = WindowSizing.Calculate(1000, 640);
        Assert.Equal((1000d, 640d, 1000d, 640d), (r.Width, r.Height, r.MinWidth, r.MinHeight));
    }

    [Theory]
    [InlineData("Ethernet 2", "TAP-Windows Adapter V9", "Up", "Ethernet")]
    [InlineData("OpenVPN TAP", "TAP-Windows Adapter V9", "Down", "Ethernet")]
    [InlineData("Bluetooth Network Connection", "Bluetooth Device (Personal Area Network)", "Down", "Ethernet")]
    [InlineData("Ethernet", "Realtek PCIe GbE Family Controller", "Down", "Ethernet")]
    [InlineData("Wi-Fi", "Intel(R) Wi-Fi 6 AX200 160MHz", "Down", "Wireless80211")]
    [InlineData("Подключение по локальной сети", "Realtek PCIe GbE Family Controller", "Up", "Ethernet")]
    [InlineData("Ethernet", "", "Up", "Ethernet")]
    public void Real_adapters_extra_are_kept(string name, string desc, string status, string type)
        => Assert.True(NetworkAdapterFilter.IsRealAdapter(name, desc, status, type));

    [Theory]
    [InlineData("Ethernet 4", "Microsoft Kernel Debug Network Adapter", "Up", "Ethernet")]
    [InlineData("Teredo Tunneling Pseudo-Interface", "Teredo Tunneling Pseudo-Interface", "Up", "Tunnel")]
    [InlineData("Ethernet", "Realtek-WFP 802.3 MAC Layer LightWeight Filter-0000", "Up", "Ethernet")]
    [InlineData("Local Area Connection* 12", "Microsoft Wi-Fi Direct Virtual Adapter", "Up", "Wireless80211")]
    public void Service_adapters_extra_are_hidden(string name, string desc, string status, string type)
        => Assert.False(NetworkAdapterFilter.IsRealAdapter(name, desc, status, type));

    [Theory]
    [InlineData("Ethernet", "Realtek PCIe GbE Family Controller", "Up", "Ethernet")]
    [InlineData("Беспроводная сеть", "Intel(R) Wi-Fi 6 AX200 160MHz", "Up", "Wireless80211")]
    [InlineData("Ethernet 2", "Realtek PCIe GbE Family Controller", "Down", "Ethernet")]
    [InlineData("Ethernet 3", "WAN Miniport (PPPOE)", "Up", "Ppp")]
    [InlineData("OpenVPN", "TAP-Windows Adapter V9", "Up", "Ethernet")]
    [InlineData("OpenVPN Data Channel Offload", "OpenVPN Data Channel Offload", "Up", "Ethernet")]
    [InlineData("WireGuard", "WireGuard Tunnel", "Up", "Tunnel")]
    [InlineData("vEthernet (Default Switch)", "Hyper-V Virtual Ethernet Adapter", "Up", "Ethernet")]
    public void Real_adapters_are_kept(string name, string desc, string status, string type)
        => Assert.True(NetworkAdapterFilter.IsRealAdapter(name, desc, status, type));

    [Theory]
    [InlineData("Loopback", "Software Loopback Interface 1", "Up", "Loopback")]
    [InlineData("Подключение по локальной сети* 2", "WAN Miniport (IP)", "Down", "Ppp")]
    public void Snapshot_overrides_loopback_and_wan_miniport_down(string n, string d, string st, string t)
        => Assert.True(NetworkAdapterFilter.IsRealAdapter(n, d, st, t, hasSnapshot: true));

    [Fact]
    public void Adapter_with_dns_snapshot_is_kept()
        => Assert.True(NetworkAdapterFilter.IsRealAdapter("Беспроводная сеть-QoS Packet Scheduler-0000", "x", "NotPresent", "Tunnel", hasSnapshot: true));

    [Theory]
    [InlineData(double.NaN, 1000)]
    [InlineData(1000, double.PositiveInfinity)]
    [InlineData(0, 1000)]
    [InlineData(1000, -5)]
    public void Invalid_work_area_falls_back_to_defaults(double w, double h)
    {
        var r = WindowSizing.Calculate(w, h);
        Assert.Equal((1440d, 900d, 1000d, 640d), (r.Width, r.Height, r.MinWidth, r.MinHeight));
    }
}
