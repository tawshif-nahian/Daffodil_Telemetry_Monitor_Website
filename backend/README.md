# DIU Energy Telemetry Monitor — Backend Guide

The backend has two small, separate jobs:

1. **`database/01_diu_telemetry_schema.sql`** — Run once in Supabase SQL Editor to create the `diu_devices` metadata table and the `diu_device_telemetry` time-series table, enable public read-only access (RLS), and turn on Supabase Realtime.
2. **`mqtt-bridge/`** — A lightweight Python listener that subscribes to your university MQTT server (`Device 1` and `Device 2` topics) and saves every incoming sensor packet into Supabase PostgreSQL:
   - `mqtt_config.py` — Reads your `.env` secrets safely and checks that nothing is missing.
   - `supabase_writer.py` — Connects to Supabase and inserts one formatted sensor reading row.
   - `bridge_listener.py` — Connects to the MQTT broker and forwards incoming packets to `supabase_writer.py`.
