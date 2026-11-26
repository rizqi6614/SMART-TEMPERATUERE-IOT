#ifndef CONFIG_H
#define CONFIG_H

// ==============================================================================
// KONFIGURASI WIFI & MQTT – INSINERATOR TPS3R SMART TEMPERATURE MONITORING
// ==============================================================================

// 1. Kredensial Jaringan WiFi
#define WIFI_SSID           "TPS3R_INDUSTRIAL_WIFI"    // Ganti dengan SSID WiFi Anda
#define WIFI_PASSWORD       "Insinerator2026!"         // Ganti dengan password WiFi Anda

// 2. Kredensial & Server MQTT Broker
#define MQTT_BROKER         "broker.emqx.io"           // Alamat IP / Host Broker Mosquitto
#define MQTT_PORT           1883                       // Port standar MQTT (1883)
#define MQTT_USER           ""                         // Username MQTT (kosongkan jika anonim)
#define MQTT_PASS           ""                         // Password MQTT (kosongkan jika anonim)
#define DEVICE_ID           "ESP32_TPS3R_01"           // ID Unik Perangkat ESP32

// 3. Konfigurasi Topik MQTT Standar
#define TOPIC_TEMP          "tps3r/insinerator01/temperature"
#define TOPIC_STATUS        "tps3r/insinerator01/status"
#define TOPIC_HEARTBEAT     "tps3r/insinerator01/heartbeat"
#define TOPIC_SENSOR        "tps3r/insinerator01/sensor"
#define TOPIC_COMMAND       "tps3r/insinerator01/command"

// 4. Pin SPI Hardware Modul MAX6675 ke ESP32 DevKit
// Pastikan pemasangan kabel jumper sesuai dengan pin GPIO berikut:
#define PIN_MAX6675_SCK     18   // SPI Clock (SCK)
#define PIN_MAX6675_CS      5    // Chip Select (CS / SS)
#define PIN_MAX6675_SO      19   // Serial Out / MISO (SO / DO)

// 5. Parameter Waktu & Interval Pengiriman (Non-Blocking Millis)
#define INTERVAL_READ_TEMP  2000   // Pembacaan & publish suhu setiap 2000 ms (2 detik)
#define INTERVAL_HEARTBEAT  10000  // Heartbeat ke broker setiap 10.000 ms (10 detik)
#define SENSOR_RETRY_LIMIT  3      // Toleransi pembacaan ulang sebelum menandai sensor error

#endif // CONFIG_H

