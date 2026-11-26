import React from 'react';
import {
  Thermometer,
  TrendingUp,
  TrendingDown,
  Minus,
  Flame,
  Clock,
  Database,
  AlertTriangle,
  Radio,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

const SummaryCards = ({ currentReading, summary, deviceStatus, thresholds }) => {
  const { temperature, delta, trend, status, sensor_status } = currentReading;
  const isOnline = deviceStatus.status === 'ONLINE';

  // Status mapping
  const getStatusInfo = () => {
    if (!isOnline) {
      return {
        text: 'Device Offline',
        desc: 'ESP32 tidak terhubung',
        color: 'border-slate-300 bg-slate-50 text-slate-700 dark:bg-slate-900/60 dark:border-slate-800 dark:text-slate-300',
        badge: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        icon: XCircle,
        iconColor: 'text-slate-400',
      };
    }
    if (sensor_status !== 'OK' || status === 'SENSOR_ERROR') {
      return {
        text: 'Sensor Error',
        desc: 'Kabel thermocouple terlepas',
        color: 'border-rose-300 bg-rose-50/50 text-rose-800 dark:bg-rose-950/20 dark:border-rose-900/40 dark:text-rose-300',
        badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
        icon: AlertTriangle,
        iconColor: 'text-rose-500',
      };
    }
    if (status === 'CRITICAL' || temperature >= thresholds.temp_critical) {
      return {
        text: 'CRITICAL',
        desc: 'Suhu melampaui ambang batas',
        color: 'border-rose-400 bg-rose-50/80 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-200 glow-critical',
        badge: 'bg-rose-500 text-white animate-pulse',
        icon: Flame,
        iconColor: 'text-rose-600',
      };
    }
    if (status === 'WARNING' || temperature >= thresholds.temp_warning_max) {
      return {
        text: 'WARNING',
        desc: 'Mendekati suhu batas maksimal',
        color: 'border-amber-400 bg-amber-50/80 text-amber-800 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-200 glow-warning',
        badge: 'bg-amber-500 text-white',
        icon: AlertTriangle,
        iconColor: 'text-amber-500',
      };
    }
    return {
      text: 'NORMAL',
      desc: 'Pembakaran dalam rentang aman',
      color: 'border-emerald-300 bg-emerald-50/60 text-emerald-800 dark:bg-emerald-950/20 dark:border-emerald-900/40 dark:text-emerald-200',
      badge: 'bg-emerald-500 text-white',
      icon: CheckCircle2,
      iconColor: 'text-emerald-500',
    };
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Suhu Saat Ini Card */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">
            Suhu Saat Ini
          </span>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Thermometer className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="my-2">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white font-mono tracking-tight">
              {sensor_status !== 'OK' ? 'ERR' : Number(temperature).toFixed(1)}
            </span>
            <span className="text-base sm:text-lg font-bold text-slate-400">°C</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] sm:text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 font-medium">
            {trend === 'up' ? (
              <span className="text-rose-500 flex items-center gap-0.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Naik</span>
              </span>
            ) : trend === 'down' ? (
              <span className="text-blue-500 flex items-center gap-0.5">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Turun</span>
              </span>
            ) : (
              <span className="text-slate-400 flex items-center gap-0.5">
                <Minus className="w-3.5 h-3.5" />
                <span>Stabil</span>
              </span>
            )}
            <span className="text-slate-400 font-mono">
              ({delta >= 0 ? `+${delta}` : delta}°C)
            </span>
          </div>
          <span className="text-[10px] text-slate-400">vs Pembacaan Lalu</span>
        </div>
      </div>

      {/* 2. Status Insinerator Card */}
      <div className={`p-4 sm:p-5 rounded-2xl border shadow-sm flex flex-col justify-between transition-all ${statusInfo.color}`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider opacity-80">
            Status Insinerator
          </span>
          <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-slate-800/80 flex items-center justify-center shadow-xs ${statusInfo.iconColor}`}>
            <StatusIcon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="my-2">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 text-xs font-extrabold rounded-full ${statusInfo.badge}`}>
              {statusInfo.text}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-medium mt-1.5 opacity-90 truncate">
            {statusInfo.desc}
          </p>
        </div>

        <div className="pt-2 border-t border-current/15 flex items-center justify-between text-[11px] sm:text-xs font-medium">
          <span>Kondisi Sensor:</span>
          <span className="font-bold">{sensor_status}</span>
        </div>
      </div>

      {/* 3. Waktu Operasional Card */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">
            Waktu Operasional
          </span>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="my-2">
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white font-mono tracking-tight">
              {summary.system_uptime || '04:12:30'}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 truncate">
            Waktu aktif sejak perangkat booting
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] sm:text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Durasi Bakar:</span>
          <span className="font-bold text-slate-700 dark:text-slate-200 font-mono">
            {summary.combustion_duration || '01:45:20'}
          </span>
        </div>
      </div>

      {/* 4. Total Data & Alarm Card */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">
            Total Telemetri
          </span>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Database className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="my-2">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white font-mono tracking-tight">
              {summary.total_readings ? Number(summary.total_readings).toLocaleString('id-ID') : '0'}
            </span>
            <span className="text-xs font-semibold text-slate-400">Log</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] sm:text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Riwayat Alarm:</span>
          <span className="font-bold text-rose-600 dark:text-rose-400 font-mono">
            {summary.total_alarms || 0} Insiden
          </span>
        </div>
      </div>
    </div>
  );
};

export default SummaryCards;
