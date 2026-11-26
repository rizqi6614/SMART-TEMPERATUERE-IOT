from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
import socket
import time
from app.mqtt.subscriber import mqtt_subscriber
from app.core.config import settings

router = APIRouter(prefix="/mqtt", tags=["MQTT"])

class MQTTTestRequest(BaseModel):
    broker: Optional[str] = "broker.emqx.io"
    port: Optional[int] = 1883
    username: Optional[str] = None
    password: Optional[str] = None
    use_tls: Optional[bool] = False

@router.get("/status")
def get_mqtt_status():
    return {
        "is_connected": mqtt_subscriber.is_connected,
        "broker_host": settings.MQTT_BROKER_HOST,
        "broker_port": settings.MQTT_BROKER_PORT,
        "client_id": settings.MQTT_CLIENT_ID,
        "subscribed_topics": [
            settings.MQTT_TOPIC_TEMP,
            settings.MQTT_TOPIC_STATUS,
            settings.MQTT_TOPIC_HEARTBEAT,
            settings.MQTT_TOPIC_SENSOR
        ],
        "last_reading": mqtt_subscriber.last_reading
    }

@router.post("/test-connection")
def test_mqtt_connection(req: MQTTTestRequest):
    broker = req.broker or settings.MQTT_BROKER_HOST
    port = req.port or settings.MQTT_BROKER_PORT

    start_time = time.time()
    try:
        # Test TCP connection to broker host & port
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(5.0)
        sock.connect((broker, port))
        sock.close()
        latency_ms = round((time.time() - start_time) * 1000, 2)

        return {
            "success": True,
            "message": f"Koneksi ke MQTT Broker {broker}:{port} berhasil! (Latensi: {latency_ms} ms)",
            "latency_ms": latency_ms
        }
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Gagal menghubungkan ke MQTT Broker ({broker}:{port}): {str(e)}"
        )

