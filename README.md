# AKSARAUNINUS-TP3SR-BABAKANSARI – SMART TEMPERATURE MONITORING SYSTEM
### Sistem Monitoring Suhu Insinerator TP3SR Babakansari Berbasis IoT, ESP32, WiFi, MQTT & WebSocket
**Aksara Mahasiswa UNINUS 2026**

Aplikasi monitoring industri berbasis web kelas produksi untuk memantau suhu ruang pembakaran insinerator TP3SR secara real-time menggunakan mikrokontroler **ESP32 DevKit**, sensor **Thermocouple Type K**, modul konverter **MAX6675**, broker **Mosquitto MQTT**, backend **FastAPI**, basis data **PostgreSQL**, dan antarmuka web modern **React + Tailwind CSS + Recharts**.

---

## 1. ARSITEKTUR SISTEM

```
[Ruang Insinerator]
Thermocouple Type K  (0–1200 °C)
       │
       ▼ (T+/T-)
Modul MAX6675 (ADC SPI 12-Bit Cold-Junction)
       │
       ▼ (SCK: GPIO 18, CS: GPIO 5, SO: GPIO 19)
ESP32 DevKit V1 (Non-Blocking Millis, LWT Retained)
       │
       ▼ (WiFi 802.11 b/g/n)
MQTT Broker Mosquitto (Port 1883 / QoS 1)
  ├── tp3sr/insinerator01/temperature
  ├── tp3sr/insinerator01/status
  ├── tp3sr/insinerator01/heartbeat
  └── tp3sr/insinerator01/sensor
       │
       ▼ (Paho MQTT Subscriber)
FastAPI Backend (Validasi JSON Pydantic & Hysteresis Engine)
       │
       ├──► PostgreSQL Database (Histori, Alarm, Konfigurasi)
       │
       ▼ (WebSocket ws://.../ws/monitoring)
React Vite Dashboard (Gauge Meter, Recharts, Audio Alert & PDF/Excel Export)
```

---

## 2. SPESIFIKASI TEKNOLOGI

- **Frontend**: React.js 18, Vite, Tailwind CSS, Lucide React, Recharts, Axios, React Router v6, Web Audio API (Sirene Alert Sintetis).
- **Backend**: Python 3.11, FastAPI, Paho MQTT Client, WebSocket Manager, SQLAlchemy ORM, Pydantic v2, JWT Authentication (Bcrypt).
- **IoT Hardware**: ESP32 DevKit V1, Sensor Thermocouple Type K, Modul MAX6675 SPI.
- **Protokol IoT**: MQTT v3.1.1 (Mosquitto), WebSocket, HTTP REST API.
- **Database**: PostgreSQL 16 (didukung fallback SQLite otomatis untuk pengujian lokal).

---

## 3. SKEMA WIRING HARDWARE (MAX6675 ke ESP32)

| Pin Modul MAX6675 | Pin Board ESP32 | Warna Kabel Disarankan | Deskripsi Fungsi |
|---|---|---|---|
| **VCC** | **3V3** (atau VIN 5V) | Merah | Catu daya tegangan stabil 3.3V DC |
| **GND** | **GND** | Hitam | Ground referensi bersama |
| **SCK** | **GPIO 18** | Kuning | SPI Serial Clock |
| **CS / SS** | **GPIO 5** | Putih / Oranye | Chip Select (Active LOW) |
| **SO / DO** | **GPIO 19** | Hijau / Biru | Serial Data Output (MISO) |

### Terminal Probe Suhu:
- **T+** (Terminal Positif Probe): Kabel merah / kuning dari thermocouple.
- **T-** (Terminal Negatif Probe): Kabel biru / hitam dari thermocouple.

---

## 4. AKUN DEFAULT PENGUJIAN

| Peran (Role) | Username | Password | Hak Akses |
|---|---|---|---|
| **ADMINISTRATOR** | `admin` | `admin123` | Akses penuh, pengaturan ambang batas, kelola MQTT, kelola user, ekspor data |
| **OPERATOR** | `operator` | `operator123` | Monitoring real-time, grafik, acknowledge alarm, cetak laporan |

---

## 5. PANDUAN INSTALASI & MENJALANKAN SISTEM

### Opsi A: Menjalankan Menggunakan Docker Compose (Satu Perintah)

Pastikan Docker Desktop aktif di komputer Anda:

```bash
cd insinerator-tp3sr
docker-compose up --build -d
```

Layanan yang otomatis berjalan:
- **Dashboard Web**: `http://localhost:3000` (atau `http://IP_SERVER:3000`)
- **Backend FastAPI Docs**: `http://localhost:8000/docs`
- **Mosquitto MQTT Broker**: `localhost:1883`
- **PostgreSQL Database**: `localhost:5432`

