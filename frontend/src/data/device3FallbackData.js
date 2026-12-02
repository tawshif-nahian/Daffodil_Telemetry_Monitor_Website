/**
 * What it does: Stores metadata, baseline snapshot, and initial 20-point history for Device 3 (`DIU-DEV-03`).
 * Who uses it: Imported by `frontend/src/services/diuTelemetryService.js` and `useDiuTelemetry.js`.
 * What it talks to: Pure static fallback module (does not talk to any backend or database).
 */

export const DEVICE_3_META = {
  id: 3,
  device_code: "DIU-DEV-03",
  name: "Device 3 — IPSM Lab",
  location: "IPSM Lab, DIU",
  meter_type: "Smart Energy Analyzer (3-Phase / Lab Feeder)",
  rated_capacity_kw: 20.0,
  nominal_voltage_v: 230.0,
  mqtt_topic: "diu/energy/device3/telemetry",
  seriesColorVar: "var(--color-device-3)",
  status: "ONLINE",
};

export function createDevice3Reading(offsetStep = 0) {
  const wave = Math.sin(offsetStep / 2.6);
  const voltage = Number((230.2 + wave * 1.1).toFixed(2));
  const current = Number((18.4 + Math.cos(offsetStep / 2.4) * 1.1).toFixed(2));
  const pf = Number((0.98 + wave * 0.004).toFixed(3));
  const activePowerKw = Number(((voltage * current * pf) / 1000).toFixed(3));

  return {
    device_code: DEVICE_3_META.device_code,
    voltage_v: voltage,
    current_a: current,
    active_power_kw: activePowerKw,
    generation_kwh: Number((96.4 + offsetStep * 0.009).toFixed(3)),
    power_factor: pf,
    frequency_hz: Number((50.0 + wave * 0.02).toFixed(3)),
    temperature_c: Number((33.8 + wave * 0.3).toFixed(2)),
    timestamp: new Date().toISOString(),
  };
}

export const DEVICE_3_INITIAL_HISTORY = Array.from({ length: 20 }, (_, i) => {
  const reading = createDevice3Reading(i);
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
