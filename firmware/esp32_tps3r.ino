/*
  ============================================================
  TPS3SR – Monitoring Suhu Insinerator (Full Version + WiFiManager)
  ============================================================
  Board   : ESP32 DevKit (pilih "ESP32 Dev Module")

  Library yang dibutuhkan (install via Arduino Library Manager):
    1. "MAX6675 library"      – Adafruit
    2. "LiquidCrystal I2C"   – Frank de Brabander
    3. "PubSubClient"         – Nick O'Leary
    4. "ArduinoJson"          – Benoit Blanchon  (versi 6.x)
    5. "WiFiManager"          – tzapu  ← BARU (untuk konfigurasi WiFi via web portal)
    6. "Preferences"          – built-in ESP32 Arduino core (untuk simpan config MQTT)

  Install via Arduino CLI:
    arduino-cli lib install "MAX6675 library" "LiquidCrystal I2C" "PubSubClient" "ArduinoJson" "WiFiManager"

  ============================================================
  Wiring / Koneksi Hardware:
    MAX6675 : VCC->3V3  GND->GND  SCK->GPIO18  CS->GPIO5  SO->GPIO19
    LCD I2C : VCC->5V   GND->GND  SDA->GPIO21  SCL->GPIO22
    Buzzer  : (+)->GPIO25  (-)->GND
    Tombol  : (+)->GPIO0   (-)->GND  (tombol BOOT bawaan ESP32 untuk reset WiFi)
    Thermocouple K : kabel kuning -> T+  kabel merah -> T-

  ============================================================
  CARA KONFIGURASI WIFI (Pertama Kali / Setelah Reset):
  ============================================================
    1. Nyalakan ESP32 – LCD tampil "Config Mode" dan "TPS3R-Setup"
    2. Hubungkan HP/Laptop ke WiFi hotspot ESP32: "TPS3R-Setup"
       (tanpa password)
    3. Browser otomatis membuka halaman konfigurasi (atau buka 192.168.4.1)
    4. Pilih "Configure WiFi" → pilih jaringan WiFi Anda → masukkan password
    5. Klik "Save" → ESP32 restart otomatis dan terhubung ke WiFi pilihan
    6. Konfigurasi tersimpan permanen (tidak hilang walau mati listrik)

  CARA RESET KONFIGURASI WIFI (Ganti WiFi):
    - Tahan tombol BOOT (GPIO0) selama 5 detik saat ESP32 menyala
    - LCD tampil "Reset WiFi Config" lalu ESP32 masuk mode konfigurasi lagi

  ============================================================
*/

#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <max6675.h>
#include <WiFi.h>
#include <WiFiManager.h>          // tzapu/WiFiManager
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>          // Simpan konfigurasi MQTT ke flash

// ============================================================
// PIN HARDWARE
// ============================================================
const int PIN_SCK    = 18;   // MAX6675 SCK
const int PIN_CS     = 5;    // MAX6675 CS
const int PIN_SO     = 19;   // MAX6675 SO/MISO
const int PIN_BUZZER = 25;   // Buzzer aktif
const int PIN_RESET  = 0;    // Tombol BOOT ESP32 (untuk reset WiFi config)

// ============================================================
// KONFIGURASI MQTT BROKER – shiftr.io
// (tersimpan di flash via Preferences, bisa diubah via portal)
// ============================================================
#define DEFAULT_MQTT_BROKER  "smartnose.cloud.shiftr.io"
#define DEFAULT_MQTT_PORT    "1883"
#define DEFAULT_MQTT_USER    "smartnose"
#define DEFAULT_MQTT_PASS    "sPMWfLIuQ2JT72FV"
#define DEFAULT_DEVICE_ID    "ESP32_TPS3R_01"

// Buffer untuk nilai MQTT yang dibaca dari Preferences
char mqtt_broker[64]  = DEFAULT_MQTT_BROKER;
char mqtt_port[8]     = DEFAULT_MQTT_PORT;
char mqtt_user[32]    = DEFAULT_MQTT_USER;
char mqtt_pass[64]    = DEFAULT_MQTT_PASS;
char device_id[32]    = DEFAULT_DEVICE_ID;

