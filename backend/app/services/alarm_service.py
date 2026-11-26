from datetime import datetime
from sqlalchemy.orm import Session
from app.models.alarm import Alarm
from app.models.notification import Notification
from app.models.settings import SystemConfiguration
from app.websocket.connection_manager import ws_manager
import logging

logger = logging.getLogger("alarm_service")

# State cache per device
device_states = {}

class AlarmService:
    @staticmethod
    async def evaluate_reading(
        db: Session,
        device_id: str,
        temperature: float,
        sensor_status: str = "OK"
    ) -> str:
        """
        Evaluates temperature with state transition and hysteresis.
        Returns the current evaluated status string: NORMAL, WARNING, CRITICAL, SENSOR_ERROR.
        """
        # Fetch current system threshold configuration
        config = db.query(SystemConfiguration).first()
        if not config:
            w_thresh = 800.0
            c_thresh = 1000.0
            hysteresis = 5.0
        else:
            w_thresh = config.temp_normal_max
            c_thresh = config.temp_critical
            hysteresis = config.hysteresis

        prev_state = device_states.get(device_id, "NORMAL")
        current_state = prev_state

        # Check for sensor malfunction first
        if sensor_status != "OK":
            current_state = "SENSOR_ERROR"
            if prev_state != "SENSOR_ERROR":
                device_states[device_id] = "SENSOR_ERROR"
                alarm = Alarm(
                    device_id=device_id,
                    level="SENSOR_ERROR",
                    message="Kabel Thermocouple terputus atau modul MAX6675 mengalami kegagalan pembacaan.",
                    temperature=temperature,
                    is_acknowledged=False
                )
                db.add(alarm)
                db.flush()
                alarm_id = alarm.id

                notif = Notification(
                    title="Kegagalan Sensor MAX6675",
                    message=f"Sensor {device_id} melaporkan status {sensor_status}. Periksa kabel fisik thermocouple.",
                    level="SENSOR_ERROR",
                    temperature=temperature,
                    alarm_id=alarm_id,
                    is_read=False
                )
                db.add(notif)
                db.commit()

                await ws_manager.broadcast({
                    "type": "ALARM_TRIGGER",
                    "payload": {
                        "level": "SENSOR_ERROR",
                        "title": "Kegagalan Sensor MAX6675",
                        "message": f"Sensor {device_id} melaporkan status {sensor_status}. Periksa kabel fisik thermocouple.",
                        "temperature": temperature,
                        "alarm_id": alarm_id,
                        "created_at": datetime.utcnow().isoformat()
                    }
                })
            return current_state

        # Sensor is OK. Determine target status with hysteresis logic
        if prev_state == "CRITICAL":
            # Demote to WARNING only if temperature drops below (c_thresh - hysteresis)
            if temperature <= (c_thresh - hysteresis):
                if temperature <= (w_thresh - hysteresis):
                    current_state = "NORMAL"
                else:
                    current_state = "WARNING"
            else:
                current_state = "CRITICAL"

        elif prev_state == "WARNING":
            if temperature >= c_thresh:
                current_state = "CRITICAL"
            elif temperature <= (w_thresh - hysteresis):
                current_state = "NORMAL"
            else:
                current_state = "WARNING"

        elif prev_state == "SENSOR_ERROR":
            # Recovering from sensor error
            if temperature >= c_thresh:
                current_state = "CRITICAL"
            elif temperature >= w_thresh:
                current_state = "WARNING"
            else:
                current_state = "NORMAL"

            # Create recovery notification
            notif = Notification(
                title="Sensor Berhasil Pulih",
                message=f"Sensor {device_id} kembali membaca suhu normal ({temperature}°C).",
                level="INFO",
                temperature=temperature,
                is_read=False
            )
            db.add(notif)
            db.commit()

        else:  # prev_state == NORMAL
            if temperature >= c_thresh:
                current_state = "CRITICAL"
            elif temperature >= w_thresh:
                current_state = "WARNING"
            else:
                current_state = "NORMAL"

        # Check if state transition happened!
        if current_state != prev_state:
            device_states[device_id] = current_state
            logger.info(f"State transition for {device_id}: {prev_state} -> {current_state} (temp: {temperature}°C)")

            if current_state in ("WARNING", "CRITICAL"):
                is_crit = current_state == "CRITICAL"
                msg = (
                    f"Suhu insinerator mencapai {temperature}°C (Melampaui Batas Kritis {c_thresh}°C)!"
                    if is_crit
                    else f"Suhu insinerator mencapai {temperature}°C (Mendekati Batas Peringatan {w_thresh}°C)."
                )

                alarm = Alarm(
                    device_id=device_id,
                    level=current_state,
                    message=msg,
                    temperature=temperature,
                    is_acknowledged=False
                )
                db.add(alarm)
                db.flush()
                alarm_id = alarm.id

                notif = Notification(
                    title=f"Alarm Suhu {current_state}",
                    message=msg,
                    level=current_state,
                    temperature=temperature,
                    alarm_id=alarm_id,
                    is_read=False
                )
                db.add(notif)
                db.commit()

                # Broadcast to real-time clients
                await ws_manager.broadcast({
                    "type": "ALARM_TRIGGER",
                    "payload": {
                        "level": current_state,
                        "title": f"Alarm Suhu {current_state}",
                        "message": msg,
                        "temperature": temperature,
                        "alarm_id": alarm_id,
                        "created_at": datetime.utcnow().isoformat()
                    }
                })

            elif current_state == "NORMAL" and prev_state in ("WARNING", "CRITICAL"):
                # Transition back to NORMAL - record recovery
                notif = Notification(
                    title="Suhu Kembali Normal",
                    message=f"Suhu pembakaran insinerator telah stabil kembali di {temperature}°C.",
                    level="INFO",
                    temperature=temperature,
                    is_read=False
                )
                db.add(notif)
                db.commit()

        return current_state

