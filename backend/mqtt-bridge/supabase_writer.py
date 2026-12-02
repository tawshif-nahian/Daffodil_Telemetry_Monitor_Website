"""
What it does: Formats incoming MQTT JSON payloads for Device 1 or Device 2 and inserts them into Supabase PostgreSQL.
Who uses it: Imported by `bridge_listener.py` whenever a new MQTT packet arrives.
What it talks to: Writes rows to `public.diu_device_telemetry` using the Supabase Python SDK.
"""

from datetime import datetime, timezone
from typing import Any, Optional
from supabase import Client, create_client
from mqtt_config import BridgeConfig


def _pick_float(raw: dict[str, Any], keys: tuple[str, ...], default: Optional[float]) -> Optional[float]:
    for key in keys:
        if key in raw and raw[key] is not None and raw[key] != "":
            return float(raw[key])
    return default


class SupabaseTelemetryWriter:
    def __init__(self, config: BridgeConfig) -> None:
        self.client: Client = create_client(
            config.supabase_url, config.supabase_service_key
        )

    def normalize_payload(self, device_code: str, raw_payload: dict) -> dict:
        """Maps Schneider PM2130D and common hardware JSON key variations into standard database column names."""
        voltage = _pick_float(raw_payload, ("voltage_v", "voltage", "v"), 0.0)
        current = _pick_float(raw_payload, ("current_a", "current", "a"), 0.0)
        power_kw = _pick_float(raw_payload, ("active_power_kw", "total_power_kw", "power_kw", "power", "p"), 0.0)
        energy_kwh = _pick_float(raw_payload, ("generation_kwh", "import_energy_kwh", "energy_kwh", "energy", "kwh"), 0.0)
        pf = _pick_float(raw_payload, ("power_factor", "total_pf_iec", "pf"), 0.98)
        freq = _pick_float(raw_payload, ("frequency_hz", "frequency", "hz"), 50.0)
        temp_val = _pick_float(raw_payload, ("temperature_c", "temperature", "temp"), None)
        ts = (
            raw_payload.get("timestamp")
            or raw_payload.get("timestamp_utc")
            or raw_payload.get("timestamp_bdt")
            or datetime.now(timezone.utc).isoformat()
        )

        return {
            "device_code": device_code,
            "voltage_v": round(voltage if voltage is not None else 0.0, 2),
            "current_a": round(current if current is not None else 0.0, 2),
            "active_power_kw": round(power_kw if power_kw is not None else 0.0, 3),
            "generation_kwh": round(energy_kwh if energy_kwh is not None else 0.0, 3),
            "power_factor": round(pf if pf is not None else 0.98, 3),
            "frequency_hz": round(freq if freq is not None else 50.0, 3),
            "temperature_c": round(temp_val, 2) if temp_val is not None else None,
            "timestamp": ts,
        }

    def insert_reading(self, device_code: str, raw_payload: dict) -> None:
        """Writes one normalized telemetry reading row into Supabase."""
        row = self.normalize_payload(device_code, raw_payload)
        self.client.table("diu_device_telemetry").insert(row).execute()
        print(
            f"[SAVED] {device_code}: {row['voltage_v']} V | {row['current_a']} A | "
            f"{row['active_power_kw']} kW | {row['generation_kwh']} kWh"
        )
