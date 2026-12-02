/**
 * What it does: Renders the public landing page with strictly segregated Device 1 and Device 2 views and scrollable raw charts.
 * Who uses it: Rendered by `frontend/src/App.jsx`.
 * What it talks to: Calls `useDiuTelemetry` hook (`Page -> Hook -> Service -> VPS/Supabase`) and child components.
 */

import { Download } from "lucide-react";
import { useDiuTelemetry } from "../hooks/useDiuTelemetry";
import { getCsvExportUrl } from "../services/diuTelemetryService";
import Header from "../components/Header";
import TelemetryStatusBar from "../components/TelemetryStatusBar";
import MeterOverviewGrid from "../components/MeterOverviewGrid";
import ThreePhaseBreakdown from "../components/ThreePhaseBreakdown";
import LiveWaveformChart from "../components/LiveWaveformChart";
import Footer from "../components/Footer";

const RANGE_LABELS = {
  live: "All",
  "1d": "Last Day",
  "7d": "Last Week",
  "14d": "Last 2 Weeks",
  "30d": "Last Month",
};

export default function LandingPage() {
  const {
    isLiveDbConnected,
    dataSource,
    devices,
    latestReadings,
    historyByDevice,
    packetCountByDevice,
    isReceivingLiveByDevice,
    justReceivedByDevice,
    selectedDeviceCode,
    setSelectedDeviceCode,
    selectedRange,
    setSelectedRange,
    rangeHistory,
    rangeTotalCount,
    isLoadingRange,
  } = useDiuTelemetry();

  const activeDevice =
    devices.find((d) => d.device_code === selectedDeviceCode) || devices[0];
  const activeCode = activeDevice?.device_code || "DIU-DEV-01";
  const activeReading = latestReadings[activeCode] || null;
  const activeHistory = historyByDevice[activeCode] || [];
  const chartHistory =
    !isLiveDbConnected || selectedRange === "live"
      ? activeHistory
      : rangeHistory;
  const effectiveRangeTotal = !isLiveDbConnected
    ? activeHistory.length
    : rangeTotalCount;
  const activePacketCount = packetCountByDevice[activeCode] || 0;
  const activeIsLive = Boolean(isReceivingLiveByDevice[activeCode]);
  const activeJustReceived = Boolean(justReceivedByDevice[activeCode]);
  const activeFreq =
    activeReading && activeReading.status_flag !== "no_response"
      ? activeReading.frequency_hz
      : null;

  function handleExportCsv() {
    const fileTag =
      selectedRange === "live" ? "all" : `last_${selectedRange}`;
    const serverUrl = getCsvExportUrl(activeCode, selectedRange);
    if (serverUrl) {
      const link = document.createElement("a");
      link.href = serverUrl;
      link.download = `${activeCode}_${fileTag}_telemetry.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const headers = [
      "timestamp",
      "device_code",
      "active_power_kw",
      "generation_kwh",
      "voltage_v",
      "current_a",
      "power_factor",
      "frequency_hz",
    ];
    const rows = chartHistory.map((pt) =>
      [
        pt.timestamp,
        pt.device_code,
        pt.active_power_kw,
        pt.generation_kwh,
        pt.voltage_v,
        pt.current_a,
        pt.power_factor,
        pt.frequency_hz,
      ].join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeCode}_telemetry.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-bg text-text-primary font-sans flex flex-col">
      <Header
        freqHz={activeFreq}
        isLiveDbConnected={isLiveDbConnected}
        dataSource={dataSource}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Compact Hero Header + Segregated Device Tabs */}
        <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono uppercase tracking-widest text-accent block">
              LIVE ELECTRICAL HARDWARE TELEMETRY • 3-PHASE SMART METER
            </span>
            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-text-primary">
              {activeDevice?.name || "Campus Energy Monitor"}
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary max-w-2xl">
              {activeDevice?.location} •{" "}
              {activeReading?.meter_model || activeDevice?.meter_type}
              {!isLiveDbConnected &&
                " — Running in local 3-second preview mode until VPS API or database keys are added."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto shrink-0">
            <div className="inline-flex rounded-xl border border-border bg-surface p-1 gap-1">
              {devices.map((dev) => {
                const devIsLive = Boolean(
                  isReceivingLiveByDevice[dev.device_code]
                );
                const isSelected = activeCode === dev.device_code;
                return (
                  <button
                    key={dev.device_code}
                    type="button"
                    onClick={() => setSelectedDeviceCode(dev.device_code)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono font-semibold rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-accent text-white"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        devIsLive ? "bg-status-online" : "bg-status-warning"
                      }`}
                    />
                    {dev.device_code}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border bg-surface hover:border-accent text-xs font-mono font-semibold text-text-primary transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-accent" />
              Export CSV ({RANGE_LABELS[selectedRange] || "All"})
            </button>
          </div>
        </section>

        {/* 1. Segregated Live Hardware Confirmation Banner */}
        <TelemetryStatusBar
          device={activeDevice}
          isLiveDbConnected={isLiveDbConnected}
          dataSource={dataSource}
          packetCount={activePacketCount}
          lastPacket={activeReading}
          isReceivingLive={activeIsLive}
          justReceived={activeJustReceived}
        />

        {/* 2. 4 Raw Fundamental Meter Totals (No Averages) */}
        <MeterOverviewGrid device={activeDevice} reading={activeReading} />

        {/* 3. 3-Phase L1/L2/L3 Breakdown + Gateway Diagnostics */}
        <ThreePhaseBreakdown device={activeDevice} reading={activeReading} />

        {/* 4. Scrollable Raw Fundamental Charts + History Range Selector */}
        <LiveWaveformChart
          device={activeDevice}
          history={chartHistory}
          selectedRange={selectedRange}
          onSelectRange={setSelectedRange}
          rangeTotalCount={effectiveRangeTotal}
          isLoadingRange={isLoadingRange}
          onExportCsv={handleExportCsv}
        />
      </main>

      <Footer isLiveDbConnected={isLiveDbConnected} dataSource={dataSource} />
    </div>
  );
}