// Topik MQTT (tetap hardcoded, tidak perlu diubah user)
const char* TOPIC_TEMP      = "tps3r/insinerator01/temperature";
const char* TOPIC_STATUS    = "tps3r/insinerator01/status";
const char* TOPIC_HEARTBEAT = "tps3r/insinerator01/heartbeat";

// ============================================================
// BATAS SUHU
// ============================================================
const float T_WASPADA = 250.0;
const float T_BAHAYA  = 400.0;

// ============================================================
// INTERVAL WAKTU (ms)
// ============================================================
const unsigned long INTERVAL_READ      = 2000;
const unsigned long INTERVAL_HEARTBEAT = 10000;
const unsigned long INTERVAL_RECONNECT = 5000;
const unsigned long RESET_HOLD_MS      = 5000;   // Tahan 5 detik untuk reset WiFi

// ============================================================
// OBJEK LIBRARY
// ============================================================
MAX6675 thermocouple(PIN_SCK, PIN_CS, PIN_SO);
LiquidCrystal_I2C lcd(0x27, 16, 2);   // Ganti 0x3F jika LCD tidak tampil

WiFiClient   espClient;
PubSubClient mqttClient(espClient);
Preferences  prefs;

// ============================================================
// VARIABEL STATUS & TIMER
// ============================================================
enum Status { NORMAL, WASPADA, BAHAYA, ERROR_PROBE };
Status statusSensor = NORMAL;

float lastTemperature  = 0.0;
bool  mqttConnected    = false;
bool  wifiConnected    = false;
bool  wifiManagerDone  = false;

unsigned long tRead      = 0;
unsigned long tHeartbeat = 0;
unsigned long tBeep      = 0;
unsigned long tReconnect = 0;
unsigned long tBtnPress  = 0;
bool beepOn   = false;
bool btnWas   = HIGH;

// ============================================================
// FUNGSI LCD HELPER
// ============================================================
void tulisBaris(uint8_t baris, const char* teks) {
  lcd.setCursor(0, baris);
  lcd.print(teks);
  for (int i = strlen(teks); i < 16; i++) lcd.print(' ');
}

void tampil(float t) {
  char l1[17], l2[17];
  if (statusSensor == ERROR_PROBE) {
    snprintf(l1, sizeof(l1), "Suhu : ---");
    snprintf(l2, sizeof(l2), "Status: ERROR");
  } else {
    const char* nama[] = { "NORMAL", "WASPADA", "BAHAYA" };
    snprintf(l1, sizeof(l1), "Suhu : %.1f%cC", t, 223);
    snprintf(l2, sizeof(l2), "Status: %s", nama[(int)statusSensor]);
  }
  tulisBaris(0, l1);
  tulisBaris(1, l2);
}

void tampilKoneksi(const char* baris1, const char* baris2) {
  tulisBaris(0, baris1);
  tulisBaris(1, baris2);
}

// ============================================================
// SIMPAN & BACA KONFIGURASI MQTT DARI FLASH (Preferences)
// ============================================================
void saveConfig() {
  prefs.begin("tps3r-cfg", false);
  prefs.putString("broker",    mqtt_broker);
  prefs.putString("port",      mqtt_port);
  prefs.putString("user",      mqtt_user);
  prefs.putString("pass",      mqtt_pass);
  prefs.putString("device_id", device_id);
  prefs.end();
  Serial.println("[Config] Konfigurasi MQTT disimpan ke flash.");
}

