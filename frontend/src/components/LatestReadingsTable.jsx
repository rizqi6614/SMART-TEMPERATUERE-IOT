import React, { useState, useMemo } from 'react';
import {
  Search,
  FileSpreadsheet,
  Download,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { exportService } from '../services/api';

const LatestReadingsTable = ({ readings = [], onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filtered readings
  const filteredReadings = useMemo(() => {
    return readings.filter((item) => {
      const matchStatus =
        statusFilter === 'ALL' || item.status === statusFilter;
      const matchSearch =
        searchTerm === '' ||
        String(item.temperature).includes(searchTerm) ||
        (item.status && item.status.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.timestamp && item.timestamp.includes(searchTerm));
      return matchStatus && matchSearch;
    });
  }, [readings, searchTerm, statusFilter]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredReadings.length / itemsPerPage));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredReadings.slice(start, start + itemsPerPage);
  }, [filteredReadings, currentPage]);

  const handleExportCsv = () => {
    window.open(exportService.getExportUrl('csv'), '_blank');
  };

  const handleExportExcel = () => {
    window.open(exportService.getExportUrl('excel'), '_blank');
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Table Header Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white">
            Data Pengukuran Terbaru
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Log telemetri suhu yang diterima dari ESP32 melalui MQTT
          </p>
        </div>

        {/* Action buttons & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2">
            {/* Search bar */}
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari suhu..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full sm:w-44 pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Semua</option>
              <option value="NORMAL">Normal</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
              <option value="SENSOR_ERROR">Error</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            {/* Export CSV */}
            <button
              onClick={handleExportCsv}
              title="Export CSV"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Export Excel */}
            <button
              onClick={handleExportExcel}
              title="Export Excel"
              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Table Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[580px]">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-3.5 py-2.5 text-center w-12">No</th>
              <th className="px-3.5 py-2.5">Waktu (WIB)</th>
              <th className="px-3.5 py-2.5">Tanggal</th>
              <th className="px-3.5 py-2.5">Suhu (°C)</th>
              <th className="px-3.5 py-2.5">Status</th>
              <th className="px-3.5 py-2.5">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center py-8 text-slate-400">
                  Tidak ada data pengukuran yang cocok dengan kriteria
                </td>
              </tr>
            ) : (
              paginatedData.map((row, index) => {
                const dateObj = new Date(row.timestamp);
                const timeStr = dateObj.toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                });
                const dateStr = dateObj.toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                });

                return (
                  <tr
                    key={row.id || index}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-3.5 py-2.5 text-center text-slate-400 font-mono">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {timeStr}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                      {dateStr}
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
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                      {row.notes || (
                        row.status === 'CRITICAL'
                          ? 'Suhu melampaui batas kritis'
                          : row.status === 'WARNING'
                          ? 'Mendekati ambang batas'
                          : 'Operasional pembakaran normal'
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div>
          Menampilkan{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {paginatedData.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
          </strong>{' '}
          -{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {Math.min(currentPage * itemsPerPage, filteredReadings.length)}
          </strong>{' '}
          dari <strong className="text-slate-700 dark:text-slate-200">{filteredReadings.length}</strong> data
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
  );
};

export default LatestReadingsTable;
