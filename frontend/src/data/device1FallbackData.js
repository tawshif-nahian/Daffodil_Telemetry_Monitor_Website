/**
 * What it does: Stores metadata, baseline snapshot, and initial 20-point history for Device 1 (`DIU-DEV-01`).
 * Who uses it: Imported by `frontend/src/services/diuTelemetryService.js`.
 * What it talks to: Pure static fallback module (does not talk to any backend or database).
 */

export const DEVICE_1_META = {
  id: 1,
  device_code: "DIU-DEV-01",
  name: "Device 1 — Yunus Khan Scholar Garden",
  location: "Yunus Khan Scholar Garden, DIU",
  meter_type: "Smart Energy Analyzer (3-Phase / Solar Feeder)",
  rated_capacity_kw: 25.0,
  nominal_voltage_v: 230.0,
  mqtt_topic: "diu/energy/device1/telemetry",
  seriesColorVar: "var(--color-device-1)",
  status: "ONLINE",
};

export function createDevice1Reading(offsetStep = 0) {
  const wave = Math.sin(offsetStep / 2.5);
  const voltage = Number((231.4 + wave * 1.2).toFixed(2));
  const current = Number((42.8 + Math.cos(offsetStep / 3) * 1.4).toFixed(2));
  const pf = Number((0.98 + wave * 0.005).toFixed(3));
  const activePowerKw = Number(((voltage * current * pf) / 1000).toFixed(3));

  return {
    device_code: DEVICE_1_META.device_code,
    voltage_v: voltage,
    current_a: current,
    active_power_kw: activePowerKw,
    generation_kwh: Number((184.6 + offsetStep * 0.015).toFixed(3)),
    power_factor: pf,
    frequency_hz: Number((50.01 + wave * 0.02).toFixed(3)),
    temperature_c: Number((36.5 + wave * 0.4).toFixed(2)),
    timestamp: new Date().toISOString(),
  };
}

export const DEVICE_1_INITIAL_HISTORY = Array.from({ length: 20 }, (_, i) => {
  const reading = createDevice1Reading(i);
  const ts = new Date(Date.now() - (19 - i) * 3000);
  return {
    ...reading,
    time: ts.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };
});
