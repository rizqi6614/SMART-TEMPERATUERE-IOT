// Client-side standalone demo fallback when frontend is hosted on Vercel
// without a live backend API URL configured (VITE_API_URL).

const STORAGE_KEYS = {
  DEMO_ACTIVE: 'tp3sr_standalone_demo',
  SETTINGS: 'tp3sr_demo_settings',
  USERS: 'tp3sr_demo_users',
  NOTIFICATIONS: 'tp3sr_demo_notifications',
};

const DEFAULT_DEMO_USERS = [
  { id: 1, username: 'admin', full_name: 'Administrator TPS3R', role: 'ADMIN', password: 'admin123' },
  { id: 2, username: 'operator', full_name: 'Operator Insinerator', role: 'OPERATOR', password: 'operator123' },
];

const DEFAULT_DEMO_SETTINGS = {
  sensor_name: 'Thermocouple Type K - Ruang Bakar 1',
  device_id: 'ESP32_TPS3R_01',
  location: 'Ruang Insinerator TPS3R Babakansari',
  sensor_type: 'Thermocouple Type K',
  sensor_module: 'MAX6675',
  reading_interval: 2,
  sensor_status: 'ACTIVE',
  temp_normal_min: 0,
  temp_normal_max: 800,
  temp_warning_max: 1000,
  temp_critical: 1000,
  hysteresis: 5,
  alarm_validation_duration: 3,
  sound_enabled: true,
  mqtt_broker: 'smartnose.cloud.shiftr.io',
  mqtt_port: 1883,
  mqtt_username: 'smartnose',
  mqtt_password: '',
  mqtt_client_id: 'TPS3R_FastAPI_Subscriber_01',
  mqtt_topic_temp: 'tps3r/insinerator01/temperature',
  mqtt_topic_status: 'tps3r/insinerator01/status',
  mqtt_topic_heartbeat: 'tps3r/insinerator01/heartbeat',
  mqtt_qos: 1,
  mqtt_keepalive: 60,
  mqtt_use_tls: false,
  system_name: 'AKSARAUNINUS-TPS3R-BABAKANSARI',
  incinerator_name: 'Insinerator TPS3R Babakansari',
  timezone: 'Asia/Jakarta',
  date_format: 'DD/MM/YYYY HH:mm:ss',
  refresh_interval: 2,
  theme: 'light',
  is_demo_mode: false,
};

const DEFAULT_DEMO_NOTIFICATIONS = [
  {
    id: 1,
    alarm_id: 101,
    title: 'Mode Demo Cloud Aktif (Vercel)',
    message: 'Dashboard berjalan dalam mode simulasi mandiri. Konfigurasi VITE_API_URL pada Vercel untuk terhubung ke Backend FastAPI & ESP32 secara live.',
    level: 'WARNING',
    is_read: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
  },
  {
    id: 2,
    alarm_id: 102,
    title: 'Peringatan Suhu Tinggi Terdeteksi',
    message: 'Suhu ruang pembakaran sempat menyentuh 842.5°C (melewati ambang normal 800°C).',
    level: 'WARNING',
    is_read: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
  },
  {
    id: 3,
    alarm_id: null,
    title: 'Sistem Insinerator Siap Beroperasi',
    message: 'Sensor Thermocouple Type K (MAX6675) terkalibrasi normal pada ruang bakar utama.',
    level: 'INFO',
    is_read: true,
    timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
  },
];

export const isLocalhost = () => {
  if (typeof window === 'undefined') return true;
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
};

export const hasConfiguredBackend = () => {
  return Boolean(import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim());
};

export const isStandaloneDemoMode = () => {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  if (typeof window !== 'undefined' && sessionStorage.getItem(STORAGE_KEYS.DEMO_ACTIVE) === 'true') {
    return true;
  }
  return false;
};

export const enableStandaloneDemoMode = () => {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(STORAGE_KEYS.DEMO_ACTIVE, 'true');
  }
};

