import React, { useState, useEffect } from 'react';
import {
  Settings,
  Sliders,
  Cpu,
  Wifi,
  Radio,
  Bell,
  Save,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  Server,
  Zap,
  Volume2
} from 'lucide-react';
import { settingsService, mqttService } from '../services/api';
import { useMonitoring } from '../context/MonitoringContext';
import { useAuth } from '../context/AuthContext';

const SettingsPage = () => {
  const { refreshData, deviceStatus } = useMonitoring();
  const { isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState('sensor');
  const [formData, setFormData] = useState({
    // Sensor settings
    sensor_name: 'Thermocouple Type K - Ruang Bakar 1',
    device_id: 'ESP32_TPS3R_01',
    location: 'Ruang Insinerator TPS3R',
    sensor_type: 'Thermocouple Type K',
    sensor_module: 'MAX6675',
    reading_interval: 2,
    sensor_status: 'ACTIVE',

    // Alarm settings
    temp_normal_min: 0,
    temp_normal_max: 800,
    temp_warning_max: 1000,
    temp_critical: 1000,
    hysteresis: 5,
    alarm_validation_duration: 3,
    sound_enabled: true,

    // MQTT settings
    mqtt_broker: 'broker.emqx.io', // or localhost / eclipse mosquitto
    mqtt_port: 1883,
    mqtt_username: '',
    mqtt_password: '',
    mqtt_client_id: 'FastAPI_Backend_Subscriber',
    mqtt_topic_temp: 'tps3r/insinerator01/temperature',
    mqtt_topic_status: 'tps3r/insinerator01/status',
    mqtt_topic_heartbeat: 'tps3r/insinerator01/heartbeat',
    mqtt_qos: 1,
    mqtt_keepalive: 60,
    mqtt_use_tls: false,

    // System settings
    system_name: 'AKSARAUNINUS-TPS3R-BABAKANSARI',
    incinerator_name: 'Insinerator TPS3R Babakansari',
    timezone: 'Asia/Jakarta',
    date_format: 'DD/MM/YYYY HH:mm:ss',
    refresh_interval: 2,
    theme: 'light',
    is_demo_mode: false,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [testingMqtt, setTestingMqtt] = useState(false);
  const [mqttTestResult, setMqttTestResult] = useState(null);

  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const res = await settingsService.getSettings();
        if (res) {
          setFormData((prev) => ({ ...prev, ...res }));
        }
      } catch (err) {
        console.warn('Using default settings state:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleNumberChange = (name, val) => {
    setFormData((prev) => ({ ...prev, [name]: Number(val) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSaveSuccess(false);

    // Threshold validation: Normal Max < Warning Max <= Critical
    if (formData.temp_warning_max <= formData.temp_normal_max) {
      setErrorMessage('Batas Peringatan (Warning) harus lebih tinggi dari batas Normal Maksimal!');
      return;
    }
    if (formData.temp_critical < formData.temp_warning_max) {
      setErrorMessage('Batas Kritis harus sama atau lebih tinggi dari batas Peringatan (Warning)!');
      return;
    }

    try {
      await settingsService.updateSettings(formData);
      setSaveSuccess(true);
      refreshData();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setErrorMessage(err.response?.data?.detail || 'Gagal menyimpan konfigurasi.');
    }
  };

  const handleTestMqtt = async () => {
    setTestingMqtt(true);
    setMqttTestResult(null);
    try {
      const res = await mqttService.testConnection({
        broker: formData.mqtt_broker,
        port: Number(formData.mqtt_port),
        username: formData.mqtt_username,
        password: formData.mqtt_password,
        use_tls: formData.mqtt_use_tls,
      });
      setMqttTestResult({ success: true, message: res.message || 'Koneksi ke Broker MQTT Berhasil!' });
    } catch (err) {
      setMqttTestResult({
        success: false,
        message: err.response?.data?.detail || 'Koneksi ke Broker MQTT Gagal. Periksa Host dan Port.',
      });
    } finally {
      setTestingMqtt(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Konfigurasi & Pengaturan Sistem
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kelola parameter sensor MAX6675, ambang batas alarm, broker MQTT, dan mode operasional
          </p>
        </div>

        {/* Demo mode pill toggle */}
        <div className="flex items-center gap-3 bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Mode Demo (Simulator):
          </span>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              name="is_demo_mode"
              checked={formData.is_demo_mode}
              onChange={handleChange}
              disabled={!isAdmin}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
          </label>
        </div>
      </div>

      {/* Tabs Bar with mobile horizontal scroll */}
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
        <div className="inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 shrink-0">
          {[
            { id: 'sensor', label: 'Sensor & MAX6675', icon: Cpu },
            { id: 'alarm', label: 'Ambang Batas Alarm', icon: Bell },
            { id: 'mqtt', label: 'Protokol MQTT', icon: Radio },
            { id: 'wifi', label: 'WiFi & Perangkat', icon: Wifi },
            { id: 'system', label: 'Sistem & Operasional', icon: Server },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Notification Banners */}
      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <span>Pengaturan sistem berhasil disimpan dan diterapkan secara real-time!</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Settings Form */}
      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
        {/* TAB 1: SENSOR SETTINGS */}
        {activeTab === 'sensor' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
              Konfigurasi Sensor Suhu & Modul Digital
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Nama Sensor</label>
                <input
                  type="text"
                  name="sensor_name"
                  value={formData.sensor_name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Device ID ESP32</label>
                <input
                  type="text"
                  name="device_id"
                  value={formData.device_id}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Lokasi Pemasangan</label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Jenis Thermocouple</label>
                <select
                  name="sensor_type"
                  value={formData.sensor_type}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <option value="Thermocouple Type K">Thermocouple Type K (0 – 1200 °C)</option>
                  <option value="Thermocouple Type J">Thermocouple Type J (0 – 750 °C)</option>
                  <option value="PT100 RTD">PT100 RTD</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Modul Pembaca SPI</label>
                <input
                  type="text"
                  name="sensor_module"
                  value={formData.sensor_module}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Interval Pembacaan (Detik)</label>
                <input
                  type="number"
                  name="reading_interval"
                  min="1"
                  max="60"
                  value={formData.reading_interval}
                  onChange={(e) => handleNumberChange('reading_interval', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ALARM SETTINGS */}
        {activeTab === 'alarm' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
              Konfigurasi Ambang Batas Suhu & Hysteresis
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-emerald-600 dark:text-emerald-400 font-bold mb-1">
                  Batas Normal Maksimal (°C)
                </label>
                <input
                  type="number"
                  value={formData.temp_normal_max}
                  onChange={(e) => handleNumberChange('temp_normal_max', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Suhu di bawah ini dianggap normal (&lt; 800°C)
                </span>
              </div>

              <div>
                <label className="block text-amber-600 dark:text-amber-400 font-bold mb-1">
                  Batas Peringatan / Warning (°C)
                </label>
                <input
                  type="number"
                  value={formData.temp_warning_max}
                  onChange={(e) => handleNumberChange('temp_warning_max', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Alarm peringatan aktif saat mendekati batas
                </span>
              </div>

              <div>
                <label className="block text-rose-600 dark:text-rose-400 font-bold mb-1">
                  Batas Kritis / Critical (°C)
                </label>
                <input
                  type="number"
                  value={formData.temp_critical}
                  onChange={(e) => handleNumberChange('temp_critical', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Alarm bahaya & darurat pendinginan dipicu
                </span>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">
                  Hysteresis Suhu (°C)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={formData.hysteresis}
                  onChange={(e) => handleNumberChange('hysteresis', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Mencegah alarm berulang saat suhu berfluktuasi di batas
                </span>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">
                  Durasi Validasi Alarm (Detik)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.alarm_validation_duration}
                  onChange={(e) => handleNumberChange('alarm_validation_duration', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Waktu konsisten sebelum alarm dicatat
                </span>
              </div>

              <div className="flex flex-col justify-center">
                <label className="flex items-center gap-2 cursor-pointer pt-3">
                  <input
                    type="checkbox"
                    name="sound_enabled"
                    checked={formData.sound_enabled}
                    onChange={handleChange}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Aktifkan Bunyi Sirene / Beep Browser
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MQTT SETTINGS */}
        {activeTab === 'mqtt' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                Konfigurasi Broker Mosquitto & MQTT
              </h3>
              <button
                type="button"
                onClick={handleTestMqtt}
                disabled={testingMqtt}
                className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold hover:bg-blue-100 disabled:opacity-40"
              >
                {testingMqtt ? 'Menguji Koneksi...' : 'Uji Koneksi Broker'}
              </button>
            </div>

            {mqttTestResult && (
              <div className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                mqttTestResult.success
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
              }`}>
                {mqttTestResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-rose-500" />}
                <span>{mqttTestResult.message}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">MQTT Broker Host</label>
                <input
                  type="text"
                  name="mqtt_broker"
                  value={formData.mqtt_broker}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">MQTT Port</label>
                <input
                  type="number"
                  name="mqtt_port"
                  value={formData.mqtt_port}
                  onChange={(e) => handleNumberChange('mqtt_port', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">MQTT Username (Opsional)</label>
                <input
                  type="text"
                  name="mqtt_username"
                  value={formData.mqtt_username}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">MQTT Password (Masked)</label>
                <input
                  type="password"
                  name="mqtt_password"
                  value={formData.mqtt_password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Topic Telemetri Suhu</label>
                <input
                  type="text"
                  name="mqtt_topic_temp"
                  value={formData.mqtt_topic_temp}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Topic Status & LWT</label>
                <input
                  type="text"
                  name="mqtt_topic_status"
                  value={formData.mqtt_topic_status}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: WIFI & HARDWARE INFO */}
        {activeTab === 'wifi' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
              Informasi Telemetri Jaringan Nirkabel ESP32
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px]">Nama Jaringan (SSID)</span>
                <span className="text-sm font-bold text-slate-800 dark:text-white font-mono mt-1 block">
                  {deviceStatus.ssid || 'TPS3R_INDUSTRIAL_WIFI'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px]">Alamat IP ESP32</span>
                <span className="text-sm font-bold text-slate-800 dark:text-white font-mono mt-1 block">
                  {deviceStatus.ip_address || '192.168.1.105'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px]">Kekuatan Sinyal (RSSI)</span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-1 block">
                  {deviceStatus.rssi || -65} dBm (Sangat Baik)
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[11px]">Status Jaringan</span>
                <span className="text-sm font-bold text-slate-800 dark:text-white mt-1 block">
                  {deviceStatus.status === 'ONLINE' ? 'Terhubung ke Access Point' : 'Terputus'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 italic">
              * Sandi WiFi dilindungi oleh firmware mikrokontroler dan tidak disimpan secara terbuka pada dasbor.
            </p>
          </div>
        )}

        {/* TAB 5: SYSTEM SETTINGS */}
        {activeTab === 'system' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
              Pengaturan Umum & Zona Waktu
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Nama Aplikasi Dasbor</label>
                <input
                  type="text"
                  name="system_name"
                  value={formData.system_name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Nama Insinerator</label>
                <input
                  type="text"
                  name="incinerator_name"
                  value={formData.incinerator_name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Zona Waktu</label>
                <select
                  name="timezone"
                  value={formData.timezone}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <option value="Asia/Jakarta">Asia/Jakarta (WIB, UTC+7)</option>
                  <option value="Asia/Makassar">Asia/Makassar (WITA, UTC+8)</option>
                  <option value="Asia/Jayapura">Asia/Jayapura (WIT, UTC+9)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Interval Refresh Dasbor (Detik)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.refresh_interval}
                  onChange={(e) => handleNumberChange('refresh_interval', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={!isAdmin}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-40"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;

