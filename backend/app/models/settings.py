from sqlalchemy import Column, Integer, Float, String, Boolean, DateTime
from datetime import datetime
from app.models.base import Base

class SystemConfiguration(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    
    # Sensor settings
    sensor_name = Column(String(100), default="Thermocouple Type K - Ruang Bakar 1")
    device_id = Column(String(50), default="ESP32_TPS3R_01")
    location = Column(String(100), default="Ruang Insinerator TPS3R")
    sensor_type = Column(String(50), default="Thermocouple Type K")
    sensor_module = Column(String(50), default="MAX6675")
    reading_interval = Column(Integer, default=2)
    sensor_status = Column(String(20), default="ACTIVE")

    # Alarm thresholds
    temp_normal_min = Column(Float, default=0.0)
    temp_normal_max = Column(Float, default=800.0)
    temp_warning_max = Column(Float, default=1000.0)
    temp_critical = Column(Float, default=1000.0)
    hysteresis = Column(Float, default=5.0)
    alarm_validation_duration = Column(Integer, default=3)
    sound_enabled = Column(Boolean, default=True)

    # MQTT Settings
    mqtt_broker = Column(String(100), default="smartnose.cloud.shiftr.io")
    mqtt_port = Column(Integer, default=1883)
    mqtt_username = Column(String(50), default="smartnose")
    mqtt_password = Column(String(100), default="")
    mqtt_client_id = Column(String(50), default="TPS3R_FastAPI_Subscriber_01")
    mqtt_topic_temp = Column(String(100), default="tps3r/insinerator01/temperature")
    mqtt_topic_status = Column(String(100), default="tps3r/insinerator01/status")
    mqtt_topic_heartbeat = Column(String(100), default="tps3r/insinerator01/heartbeat")
    mqtt_qos = Column(Integer, default=1)
    mqtt_keepalive = Column(Integer, default=60)
    mqtt_use_tls = Column(Boolean, default=False)

    # System parameters
    system_name = Column(String(150), default="AKSARAUNINUS-TPS3R-BABAKANSARI")
    incinerator_name = Column(String(100), default="Insinerator TPS3R Babakansari")
    timezone = Column(String(50), default="Asia/Jakarta")
    date_format = Column(String(50), default="DD/MM/YYYY HH:mm:ss")
    refresh_interval = Column(Integer, default=2)
    theme = Column(String(20), default="light")
    is_demo_mode = Column(Boolean, default=False)

    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

