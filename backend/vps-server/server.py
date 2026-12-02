"""
What it does: Subscribes to Mosquitto MQTT topics, saves telemetry to SQLite, and streams live updates via HTTP/SSE.
Who uses it: Run continuously as a systemd service (`diu-telemetry-api`) on the DIU VPS.
What it talks to: Connects to Mosquitto (`127.0.0.1:1883`), `sqlite_store.py`, and browser clients on port 8000.
"""

import json
import mimetypes
import os
import queue
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlparse

import paho.mqtt.client as mqtt
from sqlite_store import SqliteTelemetryStore


def load_env_file(env_path: str) -> None:
    """Loads key=value pairs from a local .env file without overwriting existing process env vars."""
    if not os.path.isfile(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            os.environ.setdefault(key, val)


class LiveBroadcaster:
    """Thread-safe fan-out queue registry for connected SSE browser clients."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._clients: list[queue.Queue[str]] = []

    def subscribe(self) -> queue.Queue[str]:
        q: queue.Queue[str] = queue.Queue(maxsize=100)
        with self._lock:
            self._clients.append(q)
        return q

    def unsubscribe(self, q: queue.Queue[str]) -> None:
        with self._lock:
            if q in self._clients:
                self._clients.remove(q)

    def publish(self, event_name: str, payload: dict[str, Any]) -> None:
        frame = f"event: {event_name}\ndata: {json.dumps(payload)}\n\n"
        with self._lock:
            clients = list(self._clients)
        for q in clients:
            try:
                q.put_nowait(frame)
            except queue.Full:
                pass


class TelemetryServerContext:
    def __init__(self, store: SqliteTelemetryStore, broadcaster: LiveBroadcaster, web_dir: str) -> None:
        self.store = store
        self.broadcaster = broadcaster
        self.web_dir = web_dir
        self.mqtt_connected = False


def make_handler(ctx: TelemetryServerContext):
    class TelemetryHttpHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def _send_cors_headers(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _send_json(self, status_code: int, body: dict[str, Any]) -> None:
            raw = json.dumps(body).encode("utf-8")
            self.send_response(status_code)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self) -> None:
            self.send_response(204)
            self._send_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self) -> None:
            parsed_url = urlparse(self.path)
            path = parsed_url.path
            if path == "/api/health":
                health = ctx.store.get_health()
                health["status"] = "ok"
                health["mqttConnected"] = ctx.mqtt_connected
                self._send_json(200, health)
                return

            if path == "/api/telemetry/initial":
                bundle = ctx.store.get_initial_bundle(limit=20)
                bundle["mqttConnected"] = ctx.mqtt_connected
                self._send_json(200, bundle)
                return

            if path == "/api/telemetry/history":
                qs = parse_qs(parsed_url.query)
                device_code = ((qs.get("device_code") or ["DIU-DEV-01"])[0] or "DIU-DEV-01").strip()
                range_key = ((qs.get("range") or ["1d"])[0] or "1d").strip().lower()
                history_payload = ctx.store.get_history_range(device_code, range_key)
                self._send_json(200, history_payload)
                return

            if path == "/api/telemetry/export":
                qs = parse_qs(parsed_url.query)
                device_code = (qs.get("device_code") or [None])[0]
                range_key = (qs.get("range") or [None])[0]
                if device_code:
                    device_code = device_code.strip()
                if range_key:
                    range_key = range_key.strip().lower()
                safe_name = "".join(
                    ch for ch in (device_code or "all_devices") if ch.isalnum() or ch in ("-", "_")
                ) or "telemetry"
                range_suffix = f"last_{range_key}" if range_key in ("1d", "7d", "14d", "30d") else "all_telemetry"
                raw = ctx.store.export_csv(device_code=device_code, range_key=range_key).encode("utf-8")
                self.send_response(200)
                self._send_cors_headers()
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", f'attachment; filename="{safe_name}_{range_suffix}.csv"')
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            if path == "/api/telemetry/stream":
                self._handle_sse_stream()
                return

            if path.startswith("/api/"):
                self._send_json(404, {"error": "Not found"})
                return

            self._serve_static(path)

        def _serve_static(self, req_path: str) -> None:
            if not ctx.web_dir or not os.path.isdir(ctx.web_dir):
                self._send_json(404, {"error": "Dashboard build not found"})
                return
            rel = req_path.lstrip("/") or "index.html"
            web_root = os.path.abspath(ctx.web_dir)
            target = os.path.abspath(os.path.join(web_root, rel))
            if os.path.commonpath([web_root, target]) != web_root:
                self._send_json(403, {"error": "Forbidden"})
                return
            if not os.path.isfile(target):
                target = os.path.join(web_root, "index.html")
            if not os.path.isfile(target):
                self._send_json(404, {"error": "index.html not found"})
                return
            mime_type, _ = mimetypes.guess_type(target)
            with open(target, "rb") as handle:
                raw = handle.read()
            self.send_response(200)
            self.send_header("Content-Type", mime_type or "application/octet-stream")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _write_sse_chunk(self, raw_bytes: bytes) -> None:
            header = f"{len(raw_bytes):x}\r\n".encode("ascii")
            self.wfile.write(header + raw_bytes + b"\r\n")
            self.wfile.flush()

        def _handle_sse_stream(self) -> None:
            self.send_response(200)
            self._send_cors_headers()
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache, no-transform")
            self.send_header("Connection", "keep-alive")
            self.send_header("Transfer-Encoding", "chunked")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()

            client_queue = ctx.broadcaster.subscribe()
            try:
                self._write_sse_chunk(b": connected\n\n")
                while True:
                    try:
                        frame = client_queue.get(timeout=10)
                        self._write_sse_chunk(frame.encode("utf-8"))
                    except queue.Empty:
                        self._write_sse_chunk(b": keepalive\n\n")
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                ctx.broadcaster.unsubscribe(client_queue)

        def log_message(self, fmt: str, *args: Any) -> None:
            return

    return TelemetryHttpHandler


def start_mqtt_client(ctx: TelemetryServerContext) -> mqtt.Client:
    host = os.getenv("MQTT_BROKER_HOST", "127.0.0.1").strip()
    port = int(os.getenv("MQTT_BROKER_PORT", "1883"))
    username = os.getenv("MQTT_USERNAME", "").strip()
    password = os.getenv("MQTT_PASSWORD", "").strip()
    topic_1 = os.getenv("MQTT_TOPIC_DEVICE_1", "diu/energy/device1/telemetry").strip()
    topic_2 = os.getenv("MQTT_TOPIC_DEVICE_2", "diu/energy/device2/telemetry").strip()
    topic_3 = os.getenv("MQTT_TOPIC_DEVICE_3", "diu/energy/device3/telemetry").strip()

    topic_to_device = {
        topic_1: "DIU-DEV-01",
        topic_2: "DIU-DEV-02",
        topic_3: "DIU-DEV-03",
    }
    min_save_interval = float(os.getenv("MIN_SAVE_INTERVAL_SEC", "15"))
    last_saved_monotonic: dict[str, float] = {}

    if hasattr(mqtt, "CallbackAPIVersion"):
        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    else:
        client = mqtt.Client()

    if username:
        client.username_pw_set(username, password)
    client.reconnect_delay_set(min_delay=1, max_delay=10)

    def on_connect(cli, userdata, flags, reason_code, properties=None):
        ok = reason_code == 0 or str(reason_code) == "Success"
        ctx.mqtt_connected = ok
        if ok:
            print(f"[MQTT] Connected to {host}:{port}")
            for topic in topic_to_device:
                cli.subscribe(topic)
                print(f"[MQTT] Subscribed to {topic}")
        else:
            print(f"[MQTT] Connection failed: {reason_code}")

    def on_disconnect(cli, userdata, *args):
        ctx.mqtt_connected = False
        print("[MQTT] Disconnected from broker; waiting to reconnect...")

    def on_message(cli, userdata, msg):
        device_code = topic_to_device.get(msg.topic)
        if not device_code:
            return
        now = time.monotonic()
        if min_save_interval > 0 and (now - last_saved_monotonic.get(device_code, -1e9)) < min_save_interval:
            return
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("JSON payload must be an object")
            last_saved_monotonic[device_code] = now
            saved = ctx.store.insert_reading(device_code, payload, msg.topic)
            event_payload = {
                **saved["row"],
                "totalPackets": saved["totalPackets"],
                "devicePacketCount": saved["devicePacketCount"],
            }
            ctx.broadcaster.publish("telemetry", event_payload)
            print(
                f"[SAVED #{saved['totalPackets']}] {device_code}: "
                f"{saved['row']['voltage_v']}V | {saved['row']['current_a']}A | "
                f"{saved['row']['active_power_kw']}kW"
            )
        except Exception as exc:
            print(f"[ERROR] Failed handling message on {msg.topic}: {exc}")

    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message
    client.connect_async(host, port, keepalive=60)
    client.loop_start()
    return client


def main() -> None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    load_env_file(os.path.join(base_dir, ".env"))

    db_path = os.getenv("SQLITE_DB_PATH", os.path.join(base_dir, "telemetry.db")).strip()
    web_dir = os.getenv("WEB_DIST_DIR", os.path.join(base_dir, "web")).strip()
    api_host = os.getenv("API_HOST", "0.0.0.0").strip()
    api_port = int(os.getenv("API_PORT", "8000"))

    store = SqliteTelemetryStore(db_path)
    broadcaster = LiveBroadcaster()
    ctx = TelemetryServerContext(store, broadcaster, web_dir)

    mqtt_client = start_mqtt_client(ctx)
    httpd = ThreadingHTTPServer((api_host, api_port), make_handler(ctx))
    httpd.daemon_threads = True
    print(f"[API] Listening on http://{api_host}:{api_port} (SQLite: {db_path})")

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        mqtt_client.loop_stop()
        mqtt_client.disconnect()


if __name__ == "__main__":
    main()
