/*
 * ==============================================================================
 * SISTEM MONITORING SUHU INSINERATOR TPS3R BERBASIS IoT & ESP32
 * Sensor: Thermocouple Type K + Modul MAX6675 Cold-Junction Compensated ADC
 * Protokol: MQTT Mosquitto + WiFi
 * File: esp32_tp3sr.ino
 * ==============================================================================
 */

#include "config.h"
#include <PubSubClient.h>
#include <WiFi.h>
#include <max6675.h>

// Inisialisasi Objek MAX6675
MAX6675 thermocouple(PIN_MAX6675_SCK, PIN_MAX6675_CS, PIN_MAX6675_SO);

// Inisialisasi Klien WiFi & MQTT
WiFiClient espClient;
PubSubClient mqttClient(espClient);

// Variabel Penjadwalan Non-Blocking Millis
unsigned long lastTempReadTime = 0;
unsigned long lastHeartbeatTime = 0;
unsigned long lastMqttRetryTime = 0;
unsigned long mqttRetryInterval = 2000; // Exponential backoff awal 2 detik
const unsigned long maxMqttRetryInterval = 30000;

// Status Diagnostik Perangkat
int consecutiveSensorErrors = 0;
bool lastSensorStateOk = true;

// ------------------------------------------------------------------------------
// FUNGSI INSIALISASI WIFI
// ------------------------------------------------------------------------------
void setupWiFi() {
  delay(10);
  Serial.println();
  Serial.print("[WiFi] Menghubungkan ke SSID: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("[WiFi] Berhasil Terhubung!");
    Serial.print("[WiFi] Alamat IP ESP32: ");
    Serial.println(WiFi.localIP());
    Serial.print("[WiFi] Kekuatan Sinyal (RSSI): ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
  } else {
    Serial.println();
    Serial.println("[WiFi] Gagal terhubung dalam batas waktu, akan dicoba "
                   "ulang pada background loop.");
  }
}

// ------------------------------------------------------------------------------
// FUNGSI MQTT CALLBACK (UNTUK MENERIMA PERINTAH DARI BACKEND)
// ------------------------------------------------------------------------------
void mqttCallback(char *topic, byte *message, unsigned int length) {
  String messageStr = "";
  for (unsigned int i = 0; i < length; i++) {
    messageStr += (char)message[i];
  }
  Serial.print("[MQTT Callback] Topik: ");
  Serial.print(topic);
  Serial.print(" | Pesan: ");
  Serial.println(messageStr);

  // Respons perintah jika diperlukan (misal restart perintah kalibrasi)
  if (String(topic) == TOPIC_COMMAND) {
    if (messageStr.indexOf("REBOOT") >= 0) {
      Serial.println("[Command] Menerima instruksi Reboot dari server...");
      ESP.restart();
    }
  }
}

// ------------------------------------------------------------------------------
// FUNGSI KONEKSI MQTT DENGAN LAST WILL AND TESTAMENT (LWT) & EXPONENTIAL
// BACKOFF
// ------------------------------------------------------------------------------
void reconnectMQTT() {
  if (WiFi.status() != WL_CONNECTED) {
    return; // Tunggu WiFi stabil
  }

  unsigned long now = millis();
  if (now - lastMqttRetryTime < mqttRetryInterval) {
    return; // Belum saatnya retry (non-blocking)
  }
  lastMqttRetryTime = now;

  Serial.print("[MQTT] Menghubungkan ke Broker: ");
  Serial.print(MQTT_BROKER);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  // Konfigurasi Payload Last Will and Testament (LWT) Retained
  String lwtPayload = "{\"device_id\":\"" + String(DEVICE_ID) +
                      "\",\"status\":\"OFFLINE\",\"timestamp\":\"" +
                      String(millis()) + "\"}";

  bool connected = false;
  if (strlen(MQTT_USER) > 0) {
    connected =
        mqttClient.connect(DEVICE_ID, MQTT_USER, MQTT_PASS, TOPIC_STATUS,
                           1,    // QoS 1
                           true, // Retained = true
                           lwtPayload.c_str());
  } else {
    connected = mqttClient.connect(DEVICE_ID, TOPIC_STATUS,
                                   1,    // QoS 1
                                   true, // Retained = true
                                   lwtPayload.c_str());
  }

  if (connected) {
    Serial.println("[MQTT] Berhasil Terhubung ke Mosquitto Broker!");
    mqttRetryInterval = 2000; // Reset backoff

    // Publish status ONLINE dengan Retained = true
    String onlinePayload = "{\"device_id\":\"" + String(DEVICE_ID) +
                           "\",\"status\":\"ONLINE\",\"ip\":\"" +
                           WiFi.localIP().toString() +
                           "\",\"rssi\":" + String(WiFi.RSSI()) + "}";
    mqttClient.publish(TOPIC_STATUS, onlinePayload.c_str(), true);

    // Subscribe ke topic command
    mqttClient.subscribe(TOPIC_COMMAND);
  } else {
    Serial.print("[MQTT] Gagal terhubung, rc=");
    Serial.print(mqttClient.state());
    Serial.print(". Coba lagi dalam ");
    Serial.print(mqttRetryInterval / 1000);
    Serial.println(" detik.");

    // Gandakan interval (exponential backoff)
    mqttRetryInterval = min(mqttRetryInterval * 2, maxMqttRetryInterval);
  }
}

// ------------------------------------------------------------------------------
// FUNGSI PENGIRIMAN HEARTBEAT BERKALA
// ------------------------------------------------------------------------------
void sendHeartbeat() {
  if (!mqttClient.connected())
    return;

  unsigned long uptimeSeconds = millis() / 1000;
  String payload =
      "{\"device_id\":\"" + String(DEVICE_ID) + "\"," +
      "\"status\":\"ONLINE\"," + "\"ip\":\"" + WiFi.localIP().toString() +
      "\"," + "\"rssi\":" + String(WiFi.RSSI()) + "," + "\"ssid\":\"" +
      String(WIFI_SSID) + "\"," + "\"uptime\":" + String(uptimeSeconds) + "}";

  mqttClient.publish(TOPIC_HEARTBEAT, payload.c_str(), false);
  Serial.println("[Heartbeat] Dikirim: " + payload);
}

// ------------------------------------------------------------------------------
// FUNGSI MEMBACA SUHU MAX6675 & PUBLISH KE MQTT
// ------------------------------------------------------------------------------
void readAndPublishTemperature() {
  if (!mqttClient.connected())
    return;

  // Baca suhu dari IC MAX6675 (Resolusi 0.25°C)
  float tempC = thermocouple.readCelsius();

  // Validasi jika sensor terlepas atau nilai NaN
  if (isnan(tempC) || tempC < -20.0 || tempC > 1200.0) {
    consecutiveSensorErrors++;
    Serial.print("[Sensor Warning] Pembacaan tidak valid: ");
    Serial.println(tempC);

    if (consecutiveSensorErrors >= SENSOR_RETRY_LIMIT && lastSensorStateOk) {
      lastSensorStateOk = false;
      String errPayload = "{\"device_id\":\"" + String(DEVICE_ID) + "\"," +
                          "\"sensor_status\":\"ERROR\"," +
                          "\"message\":\"Kabel Thermocouple terputus atau "
                          "modul MAX6675 tidak merespons.\"}";
      mqttClient.publish(TOPIC_SENSOR, errPayload.c_str(), true);
      Serial.println("[Sensor Error Alert] Dikirim ke broker!");
    }
    return; // Jangan kirim suhu palsu / NaN ke topik temperatur!
  }

  // Jika pembacaan valid dan sebelumnya sensor error, pulihkan status
  consecutiveSensorErrors = 0;
  if (!lastSensorStateOk) {
    lastSensorStateOk = true;
    String recoverPayload = "{\"device_id\":\"" + String(DEVICE_ID) + "\"," +
                            "\"sensor_status\":\"OK\"," +
                            "\"message\":\"Sensor pulih dan membaca normal.\"}";
    mqttClient.publish(TOPIC_SENSOR, recoverPayload.c_str(), true);
  }

  // Evaluasi label status dasar
  String statusStr = "NORMAL";
  if (tempC >= 1000.0) {
    statusStr = "CRITICAL";
  } else if (tempC >= 800.0) {
    statusStr = "WARNING";
  }

  // Susun Payload JSON sesuai standar sistem
  String payload = "{\"device_id\":\"" + String(DEVICE_ID) + "\"," +
                   "\"temperature\":" + String(tempC, 2) + "," +
                   "\"unit\":\"C\"," + "\"sensor\":\"Thermocouple Type K\"," +
                   "\"module\":\"MAX6675\"," + "\"status\":\"" + statusStr +
                   "\"," + "\"sensor_status\":\"OK\"," + "\"timestamp\":\"" +
                   String(millis()) + "\"}";

  // Publish ke topik temperatur dengan QoS 1
  mqttClient.publish(TOPIC_TEMP, payload.c_str(), false);
  Serial.print("[Suhu Insinerator] ");
  Serial.print(tempC, 2);
  Serial.print(" °C | Status: ");
  Serial.println(statusStr);
}

// ------------------------------------------------------------------------------
// SETUP PROGRAM
// ------------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n========================================================");
  Serial.println("  AKSARAUNINUS-TP3SR-BABAKANSARI - ESP32 FIRMWARE        ");
  Serial.println("  Smart Temperature Monitoring System Insinerator        ");
  Serial.println("  Sensor MAX6675 + Thermocouple Type K                   ");
  Serial.println("========================================================");

  // Konfigurasi Server MQTT
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setBufferSize(512); // Pastikan buffer muat untuk JSON

  // Inisialisasi WiFi
  setupWiFi();

  // Tunggu chip MAX6675 stabil setelah power on (minimal 250ms)
  delay(500);
}

