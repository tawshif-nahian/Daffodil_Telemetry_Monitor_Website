/**
 * What it does: Displays 4 combined campus-wide electrical KPI cards summing Device 1 and Device 2 readings.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving `fleetTotals` from `useDiuTelemetry`.
 */

import { Activity, BatteryCharging, Gauge, Zap } from "lucide-react";

export default function FleetSummaryBanner({ fleetTotals }) {
  const cards = [
    {
      label: "Combined Active Power",
      value: `${fleetTotals.totalPowerKw} kW`,
      sub: "Live rate across Device 1 + Device 2",
      icon: Zap,
      highlight: true,
    },
    {
      label: "Cumulative Generation",
      value: `${fleetTotals.totalGenerationKwh} kWh`,
      sub: "Total metered energy recorded",
      icon: BatteryCharging,
      highlight: false,
    },
    {
      label: "Average Bus Voltage",
      value: `${fleetTotals.avgVoltageV} V`,
      sub: "Nominal single-phase reference: 230.0 V",
      icon: Gauge,
      highlight: false,
    },
    {
      label: "Total Current Draw",
      value: `${fleetTotals.totalCurrentA} A`,
      sub: "Combined Amperage across both feeders",
      icon: Activity,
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
            className={`bg-surface rounded-2xl p-5 border ${
              card.highlight ? "border-accent" : "border-border"
            } space-y-2`}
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
