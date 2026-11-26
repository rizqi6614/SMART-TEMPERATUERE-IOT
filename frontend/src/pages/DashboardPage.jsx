import React, { useState } from 'react';
import {
  LayoutGrid,
  RefreshCw,
  Flame,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useMonitoring } from '../context/MonitoringContext';
import GaugeMeter from '../components/GaugeMeter';
import SummaryCards from '../components/SummaryCards';
import TemperatureChart from '../charts/TemperatureChart';
import SensorDetailCard from '../components/SensorDetailCard';
import LatestReadingsTable from '../components/LatestReadingsTable';

const DashboardPage = () => {
  const {
    currentReading,
    summary,
    deviceStatus,
    thresholds,
    recentReadings,
    isMqttConnected,
    mqttBroker,
    lastUpdated,
    refreshData,
  } = useMonitoring();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [chartRefreshSignal, setChartRefreshSignal] = useState(0);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setChartRefreshSignal((prev) => prev + 1);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const formattedLastUpdated = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }) + ' WIB'
    : '-';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. TOP OVERVIEW CARD (Matching Reference Image Style) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Card Header Bar */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-white/60 dark:bg-slate-900/60">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white truncate">
              Monitoring Real-Time
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="text-[11px] sm:text-xs">
              Diperbarui: <strong className="text-slate-700 dark:text-slate-200">{formattedLastUpdated}</strong>
            </span>
            <button
              onClick={handleManualRefresh}
              title="Refresh Data"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Card Content Grid: Gauge Meter + Quick Status Cards */}
        <div className="p-3.5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center">
          {/* Main Gauge Meter (Left / Col 5) */}
          <div className="lg:col-span-5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/80 flex items-center justify-center p-2 sm:p-4">
            <GaugeMeter
              temperature={currentReading.temperature}
              status={currentReading.status}
              min={0}
              max={1200}
              warningLimit={thresholds.temp_warning_max}
              criticalLimit={thresholds.temp_critical}
              sensorStatus={currentReading.sensor_status}
            />
          </div>

          {/* Quick Metrics (Right / Col 7) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {/* Quick Card 1: Insinerator Status */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-400">Kondisi Operasional</span>
                <Flame className={`w-4 h-4 sm:w-5 sm:h-5 ${currentReading.temperature > 150 ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`} />
              </div>
              <div className="my-2">
                <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white font-mono">
                  {currentReading.status === 'CRITICAL' ? 'BAHAYA' :
                   currentReading.status === 'WARNING' ? 'WASPADA' :
                   currentReading.status === 'SENSOR_ERROR' ? 'SENSOR RUSAK' : 'STABIL'}
                </span>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Batas Aman: &lt; {thresholds.temp_warning_max}°C
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center gap-1.5 text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{currentReading.temperature > 150 ? 'Insinerasi Berlangsung' : 'Sistem Siap Digunakan'}</span>
              </div>
            </div>

            {/* Quick Card 2: Durasi Pembakaran */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-400">Durasi Insinerator</span>
                <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500" />
              </div>
              <div className="my-2">
                <span className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white font-mono">
                  {summary.combustion_duration || '00:00:00'}
                </span>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Waktu pembakaran hari ini
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <span>Total Sampel:</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {summary.total_readings || recentReadings.length} Log
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. REAL-TIME STATUS BANNER */}
      <div className={`px-4 py-2.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs ${
        isMqttConnected && deviceStatus.status === 'ONLINE'
          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
          : isMqttConnected
          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
          : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}>
        <div className={`flex items-center gap-2 text-xs font-medium ${
          isMqttConnected && deviceStatus.status === 'ONLINE'
            ? 'text-emerald-800 dark:text-emerald-300'
            : isMqttConnected
            ? 'text-amber-800 dark:text-amber-300'
            : 'text-slate-600 dark:text-slate-300'
        }`}>
          <span className="relative flex h-2 w-2 shrink-0">
            {isMqttConnected && deviceStatus.status === 'ONLINE' && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              isMqttConnected && deviceStatus.status === 'ONLINE'
                ? 'bg-emerald-500'
                : isMqttConnected
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}></span>
          </span>
          <span className="text-[11px] sm:text-xs">
            {deviceStatus.is_demo_mode
              ? 'Mode Demo (Simulator) aktif — matikan di Pengaturan untuk mode sensor ESP32 saja'
              : isMqttConnected && deviceStatus.status === 'ONLINE'
              ? `Real-time aktif via MQTT Broker (${mqttBroker}) • Data langsung dari sensor ESP32 MAX6675`
              : isMqttConnected
              ? `Terhubung ke MQTT Broker (${mqttBroker}) • Menunggu pengiriman data dari ESP32...`
              : `Menghubungkan ke MQTT Broker (${mqttBroker})...`}
          </span>
        </div>

        <button
          onClick={handleManualRefresh}
          className="self-end sm:self-auto flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-slate-800 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
        >
          <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 3. SUMMARY CARDS ROW */}
      <SummaryCards
        currentReading={currentReading}
        summary={summary}
        deviceStatus={deviceStatus}
        thresholds={thresholds}
      />

      {/* 4. REAL-TIME TEMPERATURE CHART */}
      <TemperatureChart
        warningLimit={thresholds.temp_warning_max}
        criticalLimit={thresholds.temp_critical}
        refreshSignal={chartRefreshSignal}
      />

      {/* 5. HARDWARE SENSOR DETAIL & LATEST DATA TABLE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-1">
          <SensorDetailCard
            currentReading={currentReading}
            deviceStatus={deviceStatus}
          />
        </div>
        <div className="lg:col-span-2">
          <LatestReadingsTable
            readings={recentReadings}
            onRefresh={handleManualRefresh}
          />
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
