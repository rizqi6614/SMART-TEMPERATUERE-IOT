import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { dashboardService, temperatureService, alarmService, notificationService, settingsService, resolveWsUrl } from '../services/api';
import { isStandaloneDemoMode, generateNextDemoReading, getDemoSettings } from '../services/demoFallback';
import {
  createBrowserMqttClient,
  loadStoredReadings,
  appendStoredReading,
  loadStoredNotifications,
  appendStoredNotification,
  loadStoredDevice,
  saveStoredDevice,
  computeSummaryFromReadings,
  evaluateReadingStatus,
  formatUptime,
  DEFAULT_MQTT_CONFIG,
} from '../services/mqttClient';
import { useAuth } from './AuthContext';
import audioAlert from '../services/audioAlert';

const MonitoringContext = createContext(null);

export const MonitoringProvider = ({ children }) => {
  const { user } = useAuth();

  const storedDevice = loadStoredDevice();
  const storedReadings = loadStoredReadings();
  const storedNotifications = loadStoredNotifications();

  const [deviceStatus, setDeviceStatus] = useState(() => ({
    status: 'CONNECTING', // ONLINE, OFFLINE, CONNECTING
    last_heartbeat: storedDevice?.last_heartbeat || null,
    ip_address: storedDevice?.ip_address || '-',
    rssi: storedDevice?.rssi ?? null,
    ssid: storedDevice?.ssid || '-',
    uptime_seconds: storedDevice?.uptime_seconds || 0,
    device_id: storedDevice?.device_id || 'ESP32_TPS3R_01',
    is_demo_mode: Boolean(getDemoSettings().is_demo_mode),
  }));

  const [currentReading, setCurrentReading] = useState(() => {
    if (storedReadings.length > 0) return storedReadings[0];
    return {
      temperature: 0,
      unit: '°C',
      status: 'NORMAL',
      delta: 0,
      trend: 'stable',
      timestamp: null,
      sensor: 'Thermocouple Type K',
      module: 'MAX6675',
      sensor_status: 'OK',
    };
  });

  const [allReadings, setAllReadings] = useState(() => storedReadings);
  const [recentReadings, setRecentReadings] = useState(() => storedReadings.slice(0, 20));

  const [summary, setSummary] = useState(() =>
    computeSummaryFromReadings(storedReadings, storedDevice, storedNotifications)
  );

  const [thresholds, setThresholds] = useState(() => {
    const s = getDemoSettings();
    return {
      temp_normal_min: s.temp_normal_min ?? 0,
      temp_normal_max: s.temp_normal_max ?? 800,
      temp_warning_max: s.temp_warning_max ?? 1000,
      temp_critical: s.temp_critical ?? 1000,
      hysteresis: s.hysteresis ?? 5,
    };
  });

  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(
    () => storedNotifications.filter((n) => !n.is_read).length
  );
  const [soundEnabled, setSoundEnabled] = useState(audioAlert.isSoundEnabled());
  const [isWsConnected, setIsWsConnected] = useState(false);
  const [isMqttConnected, setIsMqttConnected] = useState(false);
  const [mqttBroker, setMqttBroker] = useState(DEFAULT_MQTT_CONFIG.broker);
  const [lastUpdated, setLastUpdated] = useState(() =>
    storedReadings[0]?.timestamp ? new Date(storedReadings[0].timestamp) : null
  );

  const wsRef = useRef(null);
  const mqttRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const watchdogIntervalRef = useRef(null);
  const demoIntervalRef = useRef(null);
  const lastPacketTimeRef = useRef(0);
  const lastTempRef = useRef(storedReadings[0]?.temperature ?? null);
  const previousStatusRef = useRef(storedReadings[0]?.status || 'NORMAL');
  const previousOnlineRef = useRef(false);
  const thresholdsRef = useRef(thresholds);
  const deviceStatusRef = useRef(deviceStatus);
  const isMqttConnectedRef = useRef(false);

  useEffect(() => {
    thresholdsRef.current = thresholds;
  }, [thresholds]);

  useEffect(() => {
    deviceStatusRef.current = deviceStatus;
  }, [deviceStatus]);

  useEffect(() => {
    isMqttConnectedRef.current = isMqttConnected;
  }, [isMqttConnected]);

  const toggleSound = () => {
    const nextVal = !soundEnabled;
    audioAlert.setSoundEnabled(nextVal);
    setSoundEnabled(nextVal);
  };

  // Record a real MQTT/WS reading cleanly and recompute accurate stats
  const applyLiveReading = useCallback((reading, isRealEsp32 = true) => {
    const nowIso = reading.timestamp || new Date().toISOString();
    const normalized = { ...reading, timestamp: nowIso };

    setCurrentReading(normalized);
    setLastUpdated(new Date(nowIso));

    const updatedReadings = appendStoredReading(normalized);
    setAllReadings(updatedReadings);
    setRecentReadings(updatedReadings.slice(0, 20));

    // Alarm state transition detection & audio alert
    if (normalized.status !== previousStatusRef.current) {
      if (normalized.status === 'WARNING') {
        audioAlert.playWarning();
        const notifs = appendStoredNotification({
          id: Date.now(),
          alarm_id: Date.now(),
          title: 'Peringatan Suhu Tinggi (WARNING)',
          message: `Suhu ruang bakar mencapai ${normalized.temperature.toFixed(1)}°C (melewati batas normal ${thresholdsRef.current.temp_normal_max}°C).`,
          level: 'WARNING',
          is_read: false,
          timestamp: nowIso,
        });
        setUnreadNotificationsCount(notifs.filter((n) => !n.is_read).length);
      } else if (normalized.status === 'CRITICAL') {
        audioAlert.playCritical();
        const notifs = appendStoredNotification({
          id: Date.now(),
          alarm_id: Date.now(),
          title: 'BAHAYA: Suhu Kritis Terlampaui!',
          message: `Suhu insinerator menyentuh ${normalized.temperature.toFixed(1)}°C (batas kritis ${thresholdsRef.current.temp_critical}°C). Segera lakukan pendinginan!`,
          level: 'CRITICAL',
          is_read: false,
          timestamp: nowIso,
        });
        setUnreadNotificationsCount(notifs.filter((n) => !n.is_read).length);
      } else if (normalized.status === 'SENSOR_ERROR') {
        audioAlert.playCritical();
        const notifs = appendStoredNotification({
          id: Date.now(),
          alarm_id: Date.now(),
          title: 'Gangguan Sensor Thermocouple (MAX6675)',
          message: 'Sensor MAX6675 melaporkan status ERROR / kabel thermocouple terlepas.',
          level: 'SENSOR_ERROR',
          is_read: false,
          timestamp: nowIso,
        });
        setUnreadNotificationsCount(notifs.filter((n) => !n.is_read).length);
      }
      previousStatusRef.current = normalized.status;
    }

    if (isRealEsp32) {
      lastPacketTimeRef.current = Date.now();
      previousOnlineRef.current = true;
      setDeviceStatus((prev) => {
        const nextDev = {
          ...prev,
          device_id: normalized.device_id || prev.device_id,
          status: 'ONLINE',
          is_demo_mode: false,
          last_heartbeat: nowIso,
        };
        saveStoredDevice(nextDev);
        return nextDev;
      });
    }

    const latestNotifs = loadStoredNotifications();
    setSummary(computeSummaryFromReadings(updatedReadings, deviceStatusRef.current, latestNotifs));
  }, []);

  // Handle incoming raw MQTT messages directly from shiftr.io (ESP32)
  const handleMqttMessage = useCallback((topic, data) => {
    const nowIso = new Date().toISOString();

    if (topic.endsWith('/temperature')) {
      const rawTemp = Number(data.temperature);
      if (!Number.isFinite(rawTemp) || rawTemp < -50 || rawTemp > 1300) {
        return;
      }

      const temperature = Number(rawTemp.toFixed(1));
      const sensorStatus = (data.sensor_status || 'OK').toUpperCase();
      const prevTemp = lastTempRef.current !== null ? lastTempRef.current : temperature;
      const delta = Number((temperature - prevTemp).toFixed(1));
      const trend = delta > 0.2 ? 'up' : delta < -0.2 ? 'down' : 'stable';
      lastTempRef.current = temperature;

      const evalStatus = evaluateReadingStatus(
        temperature,
        sensorStatus,
        thresholdsRef.current,
        previousStatusRef.current
      );

      applyLiveReading(
        {
          id: Date.now(),
          device_id: data.device_id || 'ESP32_TPS3R_01',
          temperature,
          unit: '°C',
          status: evalStatus,
          sensor_status: sensorStatus,
          delta,
          trend,
          sensor: data.sensor || 'Thermocouple Type K',
          module: data.module || 'MAX6675',
          notes:
            evalStatus === 'SENSOR_ERROR'
              ? 'Sensor thermocouple terlepas / error'
              : evalStatus === 'NORMAL'
              ? 'Pembacaan sensor ESP32 normal'
              : `Suhu ${evalStatus} dari sensor ESP32`,
          timestamp: nowIso,
          is_demo: false,
        },
        true
      );
      return;
    }

    if (topic.endsWith('/heartbeat')) {
      lastPacketTimeRef.current = Date.now();
      previousOnlineRef.current = true;
      const uptimeSeconds =
        data.uptime_ms !== undefined
          ? Math.floor(Number(data.uptime_ms) / 1000)
          : data.uptime !== undefined
          ? Number(data.uptime)
          : deviceStatusRef.current.uptime_seconds;

      const rssiVal = data.wifi_rssi !== undefined ? data.wifi_rssi : data.rssi;

      setDeviceStatus((prev) => {
        const nextDev = {
          ...prev,
          device_id: data.device_id || prev.device_id,
          status: 'ONLINE',
          is_demo_mode: false,
          ip_address: data.ip || data.ip_address || prev.ip_address,
          rssi: rssiVal !== undefined ? rssiVal : prev.rssi,
          ssid: data.ssid || prev.ssid,
          uptime_seconds: uptimeSeconds || prev.uptime_seconds,
          last_heartbeat: nowIso,
        };
        saveStoredDevice(nextDev);
        return nextDev;
      });

      setSummary((prev) => ({
        ...prev,
        system_uptime: formatUptime(uptimeSeconds || 0),
      }));
      setLastUpdated(new Date(nowIso));
      return;
    }

    if (topic.endsWith('/status')) {
      const nextStatus = String(data.status || 'OFFLINE').toUpperCase();
      if (nextStatus === 'ONLINE') {
        lastPacketTimeRef.current = Date.now();
        previousOnlineRef.current = true;
      } else if (nextStatus === 'OFFLINE' && previousOnlineRef.current) {
        previousOnlineRef.current = false;
        const notifs = appendStoredNotification({
          id: Date.now(),
          alarm_id: null,
          title: 'Perangkat ESP32 Terputus (OFFLINE)',
          message: `Perangkat ${data.device_id || 'ESP32_TPS3R_01'} terputus dari broker MQTT (LWT).`,
          level: 'OFFLINE',
          is_read: false,
          timestamp: nowIso,
        });
        setUnreadNotificationsCount(notifs.filter((n) => !n.is_read).length);
      }

      setDeviceStatus((prev) => {
        const nextDev = {
          ...prev,
          device_id: data.device_id || prev.device_id,
          status: nextStatus,
          ip_address: data.ip || data.ip_address || prev.ip_address,
          last_heartbeat: nextStatus === 'ONLINE' ? nowIso : prev.last_heartbeat,
        };
        saveStoredDevice(nextDev);
        return nextDev;
      });
      setLastUpdated(new Date(nowIso));
    }
  }, [applyLiveReading]);

  // Fetch settings & optional backend data (never overwrites fresher real MQTT readings)
  const fetchInitialData = useCallback(async () => {
    try {
      const [setRes, notifRes] = await Promise.allSettled([
        settingsService.getSettings(),
        notificationService.getAll({ unread_only: true }),
      ]);

      if (setRes.status === 'fulfilled' && setRes.value) {
        const nextThresholds = {
          temp_normal_min: setRes.value.temp_normal_min ?? 0,
          temp_normal_max: setRes.value.temp_normal_max ?? 800,
          temp_warning_max: setRes.value.temp_warning_max ?? 1000,
          temp_critical: setRes.value.temp_critical ?? 1000,
          hysteresis: setRes.value.hysteresis ?? 5,
        };
        setThresholds(nextThresholds);
        if (setRes.value.is_demo_mode !== undefined) {
          setDeviceStatus((prev) => ({ ...prev, is_demo_mode: Boolean(setRes.value.is_demo_mode) }));
        }
      }

      if (notifRes.status === 'fulfilled' && notifRes.value && typeof notifRes.value.total_unread === 'number') {
        const localUnread = loadStoredNotifications().filter((n) => !n.is_read).length;
        setUnreadNotificationsCount(Math.max(localUnread, notifRes.value.total_unread));
      }

      // Only pull REST summary/latest when running against a real local/persistent backend and no live MQTT data yet
      if (!isStandaloneDemoMode() && lastPacketTimeRef.current === 0) {
        const [sumRes, latRes] = await Promise.allSettled([
          dashboardService.getSummary(),
          temperatureService.getLatest(),
        ]);

        if (sumRes.status === 'fulfilled' && sumRes.value && loadStoredReadings().length === 0) {
          setSummary((prev) => ({ ...prev, ...sumRes.value }));
        }
        if (latRes.status === 'fulfilled' && latRes.value && loadStoredReadings().length === 0) {
          if (latRes.value.temperature !== undefined) {
            setCurrentReading((prev) => ({ ...prev, ...latRes.value }));
          }
        }
      }
    } catch (err) {
      console.warn('Initial data load warning:', err);
    }
  }, []);

  // Optional local backend WebSocket (used during localhost development)
  const connectWebSocket = useCallback(() => {
    const isLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
    if (!isLocal && !import.meta.env.VITE_WS_URL) {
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
        setIsWsConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'TEMPERATURE_UPDATE' && data.payload && !isMqttConnectedRef.current) {
            applyLiveReading(data.payload, !data.payload.is_demo);
          } else if (data.type === 'DEVICE_STATUS' && data.payload && !isMqttConnectedRef.current) {
            setDeviceStatus((prev) => ({ ...prev, ...data.payload }));
          }
        } catch (e) {
          console.error('Error parsing WS message:', e);
        }
      };

      socket.onclose = () => {
        setIsWsConnected(false);
        wsRef.current = null;
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch {
      // ignore WS failure; MQTT over WSS handles live data
    }
  }, [applyLiveReading]);

  // Fetch initial settings/data when auth state changes
  useEffect(() => {
    fetchInitialData();
    connectWebSocket();

    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [fetchInitialData, connectWebSocket, user]);

  // Primary Live Connection: Persistent Direct MQTT over WSS (never torn down on state updates)
  useEffect(() => {
    let active = true;
    let offlineFallbackTimer = null;

    const client = createBrowserMqttClient({
      onConnect: ({ broker }) => {
        if (!active) return;
        setIsMqttConnected(true);
        setIsWsConnected(true);
        setMqttBroker(broker);
        offlineFallbackTimer = setTimeout(() => {
          if (active && lastPacketTimeRef.current === 0) {
            setDeviceStatus((prev) =>
              prev.status === 'CONNECTING' ? { ...prev, status: 'OFFLINE' } : prev
            );
          }
        }, 5000);
      },
      onDisconnect: () => {
        if (!active) return;
        setIsMqttConnected(false);
      },
      onError: (err) => {
        console.warn('[MQTT Browser] Connection error:', err?.message || err);
        if (!active) return;
        setIsMqttConnected(false);
      },
      onMessage: (topic, data) => {
        if (!active) return;
        handleMqttMessage(topic, data);
      },
    });

    mqttRef.current = client;

    // Watchdog: mark ESP32 OFFLINE if no MQTT packet received for >35s
    watchdogIntervalRef.current = setInterval(() => {
      if (deviceStatusRef.current.is_demo_mode) return;
      if (lastPacketTimeRef.current > 0 && Date.now() - lastPacketTimeRef.current > 35000) {
        setDeviceStatus((prev) => {
          if (prev.status === 'OFFLINE') return prev;
          const nextDev = { ...prev, status: 'OFFLINE' };
          saveStoredDevice(nextDev);
          return nextDev;
        });
      }
    }, 5000);

    return () => {
      active = false;
      if (offlineFallbackTimer) clearTimeout(offlineFallbackTimer);
      if (watchdogIntervalRef.current) clearInterval(watchdogIntervalRef.current);
      if (mqttRef.current) {
        mqttRef.current.end(true);
        mqttRef.current = null;
      }
    };
  }, [handleMqttMessage]);

  // Optional Demo Simulator — ONLY runs when user explicitly enables Mode Demo in Settings
  useEffect(() => {
    if (demoIntervalRef.current) {
      clearInterval(demoIntervalRef.current);
      demoIntervalRef.current = null;
    }

    if (!deviceStatus.is_demo_mode) {
      return;
    }

    demoIntervalRef.current = setInterval(() => {
      // Never overwrite if a real ESP32 packet arrived in the last 30 seconds
      if (lastPacketTimeRef.current > 0 && Date.now() - lastPacketTimeRef.current < 30000) {
        return;
      }
      const nextReading = generateNextDemoReading(lastTempRef.current ?? 680);
      lastTempRef.current = nextReading.temperature;
      applyLiveReading(nextReading, false);
      setDeviceStatus((prev) => ({ ...prev, status: 'ONLINE' }));
    }, 2000);

    return () => {
      if (demoIntervalRef.current) {
        clearInterval(demoIntervalRef.current);
        demoIntervalRef.current = null;
      }
    };
  }, [deviceStatus.is_demo_mode, applyLiveReading]);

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
        allReadings,
        unreadNotificationsCount,
        soundEnabled,
        toggleSound,
        isWsConnected,
        isMqttConnected,
        mqttBroker,
        lastUpdated,
        refreshData: fetchInitialData,
        acknowledgeAlarm,
        setDeviceStatus,
        setUnreadNotificationsCount,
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