---

### Opsi B: Menjalankan Secara Mandiri (Local Development)

#### 1. Menjalankan Backend FastAPI:
```bash
cd insinerator-tp3sr/backend

# Buat virtual environment (opsional) atau gunakan python sistem:
python -m pip install -r requirements.txt

# Jalankan server FastAPI:
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
*Database SQLite `insinerator_tp3sr.db` dan pengguna awal otomatis di-generate saat pertama kali start.*

#### 2. Menjalankan Frontend React Vite:
```bash
cd insinerator-tp3sr/frontend

# Instal dependensi frontend:
npm install

# Jalankan Vite Development Server:
npm run dev -- --host 0.0.0.0 --port 5173
```
*Akses dashboard melalui browser: `http://localhost:5173` atau dari perangkat HP/Laptop lain dalam WiFi yang sama: `http://IP_KOMPUTER:5173`.*

---

## 6. CARA FLASH FIRMWARE ESP32

1. Buka software **Arduino IDE**.
2. Masuk ke menu **Tools** -> **Manage Libraries...**, lalu instal:
   - `PubSubClient` by Nick O'Leary
   - `max6675` by Adafruit
3. Buka file `insinerator-tp3sr/firmware/esp32_tp3sr.ino`.
4. Sesuaikan file `config.h`:
   ```cpp
   #define WIFI_SSID       "NAMA_WIFI_ANDA"
   #define WIFI_PASSWORD   "PASSWORD_WIFI"
   #define MQTT_BROKER     "IP_SERVER_KOMPUTER" // Contoh: 192.168.1.50 atau broker.emqx.io
   ```
5. Pasang kabel USB ESP32 ke laptop, pilih board **DOIT ESP32 DEVKIT V1** dan Port COM yang terdeteksi.
6. Klik **Upload**. Buka Serial Monitor pada baud rate **115200** untuk melihat status koneksi.

---

## 7. FITUR UNGGULAN APLIKASI

1. **Gauge Meter Real-Time**:
   - Visualisasi jarum busur 240 derajat dinamis dengan gradasi warna industri.
   - Ambang batas normal (< 800°C), peringatan (800–1000°C), dan kritis (≥ 1000°C).
2. **Grafik Suhu Interaktif (Recharts)**:
   - Garis batas referensi warning dan kritis.
   - Pilihan rentang waktu: 1 Jam, 6 Jam, 12 Jam, 1 Hari, 1 Minggu, serta Filter Tanggal Kustom.
3. **Pusat Notifikasi & Alarm dengan Hysteresis**:
   - Mekanisme transisi status mencegah pengiriman alarm spam berulang.
   - Tombol Acknowledge alarm dan perekaman audit trail penanggung jawab.
   - Audio sirene browser Web Audio API yang dapat diaktifkan/dinonaktifkan operator.
4. **Mode Demo & Mode Real Device**:
   - Simulator fisik insinerator realistis saat perangkat keras ESP32 belum terpasang.
   - Switch instan ke mode Real Device melalui tab Pengaturan.
5. **Ekspor Data & Laporan**:
   - Unduh langsung format **Excel (.xlsx)** dan **CSV**.
   - Fitur Cetak Laporan (Print / PDF Ready) dengan rekapitulasi suhu min, max, rata-rata, dan histori alarm.
6. **Manajemen Pengguna & Keamanan**:
   - Enkripsi password menggunakan Bcrypt.
   - Token JWT untuk autentikasi route aman.
   - Hak akses berjenjang Administrator dan Operator.

---

## 8. PANDUAN PEMECAHAN MASALAH (TROUBLESHOOTING)

1. **Sensor Menampilkan "Sensor Error" atau "ERR"**:
   - Periksa kabel thermocouple T+ dan T-. Pastikan sekrup terpasang kencang.
   - Pastikan pin jumper SCK (GPIO 18), CS (GPIO 5), dan SO (GPIO 19) tidak tertukar.
2. **ESP32 Gagal Terhubung ke WiFi**:
   - Pastikan frekuensi WiFi adalah 2.4 GHz (ESP32 tidak mendukung WiFi 5 GHz).
   - Periksa kembali ketepatan SSID dan password di `config.h`.
3. **Status Perangkat di Web Menampilkan "Device Offline"**:
   - ESP32 mengirim heartbeat setiap 10 detik. Jika heartbeat tidak diterima dalam 30 detik atau ESP32 mati, server otomatis menandai status Offline via Last Will and Testament (LWT).
4. **WebSocket Terputus (Connecting...)**:
   - Pastikan backend port 8000 aktif dan tidak terblokir firewall Windows.

