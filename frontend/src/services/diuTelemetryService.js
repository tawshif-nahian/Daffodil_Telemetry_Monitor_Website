/**
 * What it does: Loads segregated per-device metadata and telemetry from the VPS SQLite API or Supabase, falling back offline.
 * Who uses it: Imported only by `frontend/src/hooks/useDiuTelemetry.js`.
 * What it talks to: Calls `ENV.VPS_API_URL` endpoints, `supabaseClient.js`, or reads `device1FallbackData.js` and `device2FallbackData.js`.
 */

import { supabase } from "./supabaseClient";
import {
  ENV,
  IS_SUPABASE_CONFIGURED,
  IS_VPS_API_CONFIGURED,
} from "../config/env";
import {
  DEVICE_1_META,
  DEVICE_1_INITIAL_HISTORY,
} from "../data/device1FallbackData";
import {
  DEVICE_2_META,
  DEVICE_2_INITIAL_HISTORY,
} from "../data/device2FallbackData";
import {
  DEVICE_3_META,
  DEVICE_3_INITIAL_HISTORY,
} from "../data/device3FallbackData";

const FALLBACK_DEVICES = [DEVICE_1_META, DEVICE_2_META, DEVICE_3_META];
const SERIES_COLOR_VARS = [
  "var(--color-device-1)",
  "var(--color-device-2)",
  "var(--color-device-3)",
];
const lastSeenIdByDevice = {};

function formatPoint(row, rangeKey = "live") {
  const dt = new Date(row.timestamp);
  const timeText =
    rangeKey === "7d" || rangeKey === "14d" || rangeKey === "30d"
      ? dt.toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : dt.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

  return {
    ...row,
    voltage_v: Number(row.voltage_v),
    current_a: Number(row.current_a),
    active_power_kw: Number(row.active_power_kw),
    generation_kwh: Number(row.generation_kwh),
    power_factor: Number(row.power_factor ?? 0.98),
    frequency_hz: Number(row.frequency_hz ?? 50.0),
    temperature_c:
      row.temperature_c !== null && row.temperature_c !== undefined
        ? Number(row.temperature_c)
        : null,
    status_flag: row.status_flag ?? null,
    hardware_device_id: row.hardware_device_id ?? null,
    meter_model: row.meter_model ?? null,
    sample_id: row.sample_id ?? null,
    voltage_ll_v: Array.isArray(row.voltage_ll_v) ? row.voltage_ll_v : null,
    voltage_ln_v: Array.isArray(row.voltage_ln_v) ? row.voltage_ln_v : null,
    phase_current_a: Array.isArray(row.phase_current_a)
      ? row.phase_current_a
      : null,
    phase_power_kw: Array.isArray(row.phase_power_kw)
      ? row.phase_power_kw
      : null,
    phase_pf_iec: Array.isArray(row.phase_pf_iec) ? row.phase_pf_iec : null,
    quality: row.quality ?? null,
    protocol: row.protocol ?? null,
    meter_slave_id: row.meter_slave_id ?? null,
    ct_primary_a: row.ct_primary_a ?? null,
    ct_secondary_a: row.ct_secondary_a ?? null,
    uptime_ms: row.uptime_ms ?? null,
    timestamp_synced: row.timestamp_synced ?? null,
    time: timeText,
  };
}

export function getInitialFallbackBundle() {
  const d1Latest = DEVICE_1_INITIAL_HISTORY[DEVICE_1_INITIAL_HISTORY.length - 1];
  const d2Latest = DEVICE_2_INITIAL_HISTORY[DEVICE_2_INITIAL_HISTORY.length - 1];
  const d3Latest = DEVICE_3_INITIAL_HISTORY[DEVICE_3_INITIAL_HISTORY.length - 1];
  return {
    isLiveDbConnected: false,
    dataSource: "preview",
    devices: FALLBACK_DEVICES,
    latestReadings: {
      [DEVICE_1_META.device_code]: d1Latest,
      [DEVICE_2_META.device_code]: d2Latest,
      [DEVICE_3_META.device_code]: d3Latest,
    },
    historyByDevice: {
      [DEVICE_1_META.device_code]: DEVICE_1_INITIAL_HISTORY,
      [DEVICE_2_META.device_code]: DEVICE_2_INITIAL_HISTORY,
      [DEVICE_3_META.device_code]: DEVICE_3_INITIAL_HISTORY,
    },
    packetCountsByDevice: {
      [DEVICE_1_META.device_code]: 0,
      [DEVICE_2_META.device_code]: 0,
      [DEVICE_3_META.device_code]: 0,
    },
  };
}

async function fetchFromVpsApi() {
  const response = await fetch(`${ENV.VPS_API_URL}/api/telemetry/initial`, {
    cache: "no-store",
  });
  if (!response.ok) {
    return getInitialFallbackBundle();
  }

  const data = await response.json();
  const rawDevices =
    Array.isArray(data.devices) && data.devices.length > 0
      ? data.devices
      : FALLBACK_DEVICES;

  const devices = rawDevices.map((d, idx) => ({
    ...FALLBACK_DEVICES[idx],
    ...d,
    seriesColorVar: SERIES_COLOR_VARS[idx] || "var(--color-device-1)",
  }));

  const latestReadings = {};
  const historyByDevice = {};
  const packetCountsByDevice = {};

  devices.forEach((dev) => {
    const code = dev.device_code;
    const rawRows = data.historyByDevice?.[code] || [];
    const ordered = rawRows.map(formatPoint);
    historyByDevice[code] = ordered;
    const latest = ordered.length > 0 ? ordered[ordered.length - 1] : null;
    latestReadings[code] = latest;
    if (latest?.id != null) {
      lastSeenIdByDevice[code] = latest.id;
    }
    packetCountsByDevice[code] = Number(
      data.packetCountsByDevice?.[code] ?? ordered.length
    );
  });

  return {
    isLiveDbConnected: true,
    dataSource: "vps",
    devices,
    latestReadings,
    historyByDevice,
    packetCountsByDevice,
  };
}