// ------------------------------------------------------------------------------
// LOOP UTAMA NON-BLOCKING
// ------------------------------------------------------------------------------
void loop() {
  // 1. Cek Koneksi WiFi otomatis
  if (WiFi.status() != WL_CONNECTED) {
    // WiFi terputus, coba reconnect tanpa blocking
    static unsigned long lastWifiCheck = 0;
    if (millis() - lastWifiCheck > 5000) {
      lastWifiCheck = millis();
      Serial.println(
          "[WiFi] Koneksi terputus, mencoba menghubungkan kembali...");
      WiFi.reconnect();
    }
  }

  // 2. Cek Koneksi MQTT
  if (!mqttClient.connected()) {
    reconnectMQTT();
  } else {
    mqttClient.loop(); // Handle incoming packets & keepalive ping
  }

  unsigned long currentMillis = millis();

  // 3. Penjadwalan Pembacaan Suhu
  if (currentMillis - lastTempReadTime >= INTERVAL_READ_TEMP) {
    lastTempReadTime = currentMillis;
    readAndPublishTemperature();
  }

  // 4. Penjadwalan Heartbeat
  if (currentMillis - lastHeartbeatTime >= INTERVAL_HEARTBEAT) {
    lastHeartbeatTime = currentMillis;
    sendHeartbeat();
  }
}
