import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  Calendar,
  Search,
  Download,
  FileSpreadsheet,
  Printer,
  ChevronLeft,
  ChevronRight,
  Flame,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  BarChart3
} from 'lucide-react';
import { temperatureService, exportService } from '../services/api';
import { isStandaloneDemoMode, downloadDemoCsv } from '../services/demoFallback';
import { useMonitoring } from '../context/MonitoringContext';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

const HistoryPage = () => {
  const { allReadings } = useMonitoring();
  const [backendData, setBackendData] = useState([]);
  const [backendStats, setBackendStats] = useState({
    min_temp: 0,
    max_temp: 0,
    avg_temp: 0,
    total_records: 0,
    alarm_count: 0
  });
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const itemsPerPage = 15;

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const params = {
        limit: 500,
        ...(startDate ? { start_time: startDate } : {}),
        ...(endDate ? { end_time: endDate } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {})
      };

      const [histRes, statRes] = await Promise.allSettled([
        temperatureService.getHistory(params),
        temperatureService.getStatistics(params)
      ]);

      if (histRes.status === 'fulfilled' && histRes.value?.data) {
        setBackendData(histRes.value.data);
      }
      if (statRes.status === 'fulfilled' && statRes.value) {
        setBackendStats(statRes.value);
      }
    } catch (err) {
      console.warn('Failed to fetch history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [startDate, endDate, statusFilter]);

  // Prioritize real-time recorded MQTT readings; apply date & status filters accurately
  const data = useMemo(() => {
    const source = allReadings && allReadings.length > 0 ? allReadings : backendData;
    return source.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (startDate) {
        const startMs = new Date(`${startDate}T00:00:00`).getTime();
        if (new Date(item.timestamp).getTime() < startMs) return false;
      }
      if (endDate) {
        const endMs = new Date(`${endDate}T23:59:59`).getTime();
        if (new Date(item.timestamp).getTime() > endMs) return false;
      }
      return true;
    });
  }, [allReadings, backendData, startDate, endDate, statusFilter]);

  const statistics = useMemo(() => {
    if (allReadings && allReadings.length > 0) {
      if (data.length === 0) {
        return { min_temp: 0, max_temp: 0, avg_temp: 0, total_records: 0, alarm_count: 0 };
      }
      const temps = data.map((d) => Number(d.temperature)).filter((t) => Number.isFinite(t));
      return {
        min_temp: temps.length ? Math.min(...temps) : 0,
        max_temp: temps.length ? Math.max(...temps) : 0,
        avg_temp: temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : 0,
        total_records: data.length,
        alarm_count: data.filter((d) => d.status === 'WARNING' || d.status === 'CRITICAL' || d.status === 'SENSOR_ERROR').length,
      };
    }
    return backendStats;
  }, [allReadings, data, backendStats]);

  // Client search filter
  const filteredData = useMemo(() => {
    if (!searchTerm) return data;
    return data.filter((item) =>
      String(item.temperature).includes(searchTerm) ||
      (item.status && item.status.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.timestamp && item.timestamp.includes(searchTerm)) ||
      (item.device_id && item.device_id.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [data, searchTerm]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  // Chart data for history (subsampled if large)
  const chartPoints = useMemo(() => {
    const step = Math.max(1, Math.floor(filteredData.length / 50));
    return filteredData
      .filter((_, idx) => idx % step === 0)
      .slice(0, 50)
      .reverse()
      .map((d) => ({
        time: new Date(d.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        temperature: Number(d.temperature),
      }));
  }, [filteredData]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    if (isStandaloneDemoMode() || (allReadings && allReadings.length > 0)) {
      downloadDemoCsv(filteredData);
      return;
    }
    window.open(exportService.getExportUrl('csv', { start_time: startDate, end_time: endDate }), '_blank');
  };

  const handleExportExcel = () => {
    if (isStandaloneDemoMode() || (allReadings && allReadings.length > 0)) {
      downloadDemoCsv(filteredData);
      return;
    }
    window.open(exportService.getExportUrl('excel', { start_time: startDate, end_time: endDate }), '_blank');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <History className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" />
            Riwayat Pengukuran Suhu
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Log historis pengukuran sensor MAX6675 dan thermocouple type K
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 print:hidden">
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards for Filtered Range */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider">
            Total Log Data
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white font-mono mt-1">
            {statistics.total_records ? statistics.total_records.toLocaleString('id-ID') : filteredData.length}
          </p>
          <span className="text-[10px] text-slate-400">rekaman pengukuran</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider">
            Suhu Rata-Rata
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-blue-600 dark:text-blue-400 font-mono mt-1">
            {statistics.avg_temp ? Number(statistics.avg_temp).toFixed(1) : '0.0'} °C
          </p>
          <span className="text-[10px] text-slate-400">dalam rentang waktu</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider">
            Suhu Tertinggi
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-rose-600 dark:text-rose-400 font-mono mt-1">
            {statistics.max_temp ? Number(statistics.max_temp).toFixed(1) : '0.0'} °C
          </p>
          <span className="text-[10px] text-slate-400">puncak pembakaran</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-wider">
            Kejadian Alarm
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400 font-mono mt-1">
            {statistics.alarm_count || 0} Insiden
          </p>
          <span className="text-[10px] text-slate-400">warning & critical</span>
        </div>
      </div>

      {/* Mini Trend Chart for Filtered Data */}
      {chartPoints.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-500" />
            Kurva Suhu Periode Terpilih
          </h4>
          <div className="w-full h-36 sm:h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 9 }} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 9 }} unit="°C" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter and Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Filters Bar */}
        <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30 print:hidden">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium text-[11px]">Mulai:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium text-[11px]">Sampai:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Semua</option>
              <option value="NORMAL">Normal</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
              <option value="SENSOR_ERROR">Error</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari suhu/status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full sm:w-44 pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              onClick={fetchData}
              title="Refresh Riwayat"
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[650px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-3.5 py-2.5 text-center w-12">No</th>
                <th className="px-3.5 py-2.5">Waktu (WIB)</th>
                <th className="px-3.5 py-2.5">Suhu Aktual</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Device ID</th>
                <th className="px-3.5 py-2.5">Status Sensor</th>
                <th className="px-3.5 py-2.5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-10 text-slate-400">
                    Tidak ada rekaman data pada rentang waktu yang dipilih
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, idx) => {
                  const dateObj = new Date(row.timestamp);
                  const formattedTs = dateObj.toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  }) + ' WIB';

                  return (
                    <tr key={row.id || idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 text-center text-slate-400 font-mono">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {formattedTs}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                        <span className="text-sm">{Number(row.temperature).toFixed(1)}</span>
                        <span className="text-[10px] text-slate-400 ml-0.5">°C</span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            row.status === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : row.status === 'WARNING'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : row.status === 'SENSOR_ERROR'
                              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {row.status === 'CRITICAL' ? (
                            <Flame className="w-3 h-3 text-rose-500" />
                          ) : row.status === 'WARNING' ? (
                            <AlertTriangle className="w-3 h-3 text-amber-500" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          )}
                          {row.status || 'NORMAL'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 font-mono">
                        {row.device_id || 'ESP32_TPS3R_01'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className={`text-[10px] font-semibold ${row.sensor_status === 'OK' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                          {row.sensor_status || 'OK'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                        {row.notes || (row.status === 'NORMAL' ? 'Insinerasi normal' : 'Ambang terlampaui')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 print:hidden">
          <div>
            Menampilkan{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {filteredData.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
            </strong>{' '}
            -{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {Math.min(currentPage * itemsPerPage, filteredData.length)}
            </strong>{' '}
            dari <strong className="text-slate-700 dark:text-slate-200">{filteredData.length}</strong> baris
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono font-medium">
              Hal {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HistoryPage;
