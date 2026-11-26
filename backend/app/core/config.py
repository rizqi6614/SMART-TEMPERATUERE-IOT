import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "AKSARAUNINUS-TPS3R-BABAKANSARI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    # Security & JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "super_secret_jwt_key_tps3r_insinerator_2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Database: PostgreSQL (with fallback to SQLite; uses /tmp on Vercel read-only filesystem)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite:////tmp/insinerator_tp3sr.db" if os.getenv("VERCEL") else "sqlite:///./insinerator_tp3sr.db"
    )

    # MQTT Settings – shiftr.io broker
    MQTT_BROKER_HOST: str = os.getenv("MQTT_BROKER_HOST", "smartnose.cloud.shiftr.io")
    MQTT_BROKER_PORT: int = int(os.getenv("MQTT_BROKER_PORT", "1883"))
    MQTT_USERNAME: Optional[str] = os.getenv("MQTT_USERNAME", "smartnose")
    MQTT_PASSWORD: Optional[str] = os.getenv("MQTT_PASSWORD", "sPMWfLIuQ2JT72FV")
    MQTT_CLIENT_ID: str = os.getenv("MQTT_CLIENT_ID", "TPS3R_FastAPI_Subscriber_01")
    MQTT_KEEP_ALIVE: int = 60
    MQTT_USE_TLS: bool = os.getenv("MQTT_USE_TLS", "false").lower() == "true"

    # MQTT Topics
    MQTT_TOPIC_TEMP: str = "tps3r/insinerator01/temperature"
    MQTT_TOPIC_STATUS: str = "tps3r/insinerator01/status"
    MQTT_TOPIC_HEARTBEAT: str = "tps3r/insinerator01/heartbeat"
    MQTT_TOPIC_SENSOR: str = "tps3r/insinerator01/sensor"
    MQTT_TOPIC_CONFIG: str = "tps3r/insinerator01/config"
    MQTT_TOPIC_COMMAND: str = "tps3r/insinerator01/command"
    MQTT_TOPIC_RESPONSE: str = "tps3r/insinerator01/response"

    # Demo Simulation Mode – diset False agar tidak bercampur dengan data ESP32 nyata
    # Set True hanya jika tidak ada perangkat ESP32 (untuk testing)
    IS_DEMO_MODE: bool = os.getenv("IS_DEMO_MODE", "false").lower() == "true"

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()