export async function fetchInitialDiuTelemetry() {
  if (IS_VPS_API_CONFIGURED) {
    try {
      return await fetchFromVpsApi();
    } catch {
      return getInitialFallbackBundle();
    }
  }

  if (!IS_SUPABASE_CONFIGURED || !supabase) {
    return getInitialFallbackBundle();
  }

  try {
    const { data: deviceRows, error: devErr } = await supabase
      .from("diu_devices")
      .select("*")
      .order("id", { ascending: true });

    if (devErr || !deviceRows || deviceRows.length === 0) {
      return getInitialFallbackBundle();
    }

    const devices = deviceRows.map((d, idx) => ({
      ...FALLBACK_DEVICES[idx],
      ...d,
      seriesColorVar: SERIES_COLOR_VARS[idx] || "var(--color-device-1)",
    }));

    const latestReadings = {};
    const historyByDevice = {};
    const packetCountsByDevice = {};

    await Promise.all(
      devices.map(async (dev) => {
        const { data: rows } = await supabase
          .from("diu_device_telemetry")
          .select("*")
          .eq("device_code", dev.device_code)
          .order("timestamp", { ascending: false })
          .limit(20);

        const ordered = (rows || []).reverse().map(formatPoint);
        historyByDevice[dev.device_code] = ordered;
        latestReadings[dev.device_code] =
          ordered.length > 0 ? ordered[ordered.length - 1] : null;
        packetCountsByDevice[dev.device_code] = ordered.length;
      })
    );

    return {
      isLiveDbConnected: true,
      dataSource: "supabase",
      devices,
      latestReadings,
      historyByDevice,
      packetCountsByDevice,
    };
  } catch {
    return getInitialFallbackBundle();
  }
}

export async function fetchDeviceHistoryRange(deviceCode, rangeKey) {
  if (IS_VPS_API_CONFIGURED) {
    try {
      const url = `${ENV.VPS_API_URL}/api/telemetry/history?device_code=${encodeURIComponent(
        deviceCode
      )}&range=${encodeURIComponent(rangeKey)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return { points: [], totalInRange: 0 };
      const data = await res.json();
      const points = (data.points || []).map((r) => formatPoint(r, rangeKey));
      return {
        points,
        totalInRange: Number(data.totalInRange ?? points.length),
      };
    } catch {
      return { points: [], totalInRange: 0 };
    }
  }

  if (IS_SUPABASE_CONFIGURED && supabase) {
    const daysMap = { "1d": 1, "7d": 7, "14d": 14, "30d": 30 };
    const days = daysMap[rangeKey] || 1;
    const cutoffIso = new Date(Date.now() - days * 86400 * 1000).toISOString();
    const { data: rows } = await supabase
      .from("diu_device_telemetry")
      .select("*")
      .eq("device_code", deviceCode)
      .gte("timestamp", cutoffIso)
      .order("timestamp", { ascending: true })
      .limit(200);
    const points = (rows || []).map((r) => formatPoint(r, rangeKey));
    return { points, totalInRange: points.length };
  }

  return { points: [], totalInRange: 0 };
}

export function getCsvExportUrl(deviceCode, rangeKey = "live") {
  if (!IS_VPS_API_CONFIGURED) return null;
  const params = new URLSearchParams();
  if (deviceCode) params.set("device_code", deviceCode);
  if (rangeKey && rangeKey !== "live") params.set("range", rangeKey);
  const query = params.toString() ? `?${params.toString()}` : "";
  return `${ENV.VPS_API_URL}/api/telemetry/export${query}`;
}

export function subscribeToDiuTelemetry(onNewRow) {
  if (IS_VPS_API_CONFIGURED) {
    const deliverIfNew = (point, devicePacketCount) => {
      const code = point?.device_code;
      if (!code) return;
      const prevId = lastSeenIdByDevice[code];
      if (
        point.id != null &&
        prevId != null &&
        Number(point.id) <= Number(prevId)
      ) {
        return;
      }
      if (point.id != null) {
        lastSeenIdByDevice[code] = point.id;
      }
      onNewRow(point, devicePacketCount);
    };

    const source = new EventSource(`${ENV.VPS_API_URL}/api/telemetry/stream`);
    source.addEventListener("telemetry", (event) => {
      try {
        const parsed = JSON.parse(event.data);
        deliverIfNew(formatPoint(parsed), parsed.devicePacketCount);
      } catch {
        // Ignore malformed SSE packets
      }
    });

    // Fallback 5-second sync in case mobile/proxy connections buffer or pause SSE
    const pollTimer = setInterval(async () => {
      try {
        const res = await fetch(`${ENV.VPS_API_URL}/api/telemetry/initial`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const latestMap = data.latestReadings || {};
        Object.entries(latestMap).forEach(([code, rawRow]) => {
          if (rawRow) {
            deliverIfNew(
              formatPoint(rawRow),
              data.packetCountsByDevice?.[code]
            );
          }
        });
      } catch {
        // Ignore transient network errors
      }
    }, 5000);

    return () => {
      source.close();
      clearInterval(pollTimer);
    };
  }

  if (!IS_SUPABASE_CONFIGURED || !supabase) {
    return () => {};
  }

  const channel = supabase
    .channel("diu-live-telemetry")
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "diu_device_telemetry",
      },
      (payload) => {
        if (payload?.new) {
          onNewRow(formatPoint(payload.new));
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
