import mqtt from 'mqtt';

const STORAGE_KEYS = {
  READINGS: 'tp3sr_live_readings_v1',
  NOTIFICATIONS: 'tp3sr_live_notifications_v1',
  DEVICE: 'tp3sr_live_device_v1',
  SETTINGS: 'tp3sr_demo_settings',
};

const MAX_STORED_READINGS = 500;
const MAX_STORED_NOTIFICATIONS = 100;

export const DEFAULT_MQTT_CONFIG = {
  broker: import.meta.env.VITE_MQTT_BROKER || 'smartnose.cloud.shiftr.io',
  wsUrl: import.meta.env.VITE_MQTT_WS_URL || '',
  username: import.meta.env.VITE_MQTT_USERNAME || 'smartnose',
  password: import.meta.env.VITE_MQTT_PASSWORD || 'sPMWfLIuQ2JT72FV',
  topics: [
    'tps3r/#',
    'tp3sr/#',
    'tps3r/insinerator01/temperature',
    'tps3r/insinerator01/status',
    'tps3r/insinerator01/heartbeat',
    'tps3r/insinerator01/sensor',
  ],
};

export const buildMqttWsUrl = (config = {}) => {
  const explicit = (config.wsUrl || DEFAULT_MQTT_CONFIG.wsUrl || '').trim();
  if (explicit) return explicit;

  const host = (config.broker || DEFAULT_MQTT_CONFIG.broker || 'smartnose.cloud.shiftr.io').trim();
  if (/^wss?:\/\//i.test(host)) return host;

  if (host.includes('shiftr.io')) {
    return `wss://${host}:443`;
  }
  if (host.includes('emqx.io')) {
    return `wss://${host}:8084/mqtt`;
  }
  if (host.includes('hivemq.com')) {
    return `wss://${host}:8884/mqtt`;
  }
  return `wss://${host}:443`;
};

export const loadStoredReadings = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.READINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
};

export const saveStoredReadings = (readings) => {
  try {
    localStorage.setItem(STORAGE_KEYS.READINGS, JSON.stringify(readings.slice(0, MAX_STORED_READINGS)));
  } catch {
    // ignore quota errors
  }
};

export const appendStoredReading = (reading) => {
  const list = loadStoredReadings();
  const next = [reading, ...list].slice(0, MAX_STORED_READINGS);
  saveStoredReadings(next);
  return next;
};

export const loadStoredNotifications = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
};

export const saveStoredNotifications = (list) => {
  try {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list.slice(0, MAX_STORED_NOTIFICATIONS)));
  } catch {
    // ignore
  }
};

export const appendStoredNotification = (notif) => {
  const list = loadStoredNotifications();
  const next = [notif, ...list].slice(0, MAX_STORED_NOTIFICATIONS);
  saveStoredNotifications(next);
  return next;
};

export const loadStoredDevice = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEVICE);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
};

export const saveStoredDevice = (device) => {
  try {
    localStorage.setItem(STORAGE_KEYS.DEVICE, JSON.stringify(device));
  } catch {
    // ignore
  }
};

export const formatUptime = (seconds = 0) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const computeSummaryFromReadings = (readings, deviceStatus, notifications = []) => {
  const todayStr = new Date().toDateString();
  const todayReadings = readings.filter((r) => {
    try {
      return new Date(r.timestamp).toDateString() === todayStr && r.sensor_status === 'OK';
    } catch {
      return false;
    }
  });

  const temps = todayReadings.map((r) => Number(r.temperature)).filter((t) => Number.isFinite(t));
  const minToday = temps.length > 0 ? Number(Math.min(...temps).toFixed(1)) : 0;
  const maxToday = temps.length > 0 ? Number(Math.max(...temps).toFixed(1)) : 0;
  const avgToday = temps.length > 0
    ? Number((temps.reduce((acc, v) => acc + v, 0) / temps.length).toFixed(1))
    : 0;

  const burningCount = todayReadings.filter((r) => Number(r.temperature) >= 150).length;
  const combustionSeconds = burningCount * 2;
  const totalAlarms = notifications.filter((n) => n.level === 'WARNING' || n.level === 'CRITICAL' || n.level === 'SENSOR_ERROR').length;
  const activeAlarms = notifications.filter((n) => !n.is_read && (n.level === 'WARNING' || n.level === 'CRITICAL' || n.level === 'SENSOR_ERROR')).length;

  return {
    total_readings: readings.length,
    total_alarms: totalAlarms,
    active_alarms: activeAlarms,
    min_temp_today: minToday,
    max_temp_today: maxToday,
    avg_temp_today: avgToday,
    system_uptime: formatUptime(deviceStatus?.uptime_seconds || 0),
    combustion_duration: formatUptime(combustionSeconds),
    is_burning: readings.length > 0 && Number(readings[0]?.temperature || 0) >= 150,
  };
};

