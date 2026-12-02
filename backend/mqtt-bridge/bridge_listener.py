"""
What it does: Connects to the DIU MQTT broker, subscribes to Device 1 and Device 2 topics, and forwards JSON readings to Supabase.
Who uses it: Run continuously on a lab PC or cloud worker (`python bridge_listener.py`).
What it talks to: Reads settings from `mqtt_config.py`, listens to the MQTT server via `paho-mqtt`, and writes via `supabase_writer.py`.
"""

import json
import ssl
import paho.mqtt.client as mqtt
from mqtt_config import load_bridge_config
from supabase_writer import SupabaseTelemetryWriter


def main() -> None:
    config = load_bridge_config()
    writer = SupabaseTelemetryWriter(config)

    topic_to_device = {
        config.topic_device_1: "DIU-DEV-01",
        config.topic_device_2: "DIU-DEV-02",
        config.topic_device_3: "DIU-DEV-03",
    }

    def on_connect(client, userdata, flags, reason_code, properties=None):
        if reason_code == 0:
            print(f"Connected to MQTT broker at {config.mqtt_host}:{config.mqtt_port}")
            for topic in topic_to_device:
                client.subscribe(topic)
                print(f"Subscribed to topic: {topic}")
        else:
            print(f"MQTT connection failed with reason code: {reason_code}")

    def on_message(client, userdata, msg):
        device_code = topic_to_device.get(msg.topic)
        if not device_code:
            return
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
            writer.insert_reading(device_code, payload)
        except Exception as exc:
            print(f"[ERROR] Failed handling message on {msg.topic}: {exc}")

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    if config.mqtt_username:
        client.username_pw_set(config.mqtt_username, config.mqtt_password)
    if config.mqtt_use_tls:
        client.tls_set(cert_reqs=ssl.CERT_REQUIRED)

    client.on_connect = on_connect
    client.on_message = on_message

    print("Starting DIU MQTT -> Supabase Telemetry Bridge...")
    client.connect(config.mqtt_host, config.mqtt_port, keepalive=60)
    client.loop_forever()


if __name__ == "__main__":
    main()
