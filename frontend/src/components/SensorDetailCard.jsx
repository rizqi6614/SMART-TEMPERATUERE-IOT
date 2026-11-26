import React from 'react';
import {
  Cpu,
  Wifi,
  Radio,
  MapPin,
  Clock,
  ShieldCheck,
  Zap,
  Activity
} from 'lucide-react';

const SensorDetailCard = ({ currentReading, deviceStatus }) => {
  const { sensor, module, timestamp, sensor_status } = currentReading;
  const { rssi, ssid, ip_address, device_id, status } = deviceStatus;

  // Signal quality calculation based on RSSI
  const getSignalStrength = (rssiVal) => {
    if (!rssiVal) return { label: 'Tidak ada sinyal', bars: 0, color: 'text-slate-400' };
    if (rssiVal >= -60) return { label: 'Sangat Kuat', bars: 4, color: 'text-emerald-500' };
    if (rssiVal >= -70) return { label: 'Baik', bars: 3, color: 'text-emerald-400' };
    if (rssiVal >= -80) return { label: 'Cukup', bars: 2, color: 'text-amber-500' };
    return { label: 'Lemah', bars: 1, color: 'text-rose-500' };
  };

  const signal = getSignalStrength(rssi);

  const formattedLastRead = timestamp
    ? new Date(timestamp).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB'
    : '-';

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h4 className="text-sm font-bold text-slate-800 dark:text-white">
              Detail Sensor & Modul
            </h4>
          </div>
          <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${sensor_status === 'OK'
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 animate-pulse'
            }`}>
            {sensor_status === 'OK' ? 'Sensor OK' : 'Sensor Error'}
          </span>
        </div>

        {/* Specifications Grid */}
        <div className="grid grid-cols-2 gap-3.5 my-4 text-xs">
          <div>
            <span className="text-slate-400 block text-[11px]">Jenis Sensor</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {sensor || 'Thermocouple Type K'}
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px]">Modul Pembaca</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {module || 'MAX6675 (SPI)'}
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px]">Rentang Ukur</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              0 °C – 1024 °C (1200 °C Max)
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px]">Resolusi Pembacaan</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              0.25 °C (Display 0.1 °C)
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px]">Lokasi Sensor</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-red-500 shrink-0" />
              Ruang Bakar Utama (Chamber)
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px]">Pembacaan Terakhir</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 font-mono">
              {formattedLastRead}
            </span>
          </div>
        </div>
      </div>

      {/* Network & Hardware Status Footer */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 -mx-5 -mb-5 p-4 rounded-b-2xl">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Wifi className={`w-4 h-4 ${signal.color}`} />
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-200 text-[11px]">
                {ssid && ssid !== '-' ? ssid : 'Menunggu WiFi ESP32'} ({rssi !== null && rssi !== undefined ? `${rssi} dBm` : '- dBm'})
              </p>
              <p className="text-[10px] text-slate-400">IP: {ip_address || '-'}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">ID Perangkat</span>
            <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
              {device_id || 'ESP32_TPS3R_01'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SensorDetailCard;

