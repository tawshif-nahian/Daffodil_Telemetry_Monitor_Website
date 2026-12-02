/**
 * What it does: Renders the top navigation header showing DIU branding, live AC frequency (Hz), and DB/MQTT connection badge.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component receiving `avgFreqHz` and `isLiveDbConnected` as props.
 */

import { Zap, Radio } from "lucide-react";

export default function Header({
  freqHz = null,
  isLiveDbConnected = false,
  dataSource = "preview",
}) {
  const freqLabel =
    freqHz !== null && freqHz !== undefined
      ? `${Number(freqHz).toFixed(2)} Hz`
      : "— Hz";
  const statusLabel = isLiveDbConnected
    ? dataSource === "vps"
      ? "Live MQTT → VPS SQLite"
      : "Live MQTT → Supabase"
    : "Preview Mode (No DB Connected)";

  return (
    <header className="sticky top-0 z-40 bg-bg/95 backdrop-blur border-b border-border">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Title */}
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-accent block">
              DAFFODIL INTERNATIONAL UNIVERSITY • PUBLIC MONITOR
            </span>
            <h1 className="text-sm sm:text-base font-heading font-bold text-text-primary leading-tight">
              DIU Energy Telemetry Monitor
            </h1>
          </div>
        </div>

        {/* Live Frequency & Pipeline Status Pill */}
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-3 py-1.5 rounded-lg bg-surface border border-border text-text-primary">
            <Radio className="h-3.5 w-3.5 text-accent" />
            {freqLabel}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-3 py-1.5 rounded-full border ${
              isLiveDbConnected
                ? "bg-status-online/15 text-status-online border-status-online/35"
                : "bg-status-warning/15 text-status-warning border-status-warning/35"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isLiveDbConnected ? "bg-status-online" : "bg-status-warning"
              }`}
            />
            {statusLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