export const getDemoSettings = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (saved) return { ...DEFAULT_DEMO_SETTINGS, ...JSON.parse(saved) };
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_DEMO_SETTINGS };
};

export const saveDemoSettings = (updates) => {
  const merged = { ...getDemoSettings(), ...updates };
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
};

export const getDemoUsers = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.USERS);
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return [...DEFAULT_DEMO_USERS];
};

const saveDemoUsers = (users) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch {
    // ignore
  }
};

export const demoLogin = (username, password) => {
  const users = getDemoUsers();
  const normalized = (username || '').trim().toLowerCase();
  const found = users.find((u) => u.username.toLowerCase() === normalized && u.password === password);
  if (!found) {
    const err = new Error('Invalid credentials');
    err.response = { status: 401, data: { detail: 'Username atau password salah. Gunakan admin/admin123 atau operator/operator123.' } };
    throw err;
  }
  const safeUser = { id: found.id, username: found.username, full_name: found.full_name, role: found.role };
  return {
    access_token: `demo-token-${found.username}`,
    token_type: 'bearer',
    user: safeUser,
  };
};

export const demoGetMe = () => {
  const saved = localStorage.getItem('tp3sr_user');
  if (saved) return JSON.parse(saved);
  return { id: 1, username: 'admin', full_name: 'Administrator TPS3R', role: 'ADMIN' };
};

export const demoCreateUser = (userData) => {
  const users = getDemoUsers();
  if (users.some((u) => u.username === userData.username)) {
    const err = new Error('Duplicate user');
    err.response = { status: 400, data: { detail: `Username "${userData.username}" sudah digunakan.` } };
    throw err;
  }
  const newUser = {
    id: Date.now(),
    username: userData.username,
    full_name: userData.full_name,
    role: userData.role || 'OPERATOR',
    password: userData.password,
  };
  saveDemoUsers([...users, newUser]);
  return { id: newUser.id, username: newUser.username, full_name: newUser.full_name, role: newUser.role };
};

export const demoDeleteUser = (id) => {
  const users = getDemoUsers().filter((u) => u.id !== id);
  saveDemoUsers(users);
  return { status: 'deleted', id };
};

export const getDemoNotifications = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return [...DEFAULT_DEMO_NOTIFICATIONS];
};

const saveDemoNotifications = (list) => {
  try {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  } catch {
    // ignore
  }
};

export const demoMarkNotificationRead = (id) => {
  const updated = getDemoNotifications().map((n) => (n.id === id ? { ...n, is_read: true } : n));
  saveDemoNotifications(updated);
  return { status: 'ok' };
};

export const demoMarkAllNotificationsRead = () => {
  const updated = getDemoNotifications().map((n) => ({ ...n, is_read: true }));
  saveDemoNotifications(updated);
  return { status: 'ok' };
};

export const demoClearNotifications = () => {
  saveDemoNotifications([]);
  return { status: 'ok' };
};

const evaluateStatus = (temp, settings) => {
  if (temp >= settings.temp_critical) return 'CRITICAL';
  if (temp >= settings.temp_normal_max) return 'WARNING';
  return 'NORMAL';
};

// Generate realistic incinerator history readings (newest first, matching backend format)
export const generateDemoHistory = (count = 80, statusFilter = null) => {
  const settings = getDemoSettings();
  const now = Date.now();
  const readings = [];
  let prevTemp = 685;

  for (let i = count - 1; i >= 0; i--) {
    const wave = Math.sin(i * 0.22) * 95 + Math.cos(i * 0.08) * 55;
    const jitter = ((i * 37) % 19) - 9;
    const temperature = Number(Math.max(320, Math.min(1045, 720 + wave + jitter)).toFixed(1));
    const delta = Number((temperature - prevTemp).toFixed(1));
    const status = evaluateStatus(temperature, settings);
    const trend = delta > 1.5 ? 'up' : delta < -1.5 ? 'down' : 'stable';
    prevTemp = temperature;

    readings.unshift({
      id: 1000 + i,
      temperature,
      unit: '°C',
      status,
      sensor_status: 'OK',
      delta,
      trend,
      device_id: settings.device_id,
      sensor: settings.sensor_type,
      module: settings.sensor_module,
      notes: status === 'NORMAL' ? 'Pembakaran stabil (Mode Demo)' : 'Suhu melewati batas ambang (Mode Demo)',
      timestamp: new Date(now - (count - 1 - i) * 60 * 1000).toISOString(),
      is_demo: true,
    });
  }

  if (statusFilter && statusFilter !== 'ALL') {
    return readings.filter((r) => r.status === statusFilter);
  }
  return readings;
};

