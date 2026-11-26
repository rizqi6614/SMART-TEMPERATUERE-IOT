"""
==============================================================================
HEALTHCHECK & DIAGNOSTICS – AKSARAUNINUS-TP3SR-BABAKANSARI
Memverifikasi status operasional semua komponen sistem secara otomatis.
==============================================================================
"""

import sys
import time
import socket
import urllib.request
import json

def check_http(name, url):
    sys.stdout.write(f"[*] Memeriksa {name} ({url})... ")
    sys.stdout.flush()
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=4) as response:
            if response.status == 200:
                print("[\033[92mOK - AKTIF\033[0m]")
                return True
            else:
                print(f"[\033[93mWARNING - Status {response.status}\033[0m]")
                return False
    except Exception as e:
        print(f"[\033[91mGAGAL - {e}\033[0m]")
        return False

def check_port(name, host, port):
    sys.stdout.write(f"[*] Memeriksa Port {name} ({host}:{port})... ")
    sys.stdout.flush()
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(3.0)
        sock.connect((host, port))
        sock.close()
        print("[\033[92mOK - TERHUBUNG\033[0m]")
        return True
    except Exception as e:
        print(f"[\033[91mGAGAL - Tidak dapat terhubung\033[0m]")
        return False

def check_database():
    sys.stdout.write("[*] Memeriksa Integritas Database SQLAlchemy... ")
    sys.stdout.flush()
    try:
        from backend.app.database.session import SessionLocal
        from backend.app.models.reading import TemperatureReading
        from backend.app.models.user import User

        db = SessionLocal()
        total_readings = db.query(TemperatureReading).count()
        total_users = db.query(User).count()
        db.close()
        print(f"[\033[92mOK - {total_readings} Data Suhu, {total_users} Pengguna\033[0m]")
        return True
    except Exception as e:
        print(f"[\033[91mGAGAL - {e}\033[0m]")
        return False

def run_diagnostics():
    print("=" * 70)
    print("  DIAGNOSTIK SISTEM: AKSARAUNINUS-TP3SR-BABAKANSARI")
    print("  Waktu:", time.strftime("%Y-%m-%d %H:%M:%S WIB"))
    print("=" * 70)

    results = []

    # 1. Backend Server
    results.append(check_http("Backend FastAPI (REST API)", "http://localhost:8000/"))

    # 2. Frontend Server
    results.append(check_http("Frontend Web Dashboard (Vite React)", "http://localhost:5173/"))

    # 3. Backend Port 8000
    results.append(check_port("FastAPI Server", "localhost", 8000))

    # 4. Frontend Port 5173
    results.append(check_port("Vite React Server", "localhost", 5173))

    # 5. MQTT Broker
    results.append(check_port("MQTT Broker (Mosquitto/EMQX)", "broker.emqx.io", 1883))

    # 6. Database Verification
    results.append(check_database())

    print("-" * 70)
    passed = sum(1 for r in results if r)
    total = len(results)

    if passed == total:
        print(f"\033[92m[V] SEMUA SISTEM ({passed}/{total}) BEROPERASI NORMAL DAN SIAP DIGUNAKAN!\033[0m")
    else:
        print(f"\033[93m[!] {passed}/{total} Komponen aktif. Periksa log untuk komponen yang gagal.\033[0m")
    print("=" * 70)

if __name__ == "__main__":
    run_diagnostics()

