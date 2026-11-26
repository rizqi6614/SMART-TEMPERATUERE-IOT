from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import NullPool
from datetime import datetime, timedelta
import os
import random
import threading
from app.core.config import settings
from app.models.base import Base
from app.models.user import User
from app.models.settings import SystemConfiguration
from app.models.device import DeviceStatus
from app.models.reading import TemperatureReading
from app.models.notification import Notification
from app.models.alarm import Alarm
from app.core.security import get_password_hash

connect_args = {}
engine_kwargs = {}

database_url = settings.DATABASE_URL
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False, "timeout": 30}
    engine_kwargs = {
        "connect_args": connect_args,
        "poolclass": NullPool,
    }
else:
    engine_kwargs = {
        "connect_args": connect_args,
        "pool_pre_ping": True,
    }

engine = create_engine(database_url, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, expire_on_commit=False, bind=engine)

_db_init_lock = threading.Lock()
_db_initialized = False

def ensure_db_initialized():
    """Guarantees DB tables and default users exist even if ASGI lifespan did not run."""
    global _db_initialized
    needs_init = not _db_initialized
    if not needs_init and database_url.startswith("sqlite:////tmp/"):
        sqlite_path = database_url.replace("sqlite:///", "", 1)
        if not os.path.exists(sqlite_path):
            needs_init = True
    if needs_init:
        with _db_init_lock:
            if not _db_initialized or (
                database_url.startswith("sqlite:////tmp/")
                and not os.path.exists(database_url.replace("sqlite:///", "", 1))
            ):
                init_db()
                _db_initialized = True

def get_db():
    ensure_db_initialized()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    """Initializes tables and seeds default user, configuration, and sample telemetry"""
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()
    try:
        # 1. Seed Users
        admin_user = db.query(User).filter(User.username == "admin").first()
        if not admin_user:
            admin_user = User(
                username="admin",
                full_name="Budi Setiawan (Administrator)",
                hashed_password=get_password_hash("admin123"),
                role="ADMIN",
                is_active=True
            )
            db.add(admin_user)

        operator_user = db.query(User).filter(User.username == "operator").first()
        if not operator_user:
            operator_user = User(
                username="operator",
                full_name="Operator TPS3R",
                hashed_password=get_password_hash("operator123"),
                role="OPERATOR",
                is_active=True
            )
            db.add(operator_user)

        # 2. Seed System Configuration
        sys_config = db.query(SystemConfiguration).first()
        if not sys_config:
            sys_config = SystemConfiguration(
                is_demo_mode=settings.IS_DEMO_MODE
            )
            db.add(sys_config)

        # 3. Seed Device Status
        device_st = db.query(DeviceStatus).filter(
            (DeviceStatus.device_id == "ESP32_TPS3R_01") | (DeviceStatus.device_id == "ESP32_TP3SR_01")
        ).first()
        if not device_st:
            device_st = DeviceStatus(
                device_id="ESP32_TPS3R_01",
                status="ONLINE" if settings.IS_DEMO_MODE else "OFFLINE",
                is_demo_mode=settings.IS_DEMO_MODE,
                ip_address="192.168.1.105",
                rssi=-62,
                ssid="TPS3R_INDUSTRIAL_WIFI",
                uptime_seconds=3600
            )
            db.add(device_st)

        # 4. Seed initial historical data if table is completely empty
        count_readings = db.query(TemperatureReading).count()
        if count_readings == 0:
            now = datetime.utcnow()
            readings = []
            current_t = 650.0
            for i in range(60, 0, -1):
                ts = now - timedelta(minutes=i * 12)
                temp_delta = (random.random() - 0.45) * 8.0
                current_t = max(200.0, min(1050.0, current_t + temp_delta))

                status_str = "NORMAL"
                if current_t >= 1000.0:
                    status_str = "CRITICAL"
                elif current_t >= 800.0:
                    status_str = "WARNING"

                r = TemperatureReading(
                    device_id="ESP32_TPS3R_01",
                    temperature=round(current_t, 1),
                    unit="C",
                    sensor="Thermocouple Type K",
                    module="MAX6675",
                    status=status_str,
                    sensor_status="OK",
                    delta=round(temp_delta, 1),
                    trend="up" if temp_delta > 0 else "down",
                    timestamp=ts
                )
                readings.append(r)
            db.add_all(readings)

            # Add welcome notification
            notif = Notification(
                title="Sistem Monitoring Insinerator Aktif",
                message="Backend telemetri IoT dan database pengukuran siap beroperasi.",
                level="INFO",
                temperature=readings[-1].temperature if readings else 850.0,
                is_read=False
            )
            db.add(notif)

        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Database initialization error: {e}")
    finally:
        db.close()
