/**
 * What it does: Stores metadata, baseline snapshot, and initial 20-point history for Device 2 (`DIU-DEV-02`).
 * Who uses it: Imported by `frontend/src/services/diuTelemetryService.js`.
 * What it talks to: Pure static fallback module (does not talk to any backend or database).
 */

export const DEVICE_2_META = {
  id: 2,
  device_code: "DIU-DEV-02",
  name: "Device 2 — Gymnasium",
  location: "Gymnasium, DIU",
  meter_type: "Smart Sub-Metering Node",
  rated_capacity_kw: 20.0,
  nominal_voltage_v: 230.0,
  mqtt_topic: "diu/energy/device2/telemetry",
  seriesColorVar: "var(--color-device-2)",
  status: "ONLINE",
};

export function createDevice2Reading(offsetStep = 0) {
  const wave = Math.cos(offsetStep / 2.8);
  const voltage = Number((229.8 + wave * 1.1).toFixed(2));
  const current = Number((31.5 + Math.sin(offsetStep / 2.2) * 1.3).toFixed(2));
  const pf = Number((0.97 + wave * 0.006).toFixed(3));
  const activePowerKw = Number(((voltage * current * pf) / 1000).toFixed(3));

  return {
    device_code: DEVICE_2_META.device_code,
    voltage_v: voltage,
    current_a: current,
    active_power_kw: activePowerKw,
    generation_kwh: Number((142.3 + offsetStep * 0.011).toFixed(3)),
    power_factor: pf,
    frequency_hz: Number((50.0 + wave * 0.02).toFixed(3)),
    temperature_c: Number((34.8 + wave * 0.3).toFixed(2)),
    timestamp: new Date().toISOString(),
  };
}

export const DEVICE_2_INITIAL_HISTORY = Array.from({ length: 20 }, (_, i) => {
  const reading = createDevice2Reading(i);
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