export const generateNextDemoReading = (prevTemp = 735) => {
  const settings = getDemoSettings();
  const step = (Math.random() - 0.48) * 18;
  let nextTemp = prevTemp + step;
  if (nextTemp < 560) nextTemp = 580 + Math.random() * 25;
  if (nextTemp > 940) nextTemp = 910 - Math.random() * 30;
  nextTemp = Number(nextTemp.toFixed(1));

  const delta = Number((nextTemp - prevTemp).toFixed(1));
  const status = evaluateStatus(nextTemp, settings);
  const trend = delta > 1.0 ? 'up' : delta < -1.0 ? 'down' : 'stable';

  return {
    id: Date.now(),
    temperature: nextTemp,
    unit: '°C',
    status,
    sensor_status: 'OK',
    delta,
    trend,
    device_id: settings.device_id,
    sensor: settings.sensor_type,
    module: settings.sensor_module,
    notes: status === 'NORMAL' ? 'Insinerasi normal (Simulasi)' : 'Ambang terlampaui (Simulasi)',
    timestamp: new Date().toISOString(),
    is_demo: true,
  };
};

export const getDemoSummary = () => {
  const history = generateDemoHistory(60);
  const temps = history.map((h) => h.temperature);
  const alarms = history.filter((h) => h.status !== 'NORMAL').length;
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const avgT = Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1));

  return {
    total_readings: history.length,
    total_alarms: alarms,
    active_alarms: Math.min(alarms, 2),
    system_uptime: '04j 18m',
    combustion_duration: '02:15:00',
    is_burning: true,
    min_temp_today: minT,
    max_temp_today: maxT,
    avg_temp_today: avgT,
    device_status: {
      device_id: 'ESP32_TPS3R_01',
      status: 'ONLINE',
      ip_address: '192.168.1.105',
      rssi: -58,
      ssid: 'TPS3R_INDUSTRIAL_WIFI',
      uptime_seconds: 15480,
      is_demo_mode: true,
      last_heartbeat: new Date().toISOString(),
    },
  };
};

export const getDemoStatistics = (statusFilter = null) => {
  const history = generateDemoHistory(80, statusFilter);
  if (history.length === 0) {
    return { min_temp: 0, max_temp: 0, avg_temp: 0, total_records: 0, alarm_count: 0 };
  }
  const temps = history.map((h) => h.temperature);
  return {
    min_temp: Math.min(...temps),
    max_temp: Math.max(...temps),
    avg_temp: Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)),
    total_records: history.length,
    alarm_count: history.filter((h) => h.status === 'WARNING' || h.status === 'CRITICAL').length,
  };
};

export const downloadDemoCsv = (rows) => {
  const header = ['Waktu', 'Suhu (°C)', 'Status', 'Device ID', 'Status Sensor', 'Keterangan'];
  const csvLines = [
    header.join(','),
    ...rows.map((r) =>
      [
        `"${r.timestamp || ''}"`,
        r.temperature,
        r.status || 'NORMAL',
        r.device_id || 'ESP32_TPS3R_01',
        r.sensor_status || 'OK',
        `"${(r.notes || '').replace(/"/g, '""')}"`,
      ].join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `riwayat_suhu_insinerator_demo_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
