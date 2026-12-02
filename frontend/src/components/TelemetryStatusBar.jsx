/**
 * What it does: Displays a per-device live confirmation banner that turns green only while that device receives live MQTT packets.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving segregated per-device props from `useDiuTelemetry`.
 */

import { CheckCircle2, Radio, AlertTriangle } from "lucide-react";

export default function TelemetryStatusBar({
  device,
  isLiveDbConnected = false,
  dataSource = "preview",
  packetCount = 0,
  lastPacket = null,
  isReceivingLive = false,
  justReceived = false,
}) {
  const deviceCode = device?.device_code || "DIU-DEV-01";
  const topic = device?.mqtt_topic || "diu/energy/device1/telemetry";

  if (isLiveDbConnected && isReceivingLive && lastPacket) {
    const statusFlag = lastPacket.status_flag || "ok";
    const isNoResponse = statusFlag === "no_response";
    const isPartial = statusFlag === "partial";
    const pfMissing = isPartial && lastPacket.quality?.power_factor_ok === false;

    const hwId = lastPacket.hardware_device_id;
    const meterModel = lastPacket.meter_model;
    const sampleId = lastPacket.sample_id;

    const headline = isNoResponse
      ? "Live Hardware Message Confirmed (ESP32 Online — Waiting for Meter Reply)"
      : isPartial
        ? "Live Hardware Message Confirmed (Partial Meter Read)"
        : "Live Hardware Message Confirmed";

    return (
      <section className="rounded-2xl border border-status-online/40 bg-status-online/10 px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-status-online shrink-0 mt-0.5 sm:mt-0" />

          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-heading font-bold text-text-primary">
                {headline}
              </p>
              {justReceived && (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-status-online text-white animate-pulse">
                  NEW MESSAGE RECEIVED
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-text-secondary">
              Device packets:{" "}
              <strong className="text-text-primary">{packetCount}</strong>
              {" • "}Device:{" "}
              <strong className="text-text-primary">{deviceCode}</strong>
              {(hwId || meterModel) && (
                <>
                  {" • "}Hardware:{" "}
                  <strong className="text-text-primary">
                    {hwId || "node"}
                    {meterModel ? ` (${meterModel})` : ""}
                  </strong>
                </>
              )}
              {sampleId && (
                <>
                  {" • "}Sample:{" "}
                  <strong className="text-text-primary">{sampleId}</strong>
                </>
              )}
              {" • "}Last received:{" "}
              <strong className="text-text-primary">{lastPacket.time}</strong>
            </p>
          </div>
        </div>

        {isNoResponse ? (
          <div className="text-xs font-mono font-semibold text-status-warning bg-bg/80 border border-status-warning/35 rounded-xl px-3.5 py-2 shrink-0">
            Modbus: No Reply
          </div>
        ) : (
          <div className="text-xs font-mono font-semibold text-status-online bg-bg/80 border border-status-online/30 rounded-xl px-3.5 py-2 shrink-0">
            {lastPacket.active_power_kw} kW • {lastPacket.generation_kwh} kWh •{" "}
            {lastPacket.frequency_hz} Hz • {lastPacket.power_factor} PF
            {pfMissing ? " (PF N/A)" : ""}
          </div>
        )}
      </section>
    );
  }

  if (isLiveDbConnected) {
    const hwLabel = lastPacket?.hardware_device_id
      ? ` (${lastPacket.hardware_device_id})`
      : "";

    return (
      <section className="rounded-2xl border border-status-warning/40 bg-status-warning/10 px-5 py-4 flex items-start sm:items-center gap-3">
        <Radio className="h-5 w-5 text-status-warning shrink-0 mt-0.5 sm:mt-0 animate-pulse" />
        <div className="space-y-0.5">
          <p className="text-sm font-heading font-bold text-text-primary">
            {dataSource === "vps"
              ? `Waiting for live MQTT message on ${deviceCode}`
              : `Supabase Connected — Waiting for live message on ${deviceCode}`}
          </p>
          <p className="text-xs font-mono text-text-secondary">
            {lastPacket ? (
              <>
                Last stored packet for {deviceCode}:{" "}
                <strong className="text-text-primary">#{packetCount}</strong>
                {hwLabel && (
                  <>
                    {" • "}
                    <strong className="text-text-primary">{hwLabel}</strong>
                  </>
                )}{" "}
                at{" "}
                <strong className="text-text-primary">{lastPacket.time}</strong>{" "}
                — turns green when a new live packet arrives on{" "}
                <strong className="text-text-primary">{topic}</strong>.
              </>
            ) : (
              <>
                No packets received yet on{" "}
                <strong className="text-text-primary">{topic}</strong> — turns
                green as soon as the first message arrives.
              </>
            )}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-status-warning/35 bg-surface px-5 py-3.5 flex items-start sm:items-center gap-3">
      <AlertTriangle className="h-5 w-5 text-status-warning shrink-0 mt-0.5 sm:mt-0" />
      <p className="text-xs sm:text-sm text-text-secondary">
        <strong className="text-text-primary">Preview Mode</strong> — Showing
        simulated 3-second data (not connected to VPS/DB).
      </p>
    </section>
  );
}