void loadConfig() {
  prefs.begin("tps3r-cfg", true);
  String broker = prefs.getString("broker",    DEFAULT_MQTT_BROKER);
  String port   = prefs.getString("port",      DEFAULT_MQTT_PORT);
  String user   = prefs.getString("user",      DEFAULT_MQTT_USER);
  String pass   = prefs.getString("pass",      DEFAULT_MQTT_PASS);
  String devid  = prefs.getString("device_id", DEFAULT_DEVICE_ID);
  prefs.end();

  broker.toCharArray(mqtt_broker, sizeof(mqtt_broker));
  port.toCharArray(mqtt_port,     sizeof(mqtt_port));
  user.toCharArray(mqtt_user,     sizeof(mqtt_user));
  pass.toCharArray(mqtt_pass,     sizeof(mqtt_pass));
  devid.toCharArray(device_id,    sizeof(device_id));

  Serial.printf("[Config] Broker: %s:%s | User: %s | DeviceID: %s\n",
                mqtt_broker, mqtt_port, mqtt_user, device_id);
}

// ============================================================
// WIFIMANAGER – SETUP PORTAL KONFIGURASI
// ============================================================
// Callback saat masuk mode AP konfigurasi
void cbConfigMode(WiFiManager* myWiFiManager) {
  Serial.println("[WiFiManager] Masuk mode konfigurasi AP!");
  Serial.print("[WiFiManager] SSID hotspot: ");
  Serial.println(myWiFiManager->getConfigPortalSSID());

  // Tampilkan info di LCD
  tampilKoneksi("Config Mode:", "TPS3R-Setup");
  delay(1500);
  tampilKoneksi("Buka browser:", "192.168.4.1");
}

// Callback saat berhasil tersimpan (tombol Save di portal)
void cbSaveConfig() {
  Serial.println("[WiFiManager] Konfigurasi disimpan.");
  wifiManagerDone = true;
}

bool startWiFiManager() {
  WiFiManager wm;

  // --- Parameter MQTT Tambahan di Portal ---
  // Ini memungkinkan pengguna mengubah broker MQTT dari halaman portal
  WiFiManagerParameter p_broker("broker",    "MQTT Broker",    mqtt_broker, 64);
  WiFiManagerParameter p_port(  "port",      "MQTT Port",      mqtt_port,   8);
  WiFiManagerParameter p_user(  "user",      "MQTT Username",  mqtt_user,   32);
  WiFiManagerParameter p_pass(  "pass",      "MQTT Password",  mqtt_pass,   64);
  WiFiManagerParameter p_devid( "device_id", "Device ID",      device_id,   32);

  wm.addParameter(&p_broker);
  wm.addParameter(&p_port);
  wm.addParameter(&p_user);
  wm.addParameter(&p_pass);
  wm.addParameter(&p_devid);

  wm.setAPCallback(cbConfigMode);
  wm.setSaveConfigCallback(cbSaveConfig);

  wm.setConfigPortalTimeout(180);       // Tutup portal setelah 3 menit jika tidak ada input
  wm.setConnectTimeout(20);             // Timeout koneksi WiFi 20 detik
  wm.setMinimumSignalQuality(10);       // Filter jaringan sinyal sangat lemah
  wm.setTitle("TPS3R WiFi Setup");      // Judul di halaman portal
  wm.setClass("invert");                // Tema gelap di portal (opsional)

  Serial.println("[WiFiManager] Mencoba konek WiFi tersimpan / membuka portal...");
  tampilKoneksi("Connecting...", "WiFi Setup");

  // autoConnect: jika ada WiFi tersimpan → konek langsung
  //              jika tidak ada → buka AP "TPS3R-Setup"
  bool connected = wm.autoConnect("TPS3R-Setup");   // Hotspot tanpa password

  if (connected) {
    Serial.print("[WiFi] Terhubung! IP: ");
    Serial.println(WiFi.localIP());

    char ipStr[20];
    WiFi.localIP().toString().toCharArray(ipStr, sizeof(ipStr));
    tampilKoneksi("WiFi Terhubung!", ipStr);
    delay(1500);

    // Simpan nilai parameter MQTT jika ada perubahan dari portal
    if (wifiManagerDone) {
      strncpy(mqtt_broker, p_broker.getValue(), sizeof(mqtt_broker));
      strncpy(mqtt_port,   p_port.getValue(),   sizeof(mqtt_port));
      strncpy(mqtt_user,   p_user.getValue(),   sizeof(mqtt_user));
      strncpy(mqtt_pass,   p_pass.getValue(),   sizeof(mqtt_pass));
      strncpy(device_id,   p_devid.getValue(),  sizeof(device_id));
      saveConfig();
    }
    return true;
  } else {
    Serial.println("[WiFi] Timeout / Tidak terhubung – mode offline.");
    tampilKoneksi("WiFi Timeout", "Mode Offline");
    delay(1500);
    return false;
  }
}

