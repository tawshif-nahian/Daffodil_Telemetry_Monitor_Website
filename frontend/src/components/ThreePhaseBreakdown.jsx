/**
 * What it does: Displays the 3-phase L1/L2/L3 electrical table alongside gateway diagnostics and register quality pills.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving `device` and `reading` props from `useDiuTelemetry`.
 */

import { Cpu, Activity, Clock } from "lucide-react";

const QUALITY_PILLS = [
  { key: "voltage_ll_ok", label: "V-LL" },
  { key: "voltage_ln_ok", label: "V-LN" },
  { key: "current_ok", label: "I" },
  { key: "power_ok", label: "kW" },
  { key: "power_factor_ok", label: "PF" },
  { key: "frequency_ok", label: "Hz" },
  { key: "kwh_ok", label: "kWh" },
];

function formatCell(arr, idx, decimals, unit) {
  if (!Array.isArray(arr) || arr[idx] === null || arr[idx] === undefined) {
    return "—";
  }
  return `${Number(arr[idx]).toFixed(decimals)} ${unit}`;
}

function formatUptime(ms) {
  if (ms === null || ms === undefined) return "—";
  const totalSec = Math.floor(Number(ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default function ThreePhaseBreakdown({ device, reading }) {
  const isNoResponse = reading?.status_flag === "no_response";
  const quality = reading?.quality || {};

  const phaseRows = [
    {
      label: "Voltage L–N",
      arr: isNoResponse ? null : reading?.voltage_ln_v,
      dec: 1,
      unit: "V",
    },
    {
      label: "Voltage L–L",
      arr: isNoResponse ? null : reading?.voltage_ll_v,
      dec: 1,
      unit: "V",
    },
    {
      label: "Phase Current",
      arr: isNoResponse ? null : reading?.phase_current_a,
      dec: 2,
      unit: "A",
    },
    {
      label: "Phase Power",
      arr: isNoResponse ? null : reading?.phase_power_kw,
      dec: 2,
      unit: "kW",
    },
    {
      label: "Power Factor",
      arr: isNoResponse ? null : reading?.phase_pf_iec,
      dec: 2,
      unit: "PF",
    },
  ];

  const ctText =
    reading?.ct_primary_a && reading?.ct_secondary_a
      ? `${reading.ct_primary_a} / ${reading.ct_secondary_a} A`
      : "—";

  const protoText = reading?.protocol
    ? `${reading.protocol}${reading.meter_slave_id ? ` • Slave ${reading.meter_slave_id}` : ""}`
    : "—";

  const diagnostics = [
    { label: "Hardware ID", value: reading?.hardware_device_id || "—" },
    {
      label: "Meter Model",
      value: reading?.meter_model || device?.meter_type || "—",
    },
    { label: "Protocol", value: protoText },
    { label: "CT Ratio", value: ctText },
    { label: "MQTT Topic", value: device?.mqtt_topic || "—" },
    { label: "Sample ID", value: reading?.sample_id || "—" },
    { label: "Uptime", value: formatUptime(reading?.uptime_ms) },
    {
      label: "NTP Clock",
      value:
        reading?.timestamp_synced === true
          ? "Synced"
          : reading?.timestamp_synced === false
            ? "Unsynced"
            : "—",
    },
  ];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left 7 Cols: 3-Phase Breakdown Table */}
      <div className="lg:col-span-7 bg-surface border border-border rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-heading font-bold text-text-primary flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" />
              3-Phase Breakdown (L1 / L2 / L3)
            </h3>
            <p className="text-xs text-text-secondary">
              Per-phase voltage, current, active power, and IEC power factor
            </p>
          </div>
          <span className="text-[11px] font-mono text-text-secondary">
            {device?.device_code}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border text-[11px] font-mono uppercase tracking-wider text-text-secondary">
                <th className="py-2.5 pr-3">Parameter</th>
                <th className="py-2.5 px-3">Phase L1</th>
                <th className="py-2.5 px-3">Phase L2</th>
                <th className="py-2.5 pl-3">Phase L3</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 text-xs sm:text-sm font-mono">
              {phaseRows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 pr-3 font-sans font-medium text-text-secondary">
                    {row.label}
                  </td>
                  <td className="py-3 px-3 font-semibold text-text-primary">
                    {formatCell(row.arr, 0, row.dec, row.unit)}
                  </td>
                  <td className="py-3 px-3 font-semibold text-text-primary">
                    {formatCell(row.arr, 1, row.dec, row.unit)}
                  </td>
                  <td className="py-3 pl-3 font-semibold text-text-primary">
                    {formatCell(row.arr, 2, row.dec, row.unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right 5 Cols: Gateway & Meter Diagnostics */}
      <div className="lg:col-span-5 bg-surface border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-base sm:text-lg font-heading font-bold text-text-primary flex items-center gap-2">
            <Cpu className="h-4 w-4 text-accent" />
            Gateway &amp; Meter Diagnostics
          </h3>
          {reading?.time && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-text-secondary">
              <Clock className="h-3 w-3 text-accent" />
              {reading.time}
            </span>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {diagnostics.map((item) => (
            <div
              key={item.label}
              className="bg-bg border border-border rounded-xl px-3 py-2"
            >
              <dt className="text-[10px] font-mono uppercase tracking-wider text-text-secondary">
                {item.label}
              </dt>
              <dd className="font-mono font-semibold text-text-primary mt-0.5 truncate">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        {/* Register Quality Pills */}
        <div className="pt-1 space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-text-secondary block">
            Modbus Register Quality
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUALITY_PILLS.map((pill) => {
              const ok = quality[pill.key] === true;
              return (
                <span
                  key={pill.key}
                  className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                    ok
                      ? "bg-status-online/15 text-status-online border-status-online/35"
                      : "bg-status-warning/10 text-status-warning border-status-warning/35"
                  }`}
                >
                  {pill.label}: {ok ? "OK" : "NO"}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
