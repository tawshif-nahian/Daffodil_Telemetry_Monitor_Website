/**
 * What it does: Renders a single hardware telemetry card (Device 1 or Device 2) with Voltage, Amps, Power, Generation, PF, Hz, and Temp.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving `device`, `reading`, and chart focus state from props.
 */

import { Cpu, MapPin, LineChart } from "lucide-react";

export default function DeviceTelemetryCard({
  device,
  reading,
  isSelected,
  onSelectForChart,
}) {
  const voltage = Number(reading?.voltage_v ?? 0).toFixed(2);
  const current = Number(reading?.current_a ?? 0).toFixed(2);
  const powerKw = Number(reading?.active_power_kw ?? 0).toFixed(3);
  const generationKwh = Number(reading?.generation_kwh ?? 0).toFixed(2);
  const powerFactor = Number(reading?.power_factor ?? 0.98).toFixed(3);
  const freqHz = Number(reading?.frequency_hz ?? 50.0).toFixed(2);
  const tempC =
    reading?.temperature_c !== null && reading?.temperature_c !== undefined
      ? `${Number(reading.temperature_c).toFixed(1)} °C`
      : "—";

  const metrics = [
    { label: "Voltage (V)", value: `${voltage} V` },
    { label: "Current (Amps)", value: `${current} A` },
    { label: "Active Power", value: `${powerKw} kW`, highlight: true },
    { label: "Generation / Energy", value: `${generationKwh} kWh` },
    { label: "Power Factor", value: `${powerFactor} PF` },
    { label: "Freq & Sensor Temp", value: `${freqHz} Hz • ${tempC}` },
  ];

  const isDev1 = device.device_code === "DIU-DEV-01";

  return (
    <article
      className={`bg-surface rounded-2xl p-6 border transition-colors space-y-5 ${
        isSelected ? "border-accent" : "border-border"
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-text-secondary">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isDev1 ? "bg-device-1" : "bg-device-2"
              }`}
            />
            <span>{device.device_code}</span>
            <span>•</span>
            <span>{device.rated_capacity_kw} kW Max</span>
          </div>

          <h2 className="text-lg sm:text-xl font-heading font-bold text-text-primary">
            {device.name}
          </h2>

          <p className="text-xs text-text-secondary flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-accent shrink-0" />
            <span>
              {device.location} • {device.meter_type}
            </span>
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase px-3 py-1 rounded-full border bg-status-online/15 text-status-online border-status-online/35">
          <span className="h-2 w-2 rounded-full bg-status-online" />
          Online
        </span>
      </div>

      {/* 6 Electrical Parameters Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`bg-bg rounded-xl p-3.5 border ${
              m.highlight ? "border-accent" : "border-border"
            }`}
          >
            <span className="text-[10px] font-mono uppercase tracking-wider text-text-secondary block">
              {m.label}
            </span>
            <span
              className={`text-sm sm:text-base font-mono font-bold mt-1.5 block ${
                m.highlight ? "text-accent" : "text-text-primary"
              }`}
            >
              {m.value}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom MQTT Topic & Chart Focus Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
        <span className="font-mono text-[11px] text-text-secondary flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-accent shrink-0" />
          Topic: <code className="text-text-primary">{device.mqtt_topic}</code>
        </span>

        <button
          type="button"
          onClick={() => onSelectForChart(device.device_code)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            isSelected
              ? "bg-accent text-white"
              : "bg-bg border border-border hover:border-accent text-text-primary"
          }`}
        >
          <LineChart className="h-3.5 w-3.5" />
          {isSelected ? "Plotted Below" : "Plot Waveform"}
        </button>
      </div>
    </article>
  );
}
