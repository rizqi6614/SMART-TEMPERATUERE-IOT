import paho.mqtt.client as mqtt
import json
import logging
import asyncio
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.session import SessionLocal
from app.models.reading import TemperatureReading
from app.models.device import DeviceStatus
from app.models.settings import SystemConfiguration
from app.services.alarm_service import AlarmService
from app.websocket.connection_manager import ws_manager

logger = logging.getLogger("mqtt_subscriber")

class MQTTSubscriber:
    def __init__(self):
        self.client: Optional[mqtt.Client] = None
        self.is_connected = False
        self.loop: Optional[asyncio.AbstractEventLoop] = None
        self.last_reading = {"temperature": 850.0, "timestamp": datetime.utcnow()}
        self.last_heartbeat_time = datetime.utcnow()

    def set_event_loop(self, loop: asyncio.AbstractEventLoop):
        self.loop = loop

    def on_connect(self, client, userdata, flags, rc):
        if rc == 0:
            self.is_connected = True
            logger.info(f"Connected successfully to MQTT Broker {settings.MQTT_BROKER_HOST}:{settings.MQTT_BROKER_PORT}")
            # Subscribe to all configured TPS3R topics (support both tps3r and tp3sr)
            topics = [
                (settings.MQTT_TOPIC_TEMP, 1),
                (settings.MQTT_TOPIC_STATUS, 1),
                (settings.MQTT_TOPIC_HEARTBEAT, 0),
                (settings.MQTT_TOPIC_SENSOR, 1),
                ("tps3r/#", 1),
                ("tp3sr/#", 1),
            ]
            client.subscribe(topics)
            logger.info(f"Subscribed to topics: {[t[0] for t in topics]}")
        else:
            self.is_connected = False
            logger.error(f"Failed to connect to MQTT broker with return code {rc}")

    def on_disconnect(self, client, userdata, rc):
        self.is_connected = False
        logger.warning(f"Disconnected from MQTT Broker (rc={rc})")

    def on_message(self, client, userdata, msg):
        try:
            payload_str = msg.payload.decode("utf-8")
            topic = msg.topic

            if topic == settings.MQTT_TOPIC_TEMP or topic.endswith("/temperature"):
                data = json.loads(payload_str)
                # Beritahu demo_simulator bahwa data NYATA baru saja diterima
                from app.services.demo_simulator import demo_simulator
                demo_simulator.notify_real_data_received()
                logger.info(f"[MQTT] Data nyata ESP32 diterima – Demo Simulator dijeda.")
                if self.loop and self.loop.is_running():
                    asyncio.run_coroutine_threadsafe(self.process_temperature_reading(data), self.loop)

            elif topic == settings.MQTT_TOPIC_HEARTBEAT or topic.endswith("/heartbeat"):
                data = json.loads(payload_str)
                from app.services.demo_simulator import demo_simulator
                demo_simulator.notify_real_data_received()
                if self.loop and self.loop.is_running():
                    asyncio.run_coroutine_threadsafe(self.process_heartbeat(data), self.loop)

            elif topic == settings.MQTT_TOPIC_STATUS or topic.endswith("/status"):
                data = json.loads(payload_str)
                if self.loop and self.loop.is_running():
                    asyncio.run_coroutine_threadsafe(self.process_device_status(data), self.loop)

        except Exception as e:
            logger.error(f"Error handling MQTT message on {msg.topic}: {e}")

    async def process_temperature_reading(self, data: dict):
        """Validates payload, evaluates alarms, saves to DB, and broadcasts via WS"""
        db: Session = SessionLocal()
        try:
            device_id = data.get("device_id", "ESP32_TP3SR_01")
            raw_temp = data.get("temperature")

            if raw_temp is None or not isinstance(raw_temp, (int, float)):
                logger.warning(f"Rejected invalid temperature payload: {data}")
                return

            temperature = float(raw_temp)
            # Boundary sanity check: MAX6675 measures 0 to 1024°C, type K goes up to ~1250°C
            if temperature < -50.0 or temperature > 1300.0:
                logger.warning(f"Temperature out of realistic bounds: {temperature}°C")
                return

            sensor_status = data.get("sensor_status", "OK")

            # Evaluate alarms with state transitions
            eval_status = await AlarmService.evaluate_reading(
                db=db,
                device_id=device_id,
                temperature=temperature,
                sensor_status=sensor_status
            )

            # Compute trend & delta
            prev_temp = self.last_reading.get("temperature", temperature)
            delta = round(temperature - prev_temp, 2)
            trend = "up" if delta > 0.2 else "down" if delta < -0.2 else "stable"
            self.last_reading = {"temperature": temperature, "timestamp": datetime.utcnow()}

            # Save reading to database
            reading = TemperatureReading(
                device_id=device_id,
                temperature=round(temperature, 1),
                unit=data.get("unit", "C"),
                sensor=data.get("sensor", "Thermocouple Type K"),
                module=data.get("module", "MAX6675"),
                status=eval_status,
                sensor_status=sensor_status,
                delta=delta,
                trend=trend,
                timestamp=datetime.utcnow()
            )
            db.add(reading)

            # Update device status
            dev_status = db.query(DeviceStatus).filter(DeviceStatus.device_id == device_id).first()
            if dev_status:
                dev_status.status = "ONLINE"
                dev_status.last_heartbeat = datetime.utcnow()
                dev_status.uptime_seconds = (dev_status.uptime_seconds or 0) + 2

            db.commit()

            # Broadcast to all connected WebSockets
            ws_payload = {
                "type": "TEMPERATURE_UPDATE",
                "payload": {
                    "id": reading.id,
                    "device_id": reading.device_id,
                    "temperature": reading.temperature,
                    "unit": "°C",
                    "status": reading.status,
                    "sensor_status": reading.sensor_status,
                    "delta": reading.delta,
                    "trend": reading.trend,
                    "timestamp": reading.timestamp.isoformat(),
                    "sensor": reading.sensor,
                    "module": reading.module
                }
            }
            await ws_manager.broadcast(ws_payload)

        except Exception as e:
            db.rollback()
            logger.error(f"Error saving temperature reading: {e}")
        finally:
            db.close()

    async def process_heartbeat(self, data: dict):
        """Processes periodic heartbeat from ESP32"""
        self.last_heartbeat_time = datetime.utcnow()
        db: Session = SessionLocal()
        try:
            device_id = data.get("device_id", "ESP32_TP3SR_01")
            dev_status = db.query(DeviceStatus).filter(DeviceStatus.device_id == device_id).first()
            if dev_status:
                dev_status.status = "ONLINE"
                dev_status.last_heartbeat = self.last_heartbeat_time
                if "ip" in data:
                    dev_status.ip_address = data["ip"]
                if "rssi" in data:
                    dev_status.rssi = data["rssi"]
                elif "wifi_rssi" in data:
                    dev_status.rssi = data["wifi_rssi"]
                if "ssid" in data:
                    dev_status.ssid = data["ssid"]
                if "uptime" in data:
                    dev_status.uptime_seconds = data["uptime"]
                elif "uptime_ms" in data:
                    dev_status.uptime_seconds = int(data["uptime_ms"] // 1000)
                db.commit()

                await ws_manager.broadcast({
                    "type": "DEVICE_STATUS",
                    "payload": {
                        "device_id": device_id,
                        "status": "ONLINE",
                        "ip_address": dev_status.ip_address,
                        "rssi": dev_status.rssi,
                        "ssid": dev_status.ssid,
                        "uptime_seconds": dev_status.uptime_seconds,
                        "last_heartbeat": self.last_heartbeat_time.isoformat()
                    }
                })
        except Exception as e:
            db.rollback()
            logger.error(f"Error processing heartbeat: {e}")
        finally:
            db.close()

    async def process_device_status(self, data: dict):
        """Processes LWT (Last Will) or explicit offline messages"""
        db: Session = SessionLocal()
        try:
            device_id = data.get("device_id", "ESP32_TP3SR_01")
            new_status = data.get("status", "OFFLINE").upper()
            dev_status = db.query(DeviceStatus).filter(DeviceStatus.device_id == device_id).first()
            if dev_status:
                dev_status.status = new_status
                db.commit()

                await ws_manager.broadcast({
                    "type": "DEVICE_STATUS",
                    "payload": {
                        "device_id": device_id,
                        "status": new_status,
                        "last_heartbeat": dev_status.last_heartbeat.isoformat() if dev_status.last_heartbeat else None
                    }
                })
        except Exception as e:
            db.rollback()
            logger.error(f"Error processing status: {e}")
        finally:
            db.close()

    def start(self):
        """Initializes and connects MQTT client loop in background thread"""
        import uuid
        try:
            # Shiftr.io requires unique client_id per connection
            unique_client_id = f"{settings.MQTT_CLIENT_ID}_{uuid.uuid4().hex[:8]}"
            self.client = mqtt.Client(
                client_id=unique_client_id,
                clean_session=True
            )
            self.client.on_connect = self.on_connect
            self.client.on_disconnect = self.on_disconnect
            self.client.on_message = self.on_message

            if settings.MQTT_USERNAME and settings.MQTT_PASSWORD:
                # Shiftr.io uses username:token format for client_id,
                # and the token as password
                self.client.username_pw_set(settings.MQTT_USERNAME, settings.MQTT_PASSWORD)
                logger.info(f"MQTT auth set for user: {settings.MQTT_USERNAME}")

            if settings.MQTT_USE_TLS:
                self.client.tls_set()

            logger.info(f"Connecting to MQTT broker: {settings.MQTT_BROKER_HOST}:{settings.MQTT_BROKER_PORT} as '{unique_client_id}'")
            self.client.connect_async(
                settings.MQTT_BROKER_HOST,
                settings.MQTT_BROKER_PORT,
                settings.MQTT_KEEP_ALIVE
            )
            self.client.loop_start()
            logger.info("MQTT background loop started.")
        except Exception as e:
            logger.error(f"Failed to start MQTT subscriber: {e}")

    def stop(self):
        if self.client:
            self.client.loop_stop()
            self.client.disconnect()
            logger.info("MQTT subscriber stopped.")

mqtt_subscriber = MQTTSubscriber()