// ============================================================
// CEK TOMBOL RESET WIFI (Tahan 5 detik)
// ============================================================
void cekTombolReset(unsigned long now) {
  bool btnNow = digitalRead(PIN_RESET);  // LOW = ditekan

  if (btnNow == LOW && btnWas == HIGH) {
    // Tombol baru ditekan
    tBtnPress = now;
    Serial.println("[Btn] Tombol BOOT ditekan...");
  }

  if (btnNow == LOW && (now - tBtnPress >= RESET_HOLD_MS)) {
    // Sudah ditahan 5 detik → reset WiFi
    Serial.println("[Btn] Reset WiFi Config! Restart ESP32...");
    tampilKoneksi("Reset WiFi", "Restarting...");
    delay(1000);

    WiFiManager wm;
    wm.resetSettings();   // Hapus SSID & password tersimpan
    delay(500);
    ESP.restart();
  }

  btnWas = btnNow;
}

// ============================================================
// FUNGSI MQTT
// ============================================================
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  Serial.print("[MQTT] Pesan dari: ");
  Serial.print(topic);
  Serial.print(" | ");
  for (unsigned int i = 0; i < length; i++) Serial.print((char)payload[i]);
  Serial.println();
}

void publishOnline() {
  StaticJsonDocument<128> doc;
  doc["device_id"] = device_id;
  doc["status"]    = "ONLINE";
  doc["ip"]        = WiFi.localIP().toString();
  char buf[128];
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_STATUS, buf, true);
  Serial.println("[MQTT] Status ONLINE dipublish.");
}

bool connectMQTT() {
  if (mqttClient.connected()) return true;
  if (!wifiConnected) return false;

  int portInt = atoi(mqtt_port);
  mqttClient.setServer(mqtt_broker, portInt);
  mqttClient.setCallback(mqttCallback);
  mqttClient.setKeepAlive(30);
  mqttClient.setSocketTimeout(10);

  Serial.printf("[MQTT] Konek ke %s:%d sebagai %s\n", mqtt_broker, portInt, device_id);
  tampilKoneksi("Connecting MQTT", mqtt_broker);

  // LWT payload
  StaticJsonDocument<128> lwtDoc;
  lwtDoc["device_id"] = device_id;
  lwtDoc["status"]    = "OFFLINE";
  char lwtBuf[128];
  serializeJson(lwtDoc, lwtBuf);

  String clientId = String(device_id) + "_" + String(millis());

  bool ok;
  if (strlen(mqtt_user) > 0) {
    ok = mqttClient.connect(clientId.c_str(), mqtt_user, mqtt_pass,
                             TOPIC_STATUS, 0, true, lwtBuf);
  } else {
    ok = mqttClient.connect(clientId.c_str(), NULL, NULL,
                             TOPIC_STATUS, 0, true, lwtBuf);
  }

  if (ok) {
    mqttConnected = true;
    Serial.println("[MQTT] Terhubung!");
    mqttClient.subscribe("tps3r/insinerator01/command");
    publishOnline();
    tampilKoneksi("MQTT Terhubung!", "");
    delay(800);
    return true;
  } else {
    mqttConnected = false;
    Serial.printf("[MQTT] GAGAL (rc=%d)\n", mqttClient.state());
    tampilKoneksi("MQTT GAGAL", "Coba lagi...");
    delay(800);
    return false;
  }
}

