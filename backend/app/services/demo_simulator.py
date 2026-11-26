import asyncio
import random
import logging
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.database.session import SessionLocal
from app.models.settings import SystemConfiguration
from app.models.reading import TemperatureReading
from app.models.device import DeviceStatus
from app.services.alarm_service import AlarmService
from app.websocket.connection_manager import ws_manager

logger = logging.getLogger("demo_simulator")

class DemoSimulator:
    def __init__(self):
        self.is_running = False
        self.current_temp = 25.0
        self.target_temp = 30.0
        self.step_count = 0
        # Waktu terakhir data REAL diterima dari ESP32 via MQTT
        self.last_real_data_time: datetime = None

    def notify_real_data_received(self):
        """Dipanggil oleh MQTT subscriber setiap kali data ASLI dari ESP32 diterima."""
        self.last_real_data_time = datetime.utcnow()

    def _is_real_device_active(self) -> bool:
        """
        Cek apakah ESP32 asli sedang aktif mengirim data.
        Jika data nyata diterima dalam 30 detik terakhir → real device aktif.
        """
        if self.last_real_data_time is None:
            return False
        elapsed = (datetime.utcnow() - self.last_real_data_time).total_seconds()
        return elapsed < 30  # Anggap aktif jika data masuk < 30 detik yang lalu

    async def run(self):
        self.is_running = True
        logger.info("Demo Simulator task started.")

        while self.is_running:
            try:
                db: Session = SessionLocal()
                config = db.query(SystemConfiguration).first()
                is_demo = config.is_demo_mode if config else True

                # ---- KUNCI UTAMA: Jangan jalankan simulator jika ESP32 asli aktif ----
                if is_demo and not self._is_real_device_active():
                    self.step_count += 1

                    # Simulasi suhu rendah (ambient) saat tidak ada ESP32
                    if self.step_count % 20 == 0:
                        self.target_temp = random.uniform(20.0, 40.0)

                    diff = self.target_temp - self.current_temp
                    step = diff * 0.1 + random.uniform(-0.5, 0.5)
                    self.current_temp = max(0.0, min(100.0, self.current_temp + step))

                    temp_rounded = round(self.current_temp, 1)
                    delta = round(step, 1)
                    trend = "up" if delta > 0.2 else "down" if delta < -0.2 else "stable"

                    eval_status = await AlarmService.evaluate_reading(
                        db=db,
                        device_id="ESP32_TPS3R_01",
                        temperature=temp_rounded,
                        sensor_status="OK"
                    )

                    reading = TemperatureReading(
                        device_id="ESP32_TPS3R_01",
                        temperature=temp_rounded,
                        unit="C",
                        sensor="Thermocouple Type K",
                        module="MAX6675",
                        status=eval_status,
                        sensor_status="OK",
                        delta=delta,
                        trend=trend,
                        timestamp=datetime.utcnow()
                    )
                    db.add(reading)

                    dev_status = db.query(DeviceStatus).filter(
                        DeviceStatus.device_id == "ESP32_TPS3R_01"
                    ).first()
                    if dev_status:
                        dev_status.status = "ONLINE"
                        dev_status.is_demo_mode = True
                        dev_status.last_heartbeat = datetime.utcnow()
                        dev_status.uptime_seconds = (dev_status.uptime_seconds or 0) + 2

                    db.commit()

                    await ws_manager.broadcast({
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
                            "module": reading.module,
                            "is_demo": True
                        }
                    })

                elif self._is_real_device_active():
                    # ESP32 asli aktif – simulator diam, hanya log
                    if self.step_count % 10 == 0:
                        logger.info("Demo Simulator PAUSED – data nyata dari ESP32 sedang diterima.")

                db.close()
            except Exception as e:
                logger.error(f"Error in Demo Simulator cycle: {e}")

            await asyncio.sleep(2.5)

    def stop(self):
        self.is_running = False

demo_simulator = DemoSimulator()
