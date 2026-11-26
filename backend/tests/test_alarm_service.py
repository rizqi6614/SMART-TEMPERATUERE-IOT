import pytest
from app.database.session import SessionLocal, init_db
from app.services.alarm_service import AlarmService, device_states

@pytest.fixture
def anyio_backend():
    return 'asyncio'

@pytest.fixture(autouse=True)
def setup_database():
    init_db()
    device_states.clear()

@pytest.mark.anyio
async def test_alarm_state_transitions():
    db = SessionLocal()
    try:
        # 1. Normal temperature (e.g. 700°C)
        status1 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 700.0, "OK")
        assert status1 == "NORMAL"

        # 2. Temperature rises above warning threshold (850°C >= 800°C)
        status2 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 850.0, "OK")
        assert status2 == "WARNING"

        # 3. Temperature rises to critical (1020°C >= 1000°C)
        status3 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 1020.0, "OK")
        assert status3 == "CRITICAL"

        # 4. Hysteresis test: temperature drops to 998°C (still above 1000 - 5 = 995°C)
        status4 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 998.0, "OK")
        assert status4 == "CRITICAL"

        # 5. Temperature drops below hysteresis limit (990°C <= 995°C) -> demotes to WARNING
        status5 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 990.0, "OK")
        assert status5 == "WARNING"

        # 6. Sensor fault test
        status6 = await AlarmService.evaluate_reading(db, "TEST_ESP32", 0.0, "ERROR")
        assert status6 == "SENSOR_ERROR"
    finally:
        db.close()
