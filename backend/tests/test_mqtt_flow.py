import pytest
import json
import time
from app.mqtt.subscriber import MQTTSubscriber
from app.database.session import SessionLocal, init_db
from app.models.reading import TemperatureReading

def test_mqtt_payload_processing_logic():
    init_db()
    subscriber = MQTTSubscriber()
    db = SessionLocal()

    # Test processing a valid payload directly through subscriber logic
    payload = {
        "device_id": "ESP32_TP3SR_01",
        "temperature": 850.6,
        "unit": "C",
        "sensor": "Thermocouple Type K",
        "module": "MAX6675",
        "status": "normal",
        "sensor_status": "OK",
        "timestamp": "2026-11-10T19:10:00+07:00"
    }

    import asyncio
    asyncio.run(subscriber.process_temperature_reading(payload))

    # Verify that the reading was successfully parsed, validated, and stored in the database
    latest = db.query(TemperatureReading).filter(TemperatureReading.device_id == "ESP32_TP3SR_01").order_by(TemperatureReading.id.desc()).first()
    assert latest is not None
    assert latest.temperature == 850.6
    assert latest.sensor == "Thermocouple Type K"
    assert latest.module == "MAX6675"
    db.close()