// ============================================================
// PUBLISH SUHU
// ============================================================
void publishTemperature(float temperature) {
  if (!mqttClient.connected()) return;

  const char* statusStr;
  switch (statusSensor) {
    case NORMAL:        statusStr = "NORMAL";       break;
    case WASPADA:       statusStr = "WARNING";       break;
    case BAHAYA:        statusStr = "CRITICAL";      break;
    case ERROR_PROBE:   statusStr = "SENSOR_ERROR";  break;
    default:            statusStr = "UNKNOWN";        break;
  }
  const char* sensorOk = (statusSensor == ERROR_PROBE) ? "ERROR" : "OK";

  StaticJsonDocument<256> doc;
  doc["device_id"]     = device_id;
  doc["temperature"]   = (statusSensor == ERROR_PROBE) ? 0.0 : temperature;
  doc["unit"]          = "C";
  doc["sensor"]        = "Thermocouple Type K";
  doc["module"]        = "MAX6675";
  doc["status"]        = statusStr;
  doc["sensor_status"] = sensorOk;
  doc["timestamp"]     = String(millis());

  char payload[256];
  serializeJson(doc, payload);

  bool ok = mqttClient.publish(TOPIC_TEMP, payload);
  Serial.printf("[MQTT] Publish %s | %s | %.1f°C\n",
                TOPIC_TEMP, ok ? "OK" : "GAGAL", temperature);
}

// ============================================================
// PUBLISH HEARTBEAT
// ============================================================
void publishHeartbeat() {
  if (!mqttClient.connected()) return;

  StaticJsonDocument<128> doc;
  doc["device_id"] = device_id;
  doc["uptime_ms"] = millis();
  doc["wifi_rssi"] = WiFi.RSSI();
  doc["status"]    = "ONLINE";
  doc["ssid"]      = WiFi.SSID();

  char buf[128];
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_HEARTBEAT, buf);
  Serial.printf("[MQTT] Heartbeat | Uptime:%lus | RSSI:%d\n",
                millis() / 1000, WiFi.RSSI());
}

// ============================================================
// BUZZER (Non-Blocking)
// ============================================================
void bunyiTask(unsigned long now) {
  unsigned long interval;
  switch (statusSensor) {
    case NORMAL:
      digitalWrite(PIN_BUZZER, LOW);
      beepOn = false;
      return;
    case WASPADA:      interval = 1000; break;
    case BAHAYA:       interval = 200;  break;
    case ERROR_PROBE:  interval = 500;  break;
    default:           interval = 500;  break;
  }
  if (now - tBeep >= interval) {
    tBeep  = now;
    beepOn = !beepOn;
    digitalWrite(PIN_BUZZER, beepOn ? HIGH : LOW);
  }
}

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  Serial.println("\n========================================");
  Serial.println("  TPS3SR – Monitoring Suhu Insinerator");
  Serial.println("    + WiFiManager Edition");
  Serial.println("========================================");

  // Setup pin
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  pinMode(PIN_RESET, INPUT_PULLUP);   // Tombol BOOT (GPIO0)

  // Setup LCD
  Wire.begin(21, 22);
  lcd.begin();
  lcd.backlight();
  tulisBaris(0, "TPS3R Monitoring");
  tulisBaris(1, "Initializing...");
  delay(1500);

  // MAX6675 stabil
  delay(500);

  // Muat konfigurasi MQTT dari flash
  loadConfig();

  // ---- WiFiManager ----
  // Jika tombol BOOT ditekan saat startup → langsung reset WiFi
  if (digitalRead(PIN_RESET) == LOW) {
    Serial.println("[Startup] Tombol BOOT ditekan saat startup → Reset WiFi Config.");
    tampilKoneksi("Reset WiFi", "Config...");
    delay(1000);
    WiFiManager wm;
    wm.resetSettings();
  }

  // Mulai WiFiManager (sambung WiFi atau buka portal)
  wifiConnected = startWiFiManager();

  // Konek MQTT jika WiFi berhasil
  if (wifiConnected) {
    connectMQTT();
  }

  Serial.println("[System] Setup selesai. Loop dimulai...");
  if (wifiConnected) {
    char ipStr[20];
    WiFi.localIP().toString().toCharArray(ipStr, sizeof(ipStr));
    tampilKoneksi("IP:", ipStr);
    delay(1000);
  }
}

