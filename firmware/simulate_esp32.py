"""
==============================================================================
SIMULATOR PERANGKAT ESP32 INSINERATOR TP3SR (HARDWARE EMULATOR)
Mengirimkan paket telemetri MQTT dengan format identik dengan firmware asli.
==============================================================================
"""

import paho.mqtt.client as mqtt
import json
import time
import random
import sys

BROKER = "broker.emqx.io"
PORT = 1883
DEVICE_ID = "ESP32_TPS3R_01"

TOPIC_TEMP = "tps3r/insinerator01/temperature"
TOPIC_STATUS = "tps3r/insinerator01/status"
TOPIC_HEARTBEAT = "tps3r/insinerator01/heartbeat"
TOPIC_SENSOR = "tps3r/insinerator01/sensor"

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print(f"[*] Berhasil terhubung ke Broker MQTT ({BROKER}:{PORT})")
        # Kirim status ONLINE dengan Retained flag
        status_payload = {
            "device_id": DEVICE_ID,
            "status": "ONLINE",
            "ip": "192.168.1.105",
            "rssi": -62,
            "timestamp": time.time()
        }
        client.publish(TOPIC_STATUS, json.dumps(status_payload), qos=1, retain=True)
        print(f"[*] Status online diterbitkan ke {TOPIC_STATUS}")
    else:
        print(f"[!] Gagal terhubung ke broker, rc={rc}")

def send_temperature(client, temp_c, sensor_status="OK", note=""):
    status_label = "NORMAL"
    if temp_c >= 1000.0:
        status_label = "CRITICAL"
    elif temp_c >= 800.0:
        status_label = "WARNING"

    payload = {
        "device_id": DEVICE_ID,
        "temperature": round(temp_c, 2),
        "unit": "C",
        "sensor": "Thermocouple Type K",
        "module": "MAX6675",
        "status": status_label,
        "sensor_status": sensor_status,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S+07:00")
    }
    client.publish(TOPIC_TEMP, json.dumps(payload), qos=1)
    print(f"[+] Publish Suhu: {temp_c:.1f}°C | Status: {status_label} | Sensor: {sensor_status}")

def send_heartbeat(client, uptime_sec):
    payload = {
        "device_id": DEVICE_ID,
        "status": "ONLINE",
        "ip": "192.168.1.105",
        "rssi": random.randint(-68, -58),
        "ssid": "TP3SR_INDUSTRIAL_WIFI",
        "uptime": uptime_sec
    }
    client.publish(TOPIC_HEARTBEAT, json.dumps(payload), qos=0)
    print(f"[*] Heartbeat dikirim (Uptime: {uptime_sec}s, RSSI: {payload['rssi']} dBm)")

def run_interactive():
    print("=" * 65)
    print("  SIMULATOR ESP32 & MAX6675 INSINERATOR TP3SR")
    print("=" * 65)
    print(f"Broker: {BROKER}:{PORT}")
    print(f"Device ID: {DEVICE_ID}")
    print("-" * 65)

    client = mqtt.Client(client_id="Simulator_ESP32_TP3SR", clean_session=True)
    client.on_connect = on_connect

    # Atur Last Will and Testament (LWT)
    lwt_payload = json.dumps({"device_id": DEVICE_ID, "status": "OFFLINE"})
    client.will_set(TOPIC_STATUS, lwt_payload, qos=1, retain=True)

    try:
        client.connect(BROKER, PORT, 60)
        client.loop_start()
    except Exception as e:
        print(f"[!] Gagal menyambung ke broker: {e}")
        return

    time.sleep(1)

    print("\nPILIH MODE PENGUJIAN:")
    print("1. Kirim Suhu Normal (700°C - 780°C)")
    print("2. Kirim Suhu Peringatan / Warning (850°C - 920°C)")
    print("3. Kirim Suhu Kritis / Critical (1050°C - 1100°C)")
    print("4. Simulasikan Sensor Error (Kabel Thermocouple Putus)")
    print("5. Jalankan Siklus Pembakaran Otomatis Real-Time (60 detik)")
    print("6. Kirim Status Offline (ESP32 Mati / LWT)")
    print("0. Keluar")

    uptime = 100
    try:
        while True:
            choice = input("\nPilih menu [1-6/0]: ").strip()
            if choice == "1":
                temp = random.uniform(720.0, 780.0)
                send_temperature(client, temp)
                send_heartbeat(client, uptime)
                uptime += 2
            elif choice == "2":
                temp = random.uniform(860.0, 920.0)
                send_temperature(client, temp)
                send_heartbeat(client, uptime)
                uptime += 2
            elif choice == "3":
                temp = random.uniform(1050.0, 1120.0)
                send_temperature(client, temp)
                send_heartbeat(client, uptime)
                uptime += 2
            elif choice == "4":
                payload_err = {
                    "device_id": DEVICE_ID,
                    "sensor_status": "ERROR",
                    "message": "Kabel Thermocouple terputus atau modul MAX6675 tidak merespons."
                }
                client.publish(TOPIC_SENSOR, json.dumps(payload_err), qos=1, retain=True)
                send_temperature(client, 0.0, sensor_status="ERROR")
                print("[!] Paket Sensor Error berhasil dikirim.")
            elif choice == "5":
                print("\n[+] Menjalankan simulasi otomatis siklus pembakaran (Tekan Ctrl+C untuk berhenti)...")
                curr = 650.0
                target = 880.0
                for i in range(30):
                    diff = target - curr
                    curr += diff * 0.15 + random.uniform(-2.0, 2.0)
                    send_temperature(client, curr)
                    if i % 4 == 0:
                        send_heartbeat(client, uptime)
                    uptime += 2
                    time.sleep(2)
                print("[+] Siklus simulasi pembakaran selesai.")
            elif choice == "6":
                off_payload = json.dumps({"device_id": DEVICE_ID, "status": "OFFLINE"})
                client.publish(TOPIC_STATUS, off_payload, qos=1, retain=True)
                print("[*] Status OFFLINE diterbitkan ke broker.")
            elif choice == "0":
                break
            else:
                print("Pilihan tidak valid.")
    except KeyboardInterrupt:
        print("\nSimulator dihentikan.")
    finally:
        client.loop_stop()
        client.disconnect()
        print("[*] Selesai.")

if __name__ == "__main__":
    run_interactive()

