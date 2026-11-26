import React, { useState, useEffect } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Flame,
  CheckCheck,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { notificationService, alarmService } from '../services/api';
import { loadStoredNotifications, saveStoredNotifications } from '../services/mqttClient';
import { useMonitoring } from '../context/MonitoringContext';

const NotificationsPage = () => {
  const { unreadNotificationsCount, setUnreadNotificationsCount } = useMonitoring();
  const [notifications, setNotifications] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const liveLocal = loadStoredNotifications();
      const res = await notificationService.getAll().catch(() => null);
      const remote = res && Array.isArray(res.data) ? res.data : [];
      const merged = liveLocal.length > 0 ? liveLocal : remote;
      setNotifications(merged);
      if (setUnreadNotificationsCount) {
        setUnreadNotificationsCount(merged.filter((n) => !n.is_read).length);
      }
    } catch (err) {
      console.warn('Failed to load notifications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [unreadNotificationsCount]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id).catch(() => null);
      setNotifications((prev) => {
        const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
        saveStoredNotifications(updated);
        if (setUnreadNotificationsCount) {
          setUnreadNotificationsCount(updated.filter((n) => !n.is_read).length);
        }
        return updated;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead().catch(() => null);
      setNotifications((prev) => {
        const updated = prev.map((n) => ({ ...n, is_read: true }));
        saveStoredNotifications(updated);
        if (setUnreadNotificationsCount) {
          setUnreadNotificationsCount(0);
        }
        return updated;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Hapus seluruh riwayat notifikasi?')) return;
    try {
      await notificationService.clearAll().catch(() => null);
      saveStoredNotifications([]);
      setNotifications([]);
      if (setUnreadNotificationsCount) {
        setUnreadNotificationsCount(0);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAcknowledgeAlarm = async (alarmId, notifId) => {
    try {
      if (alarmId) {
        await alarmService.acknowledge(alarmId);
      }
      handleMarkAsRead(notifId);
    } catch (err) {
      console.error(err);
    }
  };

  const filteredNotifs = notifications.filter((item) => {
    if (filterType === 'ALL') return true;
    if (filterType === 'UNREAD') return !item.is_read;
    return item.level === filterType;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header and Bulk Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" />
            Notifikasi & Peringatan Dini
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Pusat alarm insinerator dan log notifikasi sistem telemetri
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {unreadNotificationsCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold hover:bg-blue-100 transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Tandai Semua Dibaca</span>
            </button>
          )}
          <button
            onClick={handleClearAll}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan</span>
          </button>
          <button
            onClick={fetchNotifications}
            className="p-1.5 sm:p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tabs Filter with Horizontal Scroll on Mobile */}
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
        <div className="inline-flex items-center gap-1.5 shrink-0 border-b border-slate-200 dark:border-slate-800 pb-2">
          {[
            { label: 'Semua', value: 'ALL' },
            { label: 'Belum Dibaca', value: 'UNREAD' },
            { label: 'Critical / Bahaya', value: 'CRITICAL' },
            { label: 'Warning / Waspada', value: 'WARNING' },
            { label: 'Sensor Error', value: 'SENSOR_ERROR' },
            { label: 'Device Offline', value: 'OFFLINE' },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setFilterType(tab.value)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap ${
                filterType === tab.value
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-2.5 sm:space-y-3">
        {filteredNotifs.length === 0 ? (
          <div className="p-8 sm:p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-400">
            <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 mx-auto mb-2 text-emerald-500/40" />
            <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
              Tidak Ada Notifikasi
            </p>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
              Kondisi insinerator dan sistem IoT berjalan dalam kondisi normal
            </p>
          </div>
        ) : (
          filteredNotifs.map((item) => {
            const isUnread = !item.is_read;
            const isCritical = item.level === 'CRITICAL';
            const isWarning = item.level === 'WARNING';
            const isSensorError = item.level === 'SENSOR_ERROR';
            const isOffline = item.level === 'OFFLINE';

            let Icon = Bell;
            let iconColor = 'text-blue-500 bg-blue-50 dark:bg-blue-950/40';
            let borderColor = 'border-slate-200 dark:border-slate-800';

            if (isCritical) {
              Icon = Flame;
              iconColor = 'text-rose-500 bg-rose-50 dark:bg-rose-950/40';
              borderColor = 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20';
            } else if (isWarning) {
              Icon = AlertTriangle;
              iconColor = 'text-amber-500 bg-amber-50 dark:bg-amber-950/40';
              borderColor = 'border-amber-300 dark:border-amber-900/60 bg-amber-50/20';
            } else if (isSensorError) {
              Icon = AlertTriangle;
              iconColor = 'text-orange-500 bg-orange-50 dark:bg-orange-950/40';
              borderColor = 'border-orange-300 dark:border-orange-900/60';
            } else if (isOffline) {
              Icon = AlertTriangle;
              iconColor = 'text-slate-500 bg-slate-100 dark:bg-slate-800';
              borderColor = 'border-slate-300 dark:border-slate-700';
            }

            const formattedTime = new Date(item.timestamp).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            }) + ' WIB';

            return (
              <div
                key={item.id}
                className={`p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border ${borderColor} shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  isUnread ? 'ring-1 ring-blue-500/20' : 'opacity-90'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-2 rounded-xl shrink-0 ${iconColor}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
                        {item.title}
                      </h4>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          isCritical
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : isWarning
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {item.level}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-words">
                      {item.message}
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {formattedTime}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  {item.alarm_id && !item.is_read && (
                    <button
                      onClick={() => handleAcknowledgeAlarm(item.alarm_id, item.id)}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
                    >
                      Acknowledge
                    </button>
                  )}
                  {isUnread && (
                    <button
                      onClick={() => handleMarkAsRead(item.id)}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 rounded-lg text-xs font-medium transition-colors"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