// ============================================================
// LOOP UTAMA
// ============================================================
void loop() {
  unsigned long now = millis();

  // ---- Cek tombol reset WiFi (tahan 5 detik) ----
  cekTombolReset(now);

  // ---- Monitor koneksi WiFi ----
  if (WiFi.status() != WL_CONNECTED) {
    if (wifiConnected) {
      wifiConnected = false;
      mqttConnected = false;
      Serial.println("[WiFi] Koneksi terputus! Mencoba reconnect...");
      tampilKoneksi("WiFi Terputus!", "Reconnecting..");
    }
    if (now - tReconnect >= INTERVAL_RECONNECT) {
      tReconnect = now;
      // Coba reconnect sederhana tanpa membuka portal
      WiFi.reconnect();
      delay(500);
      if (WiFi.status() == WL_CONNECTED) {
        wifiConnected = true;
        char ipStr[20];
        WiFi.localIP().toString().toCharArray(ipStr, sizeof(ipStr));
        Serial.printf("[WiFi] Reconnect OK! IP: %s\n", ipStr);
        tampilKoneksi("WiFi Kembali!", ipStr);
        delay(1000);
      }
    }
  } else if (!wifiConnected) {
    wifiConnected = true;
  }

  // ---- Monitor koneksi MQTT ----
  if (wifiConnected && !mqttClient.connected()) {
    if (mqttConnected) {
      mqttConnected = false;
      Serial.println("[MQTT] Koneksi terputus!");
    }
    if (now - tReconnect >= INTERVAL_RECONNECT) {
      tReconnect = now;
      connectMQTT();
    }
  }

  // ---- Proses pesan MQTT masuk ----
  if (mqttClient.connected()) {
    mqttClient.loop();
  }

  // ---- Baca suhu & publish ----
  if (now - tRead >= INTERVAL_READ) {
    tRead = now;

    float t = thermocouple.readCelsius();

    if (isnan(t) || t <= 0.0) {
      statusSensor = ERROR_PROBE;
    } else if (t >= T_BAHAYA) {
      statusSensor = BAHAYA;
    } else if (t >= T_WASPADA) {
      statusSensor = WASPADA;
    } else {
      statusSensor = NORMAL;
    }

    lastTemperature = (statusSensor == ERROR_PROBE) ? 0.0 : t;

    tampil(lastTemperature);

    Serial.printf("[Sensor] Suhu:%.2f°C | Status:%d | MQTT:%s | WiFi:%s\n",
                  t, (int)statusSensor,
                  mqttClient.connected() ? "ON" : "OFF",
                  WiFi.status() == WL_CONNECTED ? "ON" : "OFF");

    publishTemperature(lastTemperature);
  }

  // ---- Heartbeat ----
  if (now - tHeartbeat >= INTERVAL_HEARTBEAT) {
    tHeartbeat = now;
    publishHeartbeat();
  }

  // ---- Buzzer ----
  bunyiTask(now);
}

// ============================================================
// RINGKASAN FITUR:
// ============================================================
// 1. WiFiManager: ESP32 buka hotspot "TPS3R-Setup" jika WiFi belum dikonfigurasi
//    → Buka 192.168.4.1 di browser → Pilih WiFi → Simpan
// 2. Konfigurasi MQTT juga bisa diubah langsung dari halaman portal
// 3. Tahan tombol BOOT (GPIO0) 5 detik → Reset konfigurasi WiFi
// 4. Tekan tombol BOOT saat startup → Langsung masuk mode konfigurasi
// 5. Semua konfigurasi tersimpan di flash (tidak hilang saat mati listrik)
// 6. LCD, buzzer, dan pembacaan suhu tetap berfungsi seperti semula
// ============================================================
