"""
What it does: Loads and validates MQTT broker and Supabase credentials from `backend/mqtt-bridge/.env`.
Who uses it: Imported by `bridge_listener.py` and `supabase_writer.py`.
What it talks to: Reads local `.env` variables via `python-dotenv` (never stores secrets in code).
"""

import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class BridgeConfig:
    mqtt_host: str
    mqtt_port: int
    mqtt_username: str
    mqtt_password: str
    mqtt_use_tls: bool
    topic_device_1: str
    topic_device_2: str
    topic_device_3: str
    supabase_url: str
    supabase_service_key: str


def load_bridge_config() -> BridgeConfig:
    """Loads settings from `.env` and verifies required host/API values exist."""
    cfg = BridgeConfig(
        mqtt_host=os.getenv("MQTT_BROKER_HOST", "").strip(),
        mqtt_port=int(os.getenv("MQTT_BROKER_PORT", "1883")),
        mqtt_username=os.getenv("MQTT_USERNAME", "").strip(),
        mqtt_password=os.getenv("MQTT_PASSWORD", "").strip(),
        mqtt_use_tls=os.getenv("MQTT_USE_TLS", "false").lower() == "true",
        topic_device_1=os.getenv("MQTT_TOPIC_DEVICE_1", "diu/energy/device1/telemetry").strip(),
        topic_device_2=os.getenv("MQTT_TOPIC_DEVICE_2", "diu/energy/device2/telemetry").strip(),
        topic_device_3=os.getenv("MQTT_TOPIC_DEVICE_3", "diu/energy/device3/telemetry").strip(),
        supabase_url=os.getenv("SUPABASE_URL", "").strip(),
        supabase_service_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
    )

    missing = []
    if not cfg.mqtt_host:
        missing.append("MQTT_BROKER_HOST")
    if not cfg.supabase_url:
        missing.append("SUPABASE_URL")
    if not cfg.supabase_service_key:
        missing.append("SUPABASE_SERVICE_ROLE_KEY")

    if missing:
        raise ValueError(
            f"Missing required settings in backend/mqtt-bridge/.env: {', '.join(missing)}"
        )

    return cfg
