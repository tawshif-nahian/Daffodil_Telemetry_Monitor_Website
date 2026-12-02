/**
 * What it does: Renders the footer for the DIU Energy Telemetry Monitor public portal.
 * Who uses it: Imported by `frontend/src/pages/LandingPage.jsx`.
 * What it talks to: Pure UI component (does not talk to any backend or database).
 */

export default function Footer({
  isLiveDbConnected = false,
  dataSource = "preview",
}) {
  const footerStatus = isLiveDbConnected
    ? dataSource === "vps"
      ? "Database Status: Connected to VPS SQLite API"
      : "Database Status: Connected to Supabase PostgreSQL"
    : "Database Status: Simulated Preview (Ready for .env Keys)";

  return (
    <footer className="border-t border-border bg-surface/60 mt-12">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-text-secondary">
        <div className="space-y-1">
          <p className="font-heading font-bold text-text-primary">
            DIU Energy Telemetry Monitor • Public Hardware Dashboard
          </p>
          <p>
            {dataSource === "vps"
              ? "Pipeline Architecture: University Smart Meters → Mosquitto MQTT → VPS SQLite & SSE API → Browser"
              : "Pipeline Architecture: University Smart Meters → MQTT Broker → Python Ingestion Bridge → Supabase Realtime → Browser"}
          </p>
        </div>

        <div className="font-mono text-[11px]">{footerStatus}</div>
      </div>
    </footer>
  );
}
