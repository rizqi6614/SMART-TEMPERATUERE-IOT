import axios from 'axios';
import {
  loadStoredReadings,
  loadStoredNotifications,
  saveStoredNotifications,
  computeSummaryFromReadings,
  loadStoredDevice,
} from './mqttClient';
import {
  isStandaloneDemoMode,
  enableStandaloneDemoMode,
  hasConfiguredBackend,
  demoLogin,
  demoGetMe,
  demoCreateUser,
  demoDeleteUser,
  getDemoUsers,
  getDemoSettings,
  saveDemoSettings,
  getDemoNotifications,
  demoMarkNotificationRead,
  demoMarkAllNotificationsRead,
  demoClearNotifications,
  generateDemoHistory,
  getDemoSummary,
  getDemoStatistics,
} from './demoFallback';

const resolveApiBaseUrl = () => {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

export const API_BASE_URL = resolveApiBaseUrl();

export const resolveWsUrl = () => {
  const explicitWs = (import.meta.env.VITE_WS_URL || '').trim();
  if (explicitWs) return explicitWs;

  const rawApi = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (rawApi) {
    const baseWithoutApi = rawApi.endsWith('/api') ? rawApi.slice(0, -4) : rawApi;
    const wsBase = baseWithoutApi.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return `${wsBase}/ws/monitoring`;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname;
  return window.location.port === '5173'
    ? `${protocol}//${host}:8000/ws/monitoring`
    : `${protocol}//${window.location.host}/ws/monitoring`;
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Interceptor to inject JWT token if available
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('tp3sr_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor for 401 handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('tp3sr_token');
      localStorage.removeItem('tp3sr_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: async (username, password) => {
    const cleanUsername = (username || '').trim();
    if (isStandaloneDemoMode()) {
      return demoLogin(cleanUsername, password);
    }
    try {
      const formData = new URLSearchParams();
      formData.append('username', cleanUsername);
      formData.append('password', password);
      const response = await apiClient.post('/auth/login', formData, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      // Detect SPA rewrite returning HTML instead of JSON when frontend is deployed standalone
      if (!response.data || typeof response.data !== 'object' || !response.data.access_token) {
        if (!hasConfiguredBackend()) {
          enableStandaloneDemoMode();
          return demoLogin(cleanUsername, password);
        }
        throw new Error('Backend tidak mengembalikan respons JSON login yang valid.');
      }
      return response.data;
    } catch (err) {
      // Fallback to standalone demo mode if no backend is reachable at /api (network, 404, 405, 5xx)
      const status = err.response?.status;
      const backendMissing = !err.response || status === 404 || status === 405 || status >= 500;
      if (backendMissing && !hasConfiguredBackend()) {
        enableStandaloneDemoMode();
        return demoLogin(cleanUsername, password);
      }
      throw err;
    }
  },
  getMe: async () => {
    if (isStandaloneDemoMode() || (localStorage.getItem('tp3sr_token') || '').startsWith('demo-token-')) {
      return demoGetMe();
    }
    const response = await apiClient.get('/auth/me');
    return response.data;
  },
  logout: () => {
    localStorage.removeItem('tp3sr_token');
    localStorage.removeItem('tp3sr_user');
  },
};

export const dashboardService = {
  getSummary: async () => {
    if (isStandaloneDemoMode()) {
      return computeSummaryFromReadings(loadStoredReadings(), loadStoredDevice(), loadStoredNotifications());
    }
    const response = await apiClient.get('/dashboard/summary');
    return response.data;
  },
};

export const temperatureService = {
  getLatest: async () => {
    if (isStandaloneDemoMode()) {
      const stored = loadStoredReadings();
      return stored[0] || {
        temperature: 0,
        unit: '°C',
        status: 'NORMAL',
        sensor_status: 'OK',
        delta: 0,
        trend: 'stable',
        timestamp: null,
        sensor: 'Thermocouple Type K',
        module: 'MAX6675',
      };
    }
    const response = await apiClient.get('/temperature/latest');
    return response.data;
  },
  getHistory: async (params = {}) => {
    if (isStandaloneDemoMode()) {
      const stored = loadStoredReadings();
      const filtered = params.status && params.status !== 'ALL'
        ? stored.filter((r) => r.status === params.status)
        : stored;
      const limit = Number(params.limit) || 120;
      const rows = filtered.slice(0, limit);
      return { data: rows, total: rows.length };
    }
    const response = await apiClient.get('/temperature/history', { params });
    return response.data;
  },
  getStatistics: async (params = {}) => {
    if (isStandaloneDemoMode()) {
      const stored = loadStoredReadings();
      const filtered = params.status && params.status !== 'ALL'
        ? stored.filter((r) => r.status === params.status)
        : stored;
      if (filtered.length === 0) {
        return { min_temp: 0, max_temp: 0, avg_temp: 0, total_records: 0, alarm_count: 0 };
      }
      const temps = filtered.map((r) => Number(r.temperature)).filter((t) => Number.isFinite(t));
      return {
        min_temp: temps.length ? Math.min(...temps) : 0,
        max_temp: temps.length ? Math.max(...temps) : 0,
        avg_temp: temps.length ? Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)) : 0,
        total_records: filtered.length,
        alarm_count: filtered.filter((r) => r.status === 'WARNING' || r.status === 'CRITICAL' || r.status === 'SENSOR_ERROR').length,
      };
    }
    const response = await apiClient.get('/temperature/statistics', { params });
    return response.data;
  },
};

export const alarmService = {
  getAlarms: async (params = {}) => {
    if (isStandaloneDemoMode()) {
      return { data: [], total: 0 };
    }
    const response = await apiClient.get('/alarms', { params });
    return response.data;
  },
  acknowledge: async (id) => {
    if (isStandaloneDemoMode()) {
      return { status: 'acknowledged', id };
    }
    const response = await apiClient.post(`/alarms/${id}/acknowledge`);
    return response.data;
  },
};

export const notificationService = {
  getAll: async (params = {}) => {
    if (isStandaloneDemoMode()) {
      const all = getDemoNotifications();
      const unread = all.filter((n) => !n.is_read);
      return {
        data: params.unread_only ? unread : all,
        total_unread: unread.length,
      };
    }
    const response = await apiClient.get('/notifications', { params });
    return response.data;
  },
  markAsRead: async (id) => {
    if (isStandaloneDemoMode()) {
      return demoMarkNotificationRead(id);
    }
    const response = await apiClient.post(`/notifications/${id}/mark-read`);
    return response.data;
  },
  markAllAsRead: async () => {
    if (isStandaloneDemoMode()) {
      return demoMarkAllNotificationsRead();
    }
    const response = await apiClient.post('/notifications/mark-all-read');
    return response.data;
  },
  clearAll: async () => {
    if (isStandaloneDemoMode()) {
      return demoClearNotifications();
    }
    const response = await apiClient.delete('/notifications/clear');
    return response.data;
  },
};

export const deviceService = {
  getStatus: async () => {
    if (isStandaloneDemoMode()) {
      return getDemoSummary().device_status;
    }
    const response = await apiClient.get('/device/status');
    return response.data;
  },
  getInfo: async () => {
    if (isStandaloneDemoMode()) {
      return getDemoSummary().device_status;
    }
    const response = await apiClient.get('/device/info');
    return response.data;
  },
};

export const settingsService = {
  getSettings: async () => {
    if (isStandaloneDemoMode()) {
      return getDemoSettings();
    }
    const response = await apiClient.get('/settings');
    return response.data;
  },
  updateSettings: async (settings) => {
    saveDemoSettings(settings);
    if (isStandaloneDemoMode()) {
      return getDemoSettings();
    }
    const response = await apiClient.put('/settings', settings);
    return response.data;
  },
};

export const mqttService = {
  getStatus: async () => {
    if (isStandaloneDemoMode()) {
      return { connected: false, mode: 'demo', broker: getDemoSettings().mqtt_broker };
    }
    const response = await apiClient.get('/mqtt/status');
    return response.data;
  },
  testConnection: async (payload = {}) => {
    if (isStandaloneDemoMode()) {
      return {
        success: true,
        message: `Mode Demo Aktif: Pengujian broker ${payload.broker || 'smartnose.cloud.shiftr.io'} memerlukan Backend FastAPI (Render/Railway) yang terhubung ke VITE_API_URL.`,
      };
    }
    const response = await apiClient.post('/mqtt/test-connection', payload);
    return response.data;
  },
};

export const exportService = {
  getExportUrl: (type, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const token = localStorage.getItem('tp3sr_token');
    return `${API_BASE_URL}/export/${type}?token=${token || ''}&${query}`;
  },
};

export const usersService = {
  getUsers: async () => {
    if (isStandaloneDemoMode()) {
      const list = getDemoUsers().map(({ password, ...rest }) => rest);
      return { data: list };
    }
    const response = await apiClient.get('/users');
    return response.data;
  },
  createUser: async (user) => {
    if (isStandaloneDemoMode()) {
      return demoCreateUser(user);
    }
    const response = await apiClient.post('/users', user);
    return response.data;
  },
  deleteUser: async (id) => {
    if (isStandaloneDemoMode()) {
      return demoDeleteUser(id);
    }
    const response = await apiClient.delete(`/users/${id}`);
    return response.data;
  },
};

export default apiClient;

