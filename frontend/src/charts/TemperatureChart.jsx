import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Calendar, RefreshCw, AlertCircle } from 'lucide-react';
import { temperatureService } from '../services/api';
import { useMonitoring } from '../context/MonitoringContext';

const TIME_RANGES = [
  { label: '1 Jam', value: '1h' },
  { label: '6 Jam', value: '6h' },
  { label: '12 Jam', value: '12h' },
  { label: '1 Hari', value: '24h' },
  { label: '1 Minggu', value: '7d' },
];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-2.5 rounded-xl shadow-xl border border-slate-700 text-xs backdrop-blur-sm">
        <p className="font-semibold text-slate-300 mb-1 font-mono text-[11px]">{label || data.time}</p>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-400"></span>
          <span className="text-slate-300">Suhu:</span>
          <span className="font-bold text-white font-mono text-xs">{data.temperature}°C</span>
        </div>
        {data.status && (
          <div className="mt-1 pt-1 border-t border-slate-700/60 flex items-center justify-between gap-3 text-[10px]">
            <span className="text-slate-400">Status:</span>
            <span className={`font-bold uppercase ${
              data.status === 'CRITICAL' ? 'text-rose-400' :
              data.status === 'WARNING' ? 'text-amber-400' :
              'text-emerald-400'
            }`}>
              {data.status}
            </span>
          </div>
        )}
      </div>
    );
  }
  return null;
};

const TemperatureChart = ({
  warningLimit = 800,
  criticalLimit = 1000,
  refreshSignal
}) => {
  const { allReadings } = useMonitoring();
  const [timeRange, setTimeRange] = useState('12h');
  const [backendData, setBackendData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [isCustom, setIsCustom] = useState(false);

  const rangeMsMap = {
    '1h': 1 * 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '12h': 12 * 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
  };

  // Fetch optional historical data from backend
  const fetchChartData = async () => {
    setIsLoading(true);
    try {
      const params = isCustom && customStart && customEnd
        ? { start_time: customStart, end_time: customEnd }
        : { range: timeRange };

      const res = await temperatureService.getHistory({ ...params, limit: 120 });
      if (res && Array.isArray(res.data)) {
        setBackendData(res.data);
      }
    } catch (err) {
      console.warn('Failed to load chart data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchChartData();
  }, [timeRange, refreshSignal]);

  // Prioritize real-time live MQTT readings (allReadings); fallback to backend history if empty
  const chartData = useMemo(() => {
    const source = allReadings && allReadings.length > 0 ? allReadings : backendData;
    const now = Date.now();
    const minTs = isCustom && customStart
      ? new Date(customStart).getTime()
      : now - (rangeMsMap[timeRange] || rangeMsMap['12h']);
    const maxTs = isCustom && customEnd ? new Date(customEnd).getTime() : now + 60000;

    return source
      .filter((item) => {
        const ts = new Date(item.timestamp).getTime();
        return Number.isFinite(ts) && ts >= minTs && ts <= maxTs;
      })
      .slice(0, 120)
      .reverse()
      .map((item) => {
        const dateObj = new Date(item.timestamp);
        const timeStr = dateObj.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
        return {
          ...item,
          time: timeStr,
          fullDate: dateObj.toLocaleString('id-ID'),
          temperature: Number(item.temperature),
        };
      });
  }, [allReadings, backendData, timeRange, isCustom, customStart, customEnd]);

  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 1200];
    const temps = chartData.map((d) => d.temperature);
    const minVal = Math.min(...temps);
    const maxVal = Math.max(...temps);
    const safeMin = Math.max(0, Math.floor(minVal - 50));
    const safeMax = Math.max(criticalLimit + 100, Math.ceil(maxVal + 50));
    return [safeMin, safeMax];
  }, [chartData, criticalLimit]);

  return (
    <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
            Grafik Suhu Insinerator
            {isLoading && (
              <RefreshCw className="w-3.5 h-3.5 text-blue-500 animate-spin" />
            )}
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Pemantauan kurva suhu pembakaran aktual terhadap batas toleransi
          </p>
        </div>

        {/* Time range pills with horizontal scroll on mobile */}
        <div className="overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5">
          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl shrink-0">
            {TIME_RANGES.map((r) => (
              <button
                key={r.value}
                onClick={() => {
                  setIsCustom(false);
                  setTimeRange(r.value);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  !isCustom && timeRange === r.value
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
            <button
              onClick={() => setIsCustom(!isCustom)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all whitespace-nowrap ${
                isCustom
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Kustom</span>
            </button>
          </div>
        </div>
      </div>

      {/* Custom date range picker drawer */}
      {isCustom && (
        <div className="mb-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium text-[11px] shrink-0">Dari:</span>
            <input
              type="datetime-local"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium text-[11px] shrink-0">Sampai:</span>
            <input
              type="datetime-local"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full sm:w-auto px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
            />
          </div>
          <button
            onClick={fetchChartData}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors text-xs"
          >
            Terapkan Filter
          </button>
        </div>
      )}

      {/* Chart Canvas */}
      <div className="w-full h-64 sm:h-80 md:h-96">
        {chartData.length === 0 && !isLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
            <AlertCircle className="w-8 h-8 opacity-40" />
            <p className="text-xs">Belum ada data pengukuran pada rentang waktu ini</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 12, right: 12, left: -22, bottom: 0 }}
            >
              <defs>
                <linearGradient id="tempGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="60%" stopColor="#38bdf8" stopOpacity={0.12} />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#94a3b8"
                opacity={0.2}
              />

              <XAxis
                dataKey="time"
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />

              <YAxis
                domain={yDomain}
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                unit="°C"
              />

              <Tooltip content={<CustomTooltip />} />

              {/* Reference Lines for Warning and Critical Limits */}
              <ReferenceLine
                y={warningLimit}
                label={{
                  value: `Batas Warning (${warningLimit}°C)`,
                  fill: '#f59e0b',
                  fontSize: 9,
                  position: 'insideTopRight'
                }}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />

              <ReferenceLine
                y={criticalLimit}
                label={{
                  value: `Batas Kritis (${criticalLimit}°C)`,
                  fill: '#dc2626',
                  fontSize: 9,
                  position: 'insideTopRight'
                }}
                stroke="#dc2626"
                strokeDasharray="3 3"
                strokeWidth={1.5}
              />

              <Area
                type="monotone"
                dataKey="temperature"
                name="Suhu (°C)"
                stroke="#2563eb"
                strokeWidth={2.5}
                fill="url(#tempGradient)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default TemperatureChart;
