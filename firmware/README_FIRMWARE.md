# Firmware ESP32 TPS3SR – Monitoring Suhu Insinerator

## Library yang Diperlukan

Install via **Arduino Library Manager** (Sketch → Include Library → Manage Libraries):

| Library | Author | Versi |
|---|---|---|
| `MAX6675 library` | Adafruit | Terbaru |
| `LiquidCrystal I2C` | Frank de Brabander | Terbaru |
| `PubSubClient` | Nick O'Leary | ≥ 2.8 |
| `ArduinoJson` | Benoit Blanchon | 6.x |
| `WiFiManager` | tzapu | ≥ 2.0 ← **BARU** |

Install via Arduino CLI:
```bash
arduino-cli lib install "MAX6675 library" "LiquidCrystal I2C" "PubSubClient" "ArduinoJson" "WiFiManager"
```

---

## Wiring / Koneksi Hardware

```
MAX6675:
  VCC  → 3V3 (ESP32)
  GND  → GND
  SCK  → GPIO 18
  CS   → GPIO 5
  SO   → GPIO 19

LCD I2C 16x2:
  VCC  → 5V (ESP32)
  GND  → GND
  SDA  → GPIO 21
  SCL  → GPIO 22

Buzzer Aktif:
  (+)  → GPIO 25
  (-)  → GND

Thermocouple Type K:
  Kabel Kuning → T+ (MAX6675)
  Kabel Merah  → T- (MAX6675)
```

---

## Konfigurasi (Edit di esp32_tps3r.ino)

```cpp
// === WAJIB DIUBAH ===
const char* WIFI_SSID     = "NAMA_WIFI_ANDA";      // Ganti dengan SSID WiFi
const char* WIFI_PASSWORD = "PASSWORD_WIFI_ANDA";   // Ganti dengan password

// Jika menggunakan Mosquitto broker lokal:
const char* MQTT_BROKER   = "192.168.1.100";        // IP komputer server
// Jika menggunakan broker publik:
const char* MQTT_BROKER   = "broker.emqx.io";       // Broker publik (untuk testing)
```

---

## Topik MQTT

| Topik | Deskripsi | QoS |
|---|---|---|
| `tps3r/insinerator01/temperature` | Data suhu JSON | 0 |
| `tps3r/insinerator01/status` | Status online/offline | 0 (retain) |
| `tps3r/insinerator01/heartbeat` | Heartbeat tiap 10 detik | 0 |
| `tps3r/insinerator01/command` | Perintah dari server (subscribe) | 0 |

---

## Format JSON Payload (Suhu)

```json
{
  "device_id": "ESP32_TPS3R_01",
  "temperature": 285.5,
  "unit": "C",
  "sensor": "Thermocouple Type K",
  "module": "MAX6675",
  "status": "WARNING",
  "sensor_status": "OK",
  "timestamp": "123456789"
}
```

**Mapping Status:**
| Status ESP32 | Nilai JSON |
|---|---|
| NORMAL | `"NORMAL"` |
| WASPADA | `"WARNING"` |
| BAHAYA | `"CRITICAL"` |
| ERROR_PROBE | `"SENSOR_ERROR"` |

---

## Perilaku Sistem

### Koneksi (Non-Blocking)
- Saat startup: ESP32 mencoba konek WiFi (timeout 10 detik), lalu konek MQTT
- Jika WiFi/MQTT terputus: otomatis mencoba reconnect setiap 5 detik
- Reconnect tidak memblokir pembacaan sensor, LCD, dan buzzer

### LCD Display
- Baris 1: `Suhu : 285.5°C`
- Baris 2: `Status: WASPADA`
- Saat error sensor: `Suhu : ---` / `Status: ERROR`

### Buzzer (Non-Blocking)
| Status | Interval Bunyi |
|---|---|
| NORMAL | Diam |
| WASPADA | Setiap 1000ms |
| BAHAYA | Setiap 200ms (cepat) |
| ERROR_PROBE | Setiap 500ms |

### Batas Suhu
| Batas | Nilai Default | Ubah di |
|---|---|---|
| T_WASPADA | 250°C | `esp32_tps3r.ino` baris ~54 |
| T_BAHAYA | 400°C | `esp32_tps3r.ino` baris ~55 |

### Interval
| Parameter | Nilai | Ubah di |
|---|---|---|
| Baca & publish suhu | 2000ms | `INTERVAL_READ` |
| Heartbeat | 10000ms | `INTERVAL_HEARTBEAT` |
| Reconnect WiFi/MQTT | 5000ms | `INTERVAL_RECONNECT` |

---

## Troubleshooting

| Masalah | Solusi |
|---|---|
| LCD tidak tampil | Coba ganti alamat I2C dari `0x27` ke `0x3F` |
| WiFi tidak konek | Periksa SSID & password, pastikan ESP32 dalam jangkauan |
| MQTT tidak konek | Periksa IP broker, port 1883, dan firewall |
| Suhu selalu 0 / ERROR | Periksa wiring MAX6675, pastikan thermocouple terpasang |
| Compiler error `ArduinoJson` | Pastikan versi 6.x bukan 7.x |

---

## Cara Upload ke ESP32

1. Buka Arduino IDE
2. Pilih Board: **ESP32 Dev Module**
3. Pilih Port COM yang sesuai
4. Upload `esp32_tps3r.ino`
5. Buka Serial Monitor (baud 115200) untuk melihat log
