/**
 * What it does: Renders separate scrollable charts for each raw fundamental metric with time-range tabs and CSV download.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure Recharts visual component receiving segregated `device`, `history`, and range props.
 */

import { Download } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const RANGE_OPTIONS = [
  { key: "live", label: "Live" },
  { key: "1d", label: "Last Day" },
  { key: "7d", label: "Last Week" },
  { key: "14d", label: "Last 2 Weeks" },
  { key: "30d", label: "Last Month" },
];

const CHART_PANELS = [
  {
    title: "Voltage L–N (V) — Phases L1 / L2 / L3",
    unit: "V",
    series: [
      { key: "vln1", name: "L1 (V)", color: "var(--color-device-1)" },
      { key: "vln2", name: "L2 (V)", color: "var(--color-device-2)" },
      { key: "vln3", name: "L3 (V)", color: "var(--color-status-online)" },
    ],
  },
  {
    title: "Voltage L–L (V) — Line-to-Line",
    unit: "V",
    series: [
      { key: "vll1", name: "L1–L2 (V)", color: "var(--color-device-1)" },
      { key: "vll2", name: "L2–L3 (V)", color: "var(--color-device-2)" },
      { key: "vll3", name: "L3–L1 (V)", color: "var(--color-status-online)" },
    ],
  },
  {
    title: "Phase Current (A) — L1 / L2 / L3",
    unit: "A",
    series: [
      { key: "i1", name: "L1 (A)", color: "var(--color-device-1)" },
      { key: "i2", name: "L2 (A)", color: "var(--color-device-2)" },
      { key: "i3", name: "L3 (A)", color: "var(--color-status-online)" },
    ],
  },
  {
    title: "Active Power (kW) — Total & Per-Phase",
    unit: "kW",
    series: [
      { key: "active_power_kw", name: "Total (kW)", color: "var(--color-accent)" },
      { key: "p1", name: "L1 (kW)", color: "var(--color-device-1)" },
      { key: "p2", name: "L2 (kW)", color: "var(--color-device-2)" },
      { key: "p3", name: "L3 (kW)", color: "var(--color-status-online)" },
    ],
  },
  {
    title: "Imported Energy (kWh)",
    unit: "kWh",
    series: [
      { key: "generation_kwh", name: "Energy (kWh)", color: "var(--color-accent)" },
    ],
  },
  {
    title: "Grid Frequency (Hz)",
    unit: "Hz",
    series: [
      { key: "frequency_hz", name: "Frequency (Hz)", color: "var(--color-device-1)" },
    ],
  },
  {
    title: "Power Factor (PF) — Total & Per-Phase",
    unit: "PF",
    series: [
      { key: "power_factor", name: "Total PF", color: "var(--color-accent)" },
      { key: "pf1", name: "L1 PF", color: "var(--color-device-1)" },
      { key: "pf2", name: "L2 PF", color: "var(--color-device-2)" },
      { key: "pf3", name: "L3 PF", color: "var(--color-status-online)" },
    ],
  },
];

function toChartRows(history) {
  return history.map((pt) => {
    const noReply = pt.status_flag === "no_response";
    return {
      time: pt.time,
      vln1: noReply ? null : pt.voltage_ln_v?.[0] ?? null,
      vln2: noReply ? null : pt.voltage_ln_v?.[1] ?? null,
      vln3: noReply ? null : pt.voltage_ln_v?.[2] ?? null,
      vll1: noReply ? null : pt.voltage_ll_v?.[0] ?? null,
      vll2: noReply ? null : pt.voltage_ll_v?.[1] ?? null,
      vll3: noReply ? null : pt.voltage_ll_v?.[2] ?? null,
      i1: noReply ? null : pt.phase_current_a?.[0] ?? null,
      i2: noReply ? null : pt.phase_current_a?.[1] ?? null,
      i3: noReply ? null : pt.phase_current_a?.[2] ?? null,
      active_power_kw: noReply ? null : pt.active_power_kw ?? null,
      p1: noReply ? null : pt.phase_power_kw?.[0] ?? null,
      p2: noReply ? null : pt.phase_power_kw?.[1] ?? null,
      p3: noReply ? null : pt.phase_power_kw?.[2] ?? null,
      generation_kwh: noReply ? null : pt.generation_kwh ?? null,
      frequency_hz: noReply ? null : pt.frequency_hz ?? null,
      power_factor: noReply ? null : pt.power_factor ?? null,
      pf1: noReply ? null : pt.phase_pf_iec?.[0] ?? null,
      pf2: noReply ? null : pt.phase_pf_iec?.[1] ?? null,
      pf3: noReply ? null : pt.phase_pf_iec?.[2] ?? null,
    };
  });
}

export default function LiveWaveformChart({
  device,
  history = [],
  selectedRange = "live",
  onSelectRange,
  rangeTotalCount = 0,
  isLoadingRange = false,
  onExportCsv,
}) {
  const rows = toChartRows(history);
  const activeRangeLabel =
    RANGE_OPTIONS.find((r) => r.key === selectedRange)?.label || "Live";

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h3 className="text-lg font-heading font-bold text-text-primary">
            Raw Fundamental Telemetry Charts — {device?.name}
          </h3>
          <p className="text-xs text-text-secondary">
            {isLoadingRange
              ? `Loading ${activeRangeLabel} history for ${device?.device_code}...`
              : selectedRange === "live"
                ? `Showing the last ${rows.length} live readings for `
                : `Showing ${rows.length} plotted points from ${rangeTotalCount} stored readings (${activeRangeLabel}) for `}
            {!isLoadingRange && (
              <code className="font-mono text-accent">
                {device?.device_code}
              </code>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1 gap-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSelectRange?.(opt.key)}
                className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded-lg transition-colors cursor-pointer ${
                  selectedRange === opt.key
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:border-accent text-xs font-mono font-semibold text-text-primary transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-accent" />
              CSV ({activeRangeLabel})
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {CHART_PANELS.map((panel) => (
          <article
            key={panel.title}
            className="bg-surface border border-border rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <h4 className="text-sm font-heading font-bold text-text-primary">
                {panel.title}
              </h4>
              <span className="text-[11px] font-mono text-text-secondary">
                {panel.unit}
              </span>
            </div>

            {isLoadingRange ? (
              <div className="h-56 flex items-center justify-center text-xs font-mono text-text-secondary bg-bg/60 rounded-xl border border-border">
                Loading {activeRangeLabel} data...
              </div>
            ) : rows.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs font-mono text-text-secondary bg-bg/60 rounded-xl border border-border">
                No readings stored for {device?.device_code} in {activeRangeLabel}
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="time" stroke="var(--color-text-secondary)" fontSize={10} />
                    <YAxis stroke="var(--color-text-secondary)" domain={["auto", "auto"]} fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-bg)",
                        borderColor: "var(--color-border)",
                        color: "var(--color-text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: "11px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    {panel.series.map((s) => (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.name}
                        stroke={s.color}
                        strokeWidth={2}
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
