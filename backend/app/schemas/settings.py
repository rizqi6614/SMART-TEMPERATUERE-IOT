from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class SettingsModel(BaseModel):
    # Sensor settings
    sensor_name: Optional[str] = "Thermocouple Type K - Ruang Bakar 1"
    device_id: Optional[str] = "ESP32_TPS3R_01"
    location: Optional[str] = "Ruang Insinerator TPS3R"
    sensor_type: Optional[str] = "Thermocouple Type K"
    sensor_module: Optional[str] = "MAX6675"
    reading_interval: Optional[int] = 2
    sensor_status: Optional[str] = "ACTIVE"

    # Alarm thresholds
    temp_normal_min: Optional[float] = 0.0
    temp_normal_max: Optional[float] = 800.0
    temp_warning_max: Optional[float] = 1000.0
    temp_critical: Optional[float] = 1000.0
    hysteresis: Optional[float] = 5.0
    alarm_validation_duration: Optional[int] = 3
    sound_enabled: Optional[bool] = True

    # MQTT Settings
    mqtt_broker: Optional[str] = "broker.emqx.io"
    mqtt_port: Optional[int] = 1883
    mqtt_username: Optional[str] = ""
    mqtt_password: Optional[str] = ""
    mqtt_client_id: Optional[str] = "TPS3R_FastAPI_Subscriber_01"
    mqtt_topic_temp: Optional[str] = "tps3r/insinerator01/temperature"
    mqtt_topic_status: Optional[str] = "tps3r/insinerator01/status"
    mqtt_topic_heartbeat: Optional[str] = "tps3r/insinerator01/heartbeat"
    mqtt_qos: Optional[int] = 1
    mqtt_keepalive: Optional[int] = 60
    mqtt_use_tls: Optional[bool] = False

    # System parameters
    system_name: Optional[str] = "AKSARAUNINUS-TPS3R-BABAKANSARI"
    incinerator_name: Optional[str] = "Insinerator TPS3R Babakansari"
    timezone: Optional[str] = "Asia/Jakarta"
    date_format: Optional[str] = "DD/MM/YYYY HH:mm:ss"
    refresh_interval: Optional[int] = 2
    theme: Optional[str] = "light"
    is_demo_mode: Optional[bool] = False

    class Config:
        from_attributes = True

class DeviceStatusOut(BaseModel):
    device_id: str
    status: str
    ip_address: Optional[str] = "192.168.1.105"
    rssi: Optional[int] = -65
    ssid: Optional[str] = "TPS3R_INDUSTRIAL_WIFI"
    uptime_seconds: Optional[int] = 0
    firmware_version: Optional[str] = "1.0.0"
    is_demo_mode: bool
    last_heartbeat: Optional[datetime] = None

    class Config:
        from_attributes = True

