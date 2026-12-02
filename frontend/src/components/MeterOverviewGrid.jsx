/**
 * What it does: Displays the 4 raw meter fundamentals (Total Power, Imported Energy, Power Factor, Frequency) with zero averages.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving the selected `device` and `reading` props.
 */

import { Zap, BatteryCharging, Percent, Radio } from "lucide-react";

export default function MeterOverviewGrid({ device, reading }) {
  const isNoResponse = !reading || reading.status_flag === "no_response";
  const pfMissing =
    reading?.status_flag === "partial" &&
    reading?.quality?.power_factor_ok === false;

  const fmt = (val, decimals, unit) => {
    if (isNoResponse || val === null || val === undefined) return "—";
    return `${Number(val).toFixed(decimals)} ${unit}`;
  };

  const cards = [
    {
      label: "Total Active Power",
      value: fmt(reading?.active_power_kw, 3, "kW"),
      sub: isNoResponse
        ? "Waiting for meter RS-485 reply"
        : `Rated capacity: ${device?.rated_capacity_kw ?? 25} kW`,
      icon: Zap,
      highlight: true,
    },
    {
      label: "Imported Energy",
      value: fmt(reading?.generation_kwh, 3, "kWh"),
      sub: isNoResponse
        ? "Waiting for meter RS-485 reply"
        : "Raw meter import_energy_kwh",
      icon: BatteryCharging,
      highlight: false,
    },
    {
      label: "Total Power Factor",
      value: pfMissing ? "—" : fmt(reading?.power_factor, 3, "PF"),
      sub: isNoResponse
        ? "Waiting for meter RS-485 reply"
        : pfMissing
          ? "Meter PF unavailable (no load)"
          : "Raw meter total_pf_iec",
      icon: Percent,
      highlight: false,
    },
    {
      label: "Grid Frequency",
      value: fmt(reading?.frequency_hz, 3, "Hz"),
      sub: isNoResponse
        ? "Waiting for meter RS-485 reply"
        : "Raw meter frequency_hz",
      icon: Radio,
      highlight: false,
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`bg-surface rounded-2xl p-5 border space-y-2 ${
              card.highlight ? "border-accent" : "border-border"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-text-secondary">
                {card.label}
              </span>
              <Icon className="h-4 w-4 text-accent shrink-0" />
            </div>
            <p
              className={`text-2xl sm:text-3xl font-mono font-bold ${
                card.highlight ? "text-accent" : "text-text-primary"
              }`}
            >
              {card.value}
            </p>
            <p className="text-xs text-text-secondary">{card.sub}</p>
          </div>
        );
      })}
    </section>
  );
}
