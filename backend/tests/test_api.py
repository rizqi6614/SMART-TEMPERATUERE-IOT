import pytest
import os

os.environ["TESTING"] = "true"

from fastapi.testclient import TestClient
from app.main import app
from app.database.session import init_db

client = TestClient(app)

@pytest.fixture(autouse=True)
def setup_db():
    init_db()

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "OPERATIONAL"

def test_login_flow():
    # Login as default admin
    response = client.post(
        "/api/auth/login",
        data={"username": "admin", "password": "admin123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["role"] == "ADMIN"

    # Test /auth/me with token
    token = data["access_token"]
    me_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert me_response.status_code == 200
    assert me_response.json()["username"] == "admin"

def test_dashboard_summary():
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert "total_readings" in data
    assert "device_status" in data
    assert data["device_status"]["device_id"] == "ESP32_TP3SR_01"

def test_temperature_endpoints():
    lat_res = client.get("/api/temperature/latest")
    assert lat_res.status_code == 200
    assert "temperature" in lat_res.json()

    hist_res = client.get("/api/temperature/history?limit=10")
    assert hist_res.status_code == 200
    assert "data" in hist_res.json()

    stat_res = client.get("/api/temperature/statistics")
    assert stat_res.status_code == 200
    assert "min_temp" in stat_res.json()
    assert "max_temp" in stat_res.json()

def test_device_status_and_info():
    st_res = client.get("/api/device/status")
    assert st_res.status_code == 200
    assert "status" in st_res.json()

    info_res = client.get("/api/device/info")
    assert info_res.status_code == 200
    assert info_res.json()["module"] == "MAX6675 Cold-Junction-Compensated K-Thermocouple-to-Digital Converter"