export const evaluateReadingStatus = (temperature, sensorStatus, thresholds, prevStatus = 'NORMAL') => {
  if (sensorStatus && sensorStatus !== 'OK') return 'SENSOR_ERROR';

  const critical = Number(thresholds?.temp_critical ?? 1000);
  const normalMax = Number(thresholds?.temp_normal_max ?? 800);
  const hyst = Number(thresholds?.hysteresis ?? 5);

  if (temperature >= critical) return 'CRITICAL';
  if (prevStatus === 'CRITICAL' && temperature >= critical - hyst) return 'CRITICAL';

  if (temperature >= normalMax) return 'WARNING';
  if (prevStatus === 'WARNING' && temperature >= normalMax - hyst) return 'WARNING';

  return 'NORMAL';
};

export const getEffectiveMqttConfig = () => {
  try {
    const savedRaw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (savedRaw) {
      const saved = JSON.parse(savedRaw);
      // Ignore legacy default broker.emqx.io if saved from old settings without credentials
      const isLegacyDefault = saved.mqtt_broker === 'broker.emqx.io' && !saved.mqtt_username;
      if (saved.mqtt_broker && !isLegacyDefault) {
        return {
          broker: saved.mqtt_broker,
          username: saved.mqtt_username || DEFAULT_MQTT_CONFIG.username,
          password: saved.mqtt_password || DEFAULT_MQTT_CONFIG.password,
          topics: Array.from(
            new Set([
              ...DEFAULT_MQTT_CONFIG.topics,
              saved.mqtt_topic_temp,
              saved.mqtt_topic_status,
              saved.mqtt_topic_heartbeat,
            ].filter(Boolean))
          ),
        };
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_MQTT_CONFIG };
};

export const createBrowserMqttClient = ({ onConnect, onDisconnect, onError, onMessage }) => {
  const cfg = getEffectiveMqttConfig();
  const wsUrl = buildMqttWsUrl(cfg);
  const clientId = `TPS3R_Web_${Math.random().toString(16).slice(2, 10)}`;

  const client = mqtt.connect(wsUrl, {
    clientId,
    username: cfg.username || undefined,
    password: cfg.password || undefined,
    protocolVersion: 4,
    clean: true,
    reconnectPeriod: 3000,
    connectTimeout: 10000,
    keepalive: 30,
  });

  client.on('connect', () => {
    client.subscribe(cfg.topics, { qos: 0 }, (err) => {
      if (err) {
        console.warn('[MQTT Browser] Subscribe warning:', err);
      }
    });
    if (onConnect) onConnect({ broker: cfg.broker, wsUrl });
  });

  client.on('reconnect', () => {
    // reconnecting silently
  });

  client.on('close', () => {
    if (onDisconnect) onDisconnect();
  });

  client.on('error', (err) => {
    if (onError) onError(err);
  });

  client.on('message', (topic, payloadBuffer) => {
    try {
      const text = payloadBuffer.toString('utf-8').trim();
      if (!text) return;
      const data = JSON.parse(text);
      if (onMessage) onMessage(topic, data);
    } catch (err) {
      console.warn('[MQTT Browser] Invalid JSON on', topic, err);
    }
  });

  return client;
};
