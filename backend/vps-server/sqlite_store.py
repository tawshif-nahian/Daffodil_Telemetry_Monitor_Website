"""
What it does: Stores DIU device metadata and MQTT telemetry packets in a local SQLite database on the VPS.
Who uses it: Imported by `server.py` to persist incoming hardware messages and serve history to the dashboard.
What it talks to: Reads and writes the SQLite database file configured by `SQLITE_DB_PATH`.
"""

import csv
import io
import json
import os
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

RANGE_DAYS = {
    "1d": 1,
    "7d": 7,
    "14d": 14,
    "30d": 30,
}


def _cutoff_iso(range_key: Optional[str]) -> Optional[str]:
    days = RANGE_DAYS.get((range_key or "").strip().lower())
    if not days:
        return None
    return (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%S")

SEED_DEVICES = [
    (
        "DIU-DEV-01",
        "Device 1 — Yunus Khan Scholar Garden",
        "Yunus Khan Scholar Garden, DIU",
        "Smart Energy Analyzer (Solar & Feeder)",
        25.00,
        230.00,
        "diu/energy/device1/telemetry",
        "ONLINE",
    ),
    (
        "DIU-DEV-02",
        "Device 2 — Gymnasium",
        "Gymnasium, DIU",
        "Smart Sub-Metering Node",
        20.00,
        230.00,
        "diu/energy/device2/telemetry",
        "ONLINE",
    ),
    (
        "DIU-DEV-03",
        "Device 3 — IPSM Lab",
        "IPSM Lab, DIU",
        "Smart Energy Analyzer (3-Phase / Lab Feeder)",
        20.00,
        230.00,
        "diu/energy/device3/telemetry",
        "ONLINE",
    ),
]

EXTRA_COLUMNS = (
    "hardware_device_id",
    "meter_model",
    "sample_id",
    "status_flag",
    "raw_json",
)

EXTRA_RAW_FIELDS = (
    "voltage_ll_v",
    "voltage_ln_v",
    "phase_current_a",
    "phase_power_kw",
    "phase_pf_iec",
    "quality",
    "protocol",
    "meter_slave_id",
    "ct_primary_a",
    "ct_secondary_a",
    "uptime_ms",
    "timestamp_synced",
)


def _pick_float(raw: dict[str, Any], keys: tuple[str, ...], default: Optional[float]) -> Optional[float]:
    for key in keys:
        if key in raw and raw[key] is not None and raw[key] != "":
            return float(raw[key])
    return default


def _public_row(row: Any) -> Optional[dict[str, Any]]:
    if row is None:
        return None
    data = dict(row)
    raw_blob = data.pop("raw_json", None)
    if raw_blob:
        try:
            parsed = json.loads(raw_blob)
            if isinstance(parsed, dict):
                for key in EXTRA_RAW_FIELDS:
                    if key in parsed:
                        data[key] = parsed[key]
        except (ValueError, TypeError):
            pass
    return data


class SqliteTelemetryStore:
    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        parent = os.path.dirname(os.path.abspath(db_path))
        if parent:
            os.makedirs(parent, exist_ok=True)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS diu_devices (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_code TEXT UNIQUE NOT NULL,
                    name TEXT NOT NULL,
                    location TEXT NOT NULL,
                    meter_type TEXT NOT NULL,
                    rated_capacity_kw REAL NOT NULL DEFAULT 25.0,
                    nominal_voltage_v REAL NOT NULL DEFAULT 230.0,
                    mqtt_topic TEXT,
                    status TEXT NOT NULL DEFAULT 'ONLINE',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                """
            )
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS diu_device_telemetry (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    device_code TEXT NOT NULL,
                    voltage_v REAL NOT NULL,
                    current_a REAL NOT NULL,
                    active_power_kw REAL NOT NULL,
                    generation_kwh REAL NOT NULL,
                    power_factor REAL NOT NULL DEFAULT 0.98,
                    frequency_hz REAL NOT NULL DEFAULT 50.0,
                    temperature_c REAL,
                    timestamp TEXT NOT NULL,
                    topic TEXT,
                    hardware_device_id TEXT,
                    meter_model TEXT,
                    sample_id TEXT,
                    status_flag TEXT,
                    raw_json TEXT
                );
                """
            )
            existing_cols = {
                r["name"]
                for r in self._conn.execute("PRAGMA table_info(diu_device_telemetry);").fetchall()
            }
            for col_name in EXTRA_COLUMNS:
                if col_name not in existing_cols:
                    self._conn.execute(f"ALTER TABLE diu_device_telemetry ADD COLUMN {col_name} TEXT;")
            self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_diu_telemetry_device_time ON diu_device_telemetry (device_code, id DESC);"
            )
            self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_diu_telemetry_device_ts ON diu_device_telemetry (device_code, timestamp DESC);"
            )
            self._conn.executemany(
                """
                INSERT OR IGNORE INTO diu_devices (
                    device_code, name, location, meter_type,
                    rated_capacity_kw, nominal_voltage_v, mqtt_topic, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
                """,
                SEED_DEVICES,
            )
            for dev in SEED_DEVICES:
                self._conn.execute(
                    "UPDATE diu_devices SET name = ?, location = ? WHERE device_code = ?;",
                    (dev[1], dev[2], dev[0]),
                )
            self._conn.commit()

    def normalize_payload(self, device_code: str, raw_payload: dict[str, Any], topic: str) -> dict[str, Any]:
        """Maps Schneider PM2130D and generic hardware JSON keys into standard telemetry columns."""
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
            "topic": topic,
            "hardware_device_id": raw_payload.get("device_id"),
            "meter_model": raw_payload.get("meter_model"),
            "sample_id": raw_payload.get("sample_id"),
            "status_flag": raw_payload.get("st"),
            "raw_json": json.dumps(raw_payload),
        }

    def insert_reading(self, device_code: str, raw_payload: dict[str, Any], topic: str) -> dict[str, Any]:
        """Inserts one normalized reading into SQLite and returns per-device and total packet counts."""
        row = self.normalize_payload(device_code, raw_payload, topic)
        with self._lock:
            cur = self._conn.execute(
                """
                INSERT INTO diu_device_telemetry (
                    device_code, voltage_v, current_a, active_power_kw,
                    generation_kwh, power_factor, frequency_hz, temperature_c,
                    timestamp, topic, hardware_device_id, meter_model,
                    sample_id, status_flag, raw_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    row["device_code"], row["voltage_v"], row["current_a"],
                    row["active_power_kw"], row["generation_kwh"], row["power_factor"],
                    row["frequency_hz"], row["temperature_c"], row["timestamp"],
                    row["topic"], row["hardware_device_id"], row["meter_model"],
                    row["sample_id"], row["status_flag"], row["raw_json"],
                ),
            )
            self._conn.commit()
            row["id"] = cur.lastrowid
            total_packets = self._conn.execute("SELECT COUNT(*) FROM diu_device_telemetry;").fetchone()[0]
            device_packets = self._conn.execute(
                "SELECT COUNT(*) FROM diu_device_telemetry WHERE device_code = ?;",
                (row["device_code"],),
            ).fetchone()[0]
        return {"row": _public_row(row), "totalPackets": total_packets, "devicePacketCount": device_packets}

    def get_health(self) -> dict[str, Any]:
        """Returns total stored packet count and the most recent saved packet."""
        with self._lock:
            total_packets = self._conn.execute("SELECT COUNT(*) FROM diu_device_telemetry;").fetchone()[0]
            last_row = self._conn.execute(
                "SELECT * FROM diu_device_telemetry ORDER BY id DESC LIMIT 1;"
            ).fetchone()
        return {"totalPackets": total_packets, "lastPacket": _public_row(last_row)}

    def get_initial_bundle(self, limit: int = 20) -> dict[str, Any]:
        """Returns devices, per-device history, latest readings, and per-device packet counts."""
        with self._lock:
            devices = [dict(r) for r in self._conn.execute("SELECT * FROM diu_devices ORDER BY id ASC;").fetchall()]
            history_by_device: dict[str, list[dict[str, Any]]] = {}
            latest_readings: dict[str, Optional[dict[str, Any]]] = {}
            packet_counts_by_device: dict[str, int] = {d["device_code"]: 0 for d in devices}
            for row in self._conn.execute(
                "SELECT device_code, COUNT(*) AS cnt FROM diu_device_telemetry GROUP BY device_code;"
            ).fetchall():
                packet_counts_by_device[row["device_code"]] = row["cnt"]
            for dev in devices:
                code = dev["device_code"]
                rows = self._conn.execute(
                    "SELECT * FROM diu_device_telemetry WHERE device_code = ? ORDER BY id DESC LIMIT ?;",
                    (code, limit),
                ).fetchall()
                ordered = [_public_row(r) for r in reversed(rows)]
                history_by_device[code] = ordered
                latest_readings[code] = ordered[-1] if ordered else None
            total_packets = self._conn.execute("SELECT COUNT(*) FROM diu_device_telemetry;").fetchone()[0]
            last_row = self._conn.execute(
                "SELECT * FROM diu_device_telemetry ORDER BY id DESC LIMIT 1;"
            ).fetchone()
        return {
            "devices": devices,
            "historyByDevice": history_by_device,
            "latestReadings": latest_readings,
            "packetCountsByDevice": packet_counts_by_device,
            "totalPackets": total_packets,
            "lastPacket": _public_row(last_row),
        }

    def get_history_range(
        self, device_code: str, range_key: str, max_points: int = 180
    ) -> dict[str, Any]:
        """Returns downsampled chart points for a device within 1d/7d/14d/30d (or latest 20 if live)."""
        cutoff = _cutoff_iso(range_key)
        with self._lock:
            if cutoff:
                rows = self._conn.execute(
                    "SELECT * FROM diu_device_telemetry WHERE device_code = ? AND timestamp >= ? ORDER BY id ASC;",
                    (device_code, cutoff),
                ).fetchall()
            else:
                raw = self._conn.execute(
                    "SELECT * FROM diu_device_telemetry WHERE device_code = ? ORDER BY id DESC LIMIT 20;",
                    (device_code,),
                ).fetchall()
                rows = list(reversed(raw))

        total_in_range = len(rows)
        if total_in_range > max_points > 1:
            step = (total_in_range - 1) / (max_points - 1)
            indices = [round(i * step) for i in range(max_points - 1)] + [total_in_range - 1]
            sampled = [rows[idx] for idx in indices]
        else:
            sampled = rows

        points = [_public_row(r) for r in sampled]
        return {
            "deviceCode": device_code,
            "range": range_key,
            "totalInRange": total_in_range,
            "returnedPoints": len(points),
            "points": points,
        }

    def export_csv(self, device_code: Optional[str] = None, range_key: Optional[str] = None) -> str:
        """Exports stored telemetry rows (filtered by device_code and optional range) as Excel-ready CSV."""
        headers = [
            "id", "timestamp", "device_code", "hardware_device_id", "meter_model",
            "sample_id", "status_flag", "active_power_kw", "import_energy_kwh",
            "power_factor", "frequency_hz",
            "vln_l1_v", "vln_l2_v", "vln_l3_v",
            "vll_l1_l2_v", "vll_l2_l3_v", "vll_l3_l1_v",
            "current_l1_a", "current_l2_a", "current_l3_a",
            "power_l1_kw", "power_l2_kw", "power_l3_kw",
            "pf_l1", "pf_l2", "pf_l3",
        ]
        cutoff = _cutoff_iso(range_key)
        clauses: list[str] = []
        params: list[Any] = []
        if device_code:
            clauses.append("device_code = ?")
            params.append(device_code)
        if cutoff:
            clauses.append("timestamp >= ?")
            params.append(cutoff)
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._lock:
            rows = self._conn.execute(
                f"SELECT * FROM diu_device_telemetry {where_sql} ORDER BY id ASC;",
                tuple(params),
            ).fetchall()

        def pick_idx(arr: Any, idx: int) -> Any:
            if isinstance(arr, list) and idx < len(arr) and arr[idx] is not None:
                return arr[idx]
            return ""

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        for raw in rows:
            item = _public_row(raw) or {}
            vln = item.get("voltage_ln_v")
            vll = item.get("voltage_ll_v")
            cur = item.get("phase_current_a")
            pwr = item.get("phase_power_kw")
            pf = item.get("phase_pf_iec")
            writer.writerow([
                item.get("id", ""), item.get("timestamp", ""), item.get("device_code", ""),
                item.get("hardware_device_id") or "", item.get("meter_model") or "",
                item.get("sample_id") or "", item.get("status_flag") or "",
                item.get("active_power_kw", ""), item.get("generation_kwh", ""),
                item.get("power_factor", ""), item.get("frequency_hz", ""),
                pick_idx(vln, 0), pick_idx(vln, 1), pick_idx(vln, 2),
                pick_idx(vll, 0), pick_idx(vll, 1), pick_idx(vll, 2),
                pick_idx(cur, 0), pick_idx(cur, 1), pick_idx(cur, 2),
                pick_idx(pwr, 0), pick_idx(pwr, 1), pick_idx(pwr, 2),
                pick_idx(pf, 0), pick_idx(pf, 1), pick_idx(pf, 2),
            ])
        return buf.getvalue()
