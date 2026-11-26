import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { dashboardService, temperatureService, alarmService, notificationService, settingsService, resolveWsUrl } from '../services/api';
import { isStandaloneDemoMode, generateDemoHistory, generateNextDemoReading } from '../services/demoFallback';
import { useAuth } from './AuthContext';
import audioAlert from '../services/audioAlert';

const MonitoringContext = createContext(null);

export const MonitoringProvider = ({ children }) => {
  const { user } = useAuth();
  // State definitions
  const [deviceStatus, setDeviceStatus] = useState({
    status: 'CONNECTING', // ONLINE, OFFLINE, CONNECTING
    last_heartbeat: null,
    ip_address: '192.168.1.105',
    rssi: -65,
    ssid: 'TP3SR_INDUSTRIAL_WIFI',
    uptime_seconds: 0,
    device_id: 'ESP32_TP3SR_01',
    is_demo_mode: false,
  });

  const [currentReading, setCurrentReading] = useState({
    temperature: 0,
    unit: '°C',
    status: 'NORMAL', // NORMAL, WARNING, CRITICAL, SENSOR_ERROR, OFFLINE
    delta: 0,
    trend: 'stable', // 'up', 'down', 'stable'
    timestamp: new Date().toISOString(),
    sensor: 'Thermocouple Type K',
    module: 'MAX6675',
    sensor_status: 'OK', // 'OK', 'ERROR', 'DISCONNECTED'
  });

  const [summary, setSummary] = useState({
    total_readings: 0,
    total_alarms: 0,
    active_alarms: 0,
    system_uptime: '0j 0m',
    combustion_duration: '0j 0m',
    is_burning: false,
    min_temp_today: 0,
    max_temp_today: 0,
    avg_temp_today: 0,
  });

  const [thresholds, setThresholds] = useState({
    temp_normal_min: 0,
    temp_normal_max: 800,
    temp_warning_max: 1000,
    temp_critical: 1000,
    hysteresis: 5,
  });

  const [recentReadings, setRecentReadings] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(audioAlert.isSoundEnabled());
  const [isWsConnected, setIsWsConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const wsRetriesRef = useRef(0);
  const pollingIntervalRef = useRef(null);
  const demoIntervalRef = useRef(null);
  const lastDemoTempRef = useRef(735.0);
  const previousStatusRef = useRef('NORMAL');

  // Toggle sound
  const toggleSound = () => {
    const nextVal = !soundEnabled;
    audioAlert.setSoundEnabled(nextVal);
    setSoundEnabled(nextVal);
  };

  // Fetch initial REST data
  const fetchInitialData = useCallback(async () => {
    try {
      const [sumRes, latRes, setRes, notifRes] = await Promise.allSettled([
        dashboardService.getSummary(),
        temperatureService.getLatest(),
        settingsService.getSettings(),
        notificationService.getAll({ unread_only: true }),
      ]);

      if (sumRes.status === 'fulfilled' && sumRes.value) {
        setSummary((prev) => ({ ...prev, ...sumRes.value }));
        if (sumRes.value.device_status) {
          setDeviceStatus((prev) => ({ ...prev, ...sumRes.value.device_status }));
        }
      }

      if (latRes.status === 'fulfilled' && latRes.value) {
        setCurrentReading((prev) => ({ ...prev, ...latRes.value }));
        previousStatusRef.current = latRes.value.status;
      }

      if (setRes.status === 'fulfilled' && setRes.value) {
        setThresholds({
          temp_normal_min: setRes.value.temp_normal_min ?? 0,
          temp_normal_max: setRes.value.temp_normal_max ?? 800,
          temp_warning_max: setRes.value.temp_warning_max ?? 1000,
          temp_critical: setRes.value.temp_critical ?? 1000,
          hysteresis: setRes.value.hysteresis ?? 5,
        });
        if (setRes.value.is_demo_mode !== undefined) {
          setDeviceStatus((prev) => ({ ...prev, is_demo_mode: setRes.value.is_demo_mode }));
        }
      }

      if (notifRes.status === 'fulfilled' && notifRes.value) {
        setUnreadNotificationsCount(notifRes.value.total_unread || 0);
      }

      setLastUpdated(new Date());
    } catch (err) {
      console.warn('Initial data load warning:', err);
    }
  }, []);

  // WebSocket connection handler
  const connectWebSocket = useCallback(() => {
    if (isStandaloneDemoMode()) {
      return;
    }

    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const wsUrl = resolveWsUrl();

    try {
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        wsRetriesRef.current = 0;
        setIsWsConnected(true);
        console.log('✅ WebSocket connected to Insinerator Monitor');
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleWebSocketMessage(data);
        } catch (e) {
          console.error('Error parsing WS message:', e);
        }
      };

      socket.onclose = () => {
        setIsWsConnected(false);
        wsRef.current = null;
        wsRetriesRef.current += 1;
        // Stop aggressive WS reconnects in serverless environments (REST polling takes over)
        const isLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
        if (isLocal || wsRetriesRef.current <= 2) {
          reconnectTimeoutRef.current = setTimeout(() => {
            connectWebSocket();
          }, 3000);
        }
      };

      socket.onerror = (err) => {
        console.warn('WS error:', err);
        socket.close();
      };
    } catch (e) {
      console.error('WS initialization failed:', e);
    }
  }, []);

  // Process incoming WS events
  const handleWebSocketMessage = (data) => {
    setLastUpdated(new Date());

    switch (data.type) {
      case 'INIT':
        if (data.payload) {
          if (data.payload.current_reading) setCurrentReading(data.payload.current_reading);
          if (data.payload.device_status) setDeviceStatus(data.payload.device_status);
          if (data.payload.summary) setSummary(data.payload.summary);
          if (data.payload.thresholds) setThresholds(data.payload.thresholds);
          if (data.payload.recent_readings) setRecentReadings(data.payload.recent_readings);
        }
        break;

      case 'TEMPERATURE_UPDATE':
        if (data.payload) {
          const reading = data.payload;

          // Jika data ini adalah data DEMO dan deviceStatus menunjukkan device ONLINE
          // dari ESP32 asli → abaikan data demo agar tidak menimpa data nyata
          if (reading.is_demo && deviceStatus.status === 'ONLINE' && !deviceStatus.is_demo_mode) {
            break;
          }

          setCurrentReading(reading);

          // Add to rolling recent readings
          setRecentReadings((prev) => [reading, ...prev.slice(0, 19)]);

          // Sound alert state transition check
          if (reading.status !== previousStatusRef.current) {
            if (reading.status === 'WARNING') {
              audioAlert.playWarning();
            } else if (reading.status === 'CRITICAL' || reading.status === 'SENSOR_ERROR') {
              audioAlert.playCritical();
            }
            previousStatusRef.current = reading.status;
          }

          // Update summary counters
          setSummary((prev) => ({
            ...prev,
            total_readings: (prev.total_readings || 0) + 1,
            max_temp_today: Math.max(prev.max_temp_today || 0, reading.temperature),
            min_temp_today: prev.min_temp_today ? Math.min(prev.min_temp_today, reading.temperature) : reading.temperature,
          }));
        }
        break;

      case 'DEVICE_STATUS':
        if (data.payload) {
          setDeviceStatus((prev) => ({ ...prev, ...data.payload }));
        }
        break;

      case 'ALARM_TRIGGER':
        if (data.payload) {
          setUnreadNotificationsCount((prev) => prev + 1);
          setSummary((prev) => ({
            ...prev,
            total_alarms: (prev.total_alarms || 0) + 1,
            active_alarms: (prev.active_alarms || 0) + 1,
          }));

          if (data.payload.level === 'CRITICAL') {
            audioAlert.playCritical();
          } else if (data.payload.level === 'WARNING') {
            audioAlert.playWarning();
          }
        }
        break;

      case 'SETTINGS_UPDATE':
        if (data.payload) {
          setThresholds((prev) => ({ ...prev, ...data.payload }));
        }
        break;

      default:
        break;
    }
  };

  useEffect(() => {
    fetchInitialData();

    if (isStandaloneDemoMode()) {
      const initialHistory = generateDemoHistory(20);
      setRecentReadings(initialHistory);
      if (initialHistory.length > 0) {
        lastDemoTempRef.current = initialHistory[0].temperature;
        setCurrentReading(initialHistory[0]);
      }
      setIsWsConnected(true);

      demoIntervalRef.current = setInterval(() => {
        const nextReading = generateNextDemoReading(lastDemoTempRef.current);
        lastDemoTempRef.current = nextReading.temperature;
        setCurrentReading(nextReading);
        setRecentReadings((prev) => [nextReading, ...prev.slice(0, 19)]);
        setLastUpdated(new Date());
        setSummary((prev) => ({
          ...prev,
          total_readings: (prev.total_readings || 0) + 1,
          max_temp_today: Math.max(prev.max_temp_today || 0, nextReading.temperature),
          min_temp_today: prev.min_temp_today
            ? Math.min(prev.min_temp_today, nextReading.temperature)
            : nextReading.temperature,
        }));
      }, 2000);
    } else {
      connectWebSocket();

      // REST polling fallback when WebSocket is unavailable (e.g. Vercel Serverless)
      pollingIntervalRef.current = setInterval(async () => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          return;
        }
        await fetchInitialData();
        try {
          const hist = await temperatureService.getHistory({ limit: 20 });
          if (hist && Array.isArray(hist.data)) {
            setRecentReadings(hist.data);
          }
        } catch {
          // ignore polling error
        }
      }, 5000);
    }

    return () => {
      if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [fetchInitialData, connectWebSocket, user]);

  // Acknowledge alarm handler
  const acknowledgeAlarm = async (id) => {
    try {
      await alarmService.acknowledge(id);
      setSummary((prev) => ({
        ...prev,
        active_alarms: Math.max(0, (prev.active_alarms || 1) - 1),
      }));
    } catch (err) {
      console.error('Failed to acknowledge alarm:', err);
    }
  };

  return (
    <MonitoringContext.Provider
      value={{
        deviceStatus,
        currentReading,
        summary,
        thresholds,
        recentReadings,
        unreadNotificationsCount,
        soundEnabled,
        toggleSound,
        isWsConnected,
        lastUpdated,
        refreshData: fetchInitialData,
        acknowledgeAlarm,
        setDeviceStatus,
      }}
    >
      {children}
    </MonitoringContext.Provider>
  );
};

export const useMonitoring = () => {
  const context = useContext(MonitoringContext);
  if (!context) {
    throw new Error('useMonitoring must be used within a MonitoringProvider');
  }
  return context;
};

