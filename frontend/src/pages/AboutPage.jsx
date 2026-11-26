import React from 'react';
import {
  Info,
  Cpu,
  Flame,
  Radio,
  Server,
  Layers,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  FileCode2,
  HardDrive
} from 'lucide-react';

const AboutPage = () => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-blue-950 text-white p-6 sm:p-8 rounded-2xl shadow-lg border border-emerald-800/40">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-2">
          <div className="w-16 h-16 rounded-2xl bg-white p-2 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0 ring-2 ring-emerald-400/40 overflow-hidden">
            <img src="/logo-aksara.jpg" alt="Aksara Uninus Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Dokumentasi Sistem IoT • Aksara Mahasiswa UNINUS 2026
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              AKSARAUNINUS - TPS3R BABAKANSARI
            </h2>
            <p className="text-xs text-slate-300 font-medium">
              Smart Temperature Monitoring System Insinerator Pembakaran Sampah
            </p>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed mt-2">
          Sistem telemetri industri berbasis IoT untuk pemantauan suhu ruang bakar insinerator TPS 3R Babakansari secara real-time yang dikembangkan oleh Mahasiswa Aksara UNINUS 2026 dengan mikrokontroler ESP32, MAX6675 Cold-Junction-Compensated K-Thermocouple-to-Digital Converter, protokol MQTT Mosquitto, dan antarmuka web modern.
        </p>
      </div>

      {/* 1. Hardware Pinout Wiring Diagram */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Cpu className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          Skema Pengkabelan Hardware (Wiring MAX6675 ke ESP32)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Gunakan koneksi SPI hardware atau software SPI berikut antara modul MAX6675 dan board ESP32:
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[500px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">Pin MAX6675</th>
                <th className="px-4 py-3">Fungsi Pin</th>
                <th className="px-4 py-3">Pin ESP32 DevKit</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <td className="px-4 py-3 font-mono font-bold text-rose-600">VCC</td>
                <td className="px-4 py-3">Power Supply (+3.3V / +5V)</td>
                <td className="px-4 py-3 font-mono font-bold">3V3 / VIN (5V)</td>
                <td className="px-4 py-3 text-slate-500">Direkomendasikan tegangan stabil 3.3V</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <td className="px-4 py-3 font-mono font-bold text-slate-800 dark:text-white">GND</td>
                <td className="px-4 py-3">Ground Reference</td>
                <td className="px-4 py-3 font-mono font-bold">GND</td>
                <td className="px-4 py-3 text-slate-500">Common ground bersama mikrokontroler</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <td className="px-4 py-3 font-mono font-bold text-blue-600">SCK</td>
                <td className="px-4 py-3">SPI Serial Clock Input</td>
                <td className="px-4 py-3 font-mono font-bold">GPIO 18 (SCK)</td>
                <td className="px-4 py-3 text-slate-500">Clock sinkronisasi pembacaan data 12-bit</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <td className="px-4 py-3 font-mono font-bold text-amber-600">CS / SS</td>
                <td className="px-4 py-3">Chip Select (Active LOW)</td>
                <td className="px-4 py-3 font-mono font-bold">GPIO 5 (CS)</td>
                <td className="px-4 py-3 text-slate-500">Ditarik LOW saat ESP32 membaca data</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                <td className="px-4 py-3 font-mono font-bold text-emerald-600">SO / MISO</td>
                <td className="px-4 py-3">Serial Data Output (Read Only)</td>
                <td className="px-4 py-3 font-mono font-bold">GPIO 19 (MISO)</td>
                <td className="px-4 py-3 text-slate-500">Data biner suhu dari konverter ADC</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 bg-slate-50/30">
                <td className="px-4 py-3 font-mono font-bold text-indigo-600">T+ / T-</td>
                <td className="px-4 py-3">Terminal Screw Probe Thermocouple</td>
                <td className="px-4 py-3 font-mono">Probe Type K</td>
                <td className="px-4 py-3 text-slate-500">T+ (Kuning/Merah), T- (Biru/Hitam)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Architecture & Data Flow */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          Alur Arsitektur Komunikasi IoT End-to-End
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs text-center font-medium">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <Flame className="w-6 h-6 text-orange-500 mb-2" />
            <strong className="text-slate-800 dark:text-white">Thermocouple Type K</strong>
            <span className="text-[10px] text-slate-400 mt-1">Sensor Suhu Ruang Bakar Insinerator</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <Cpu className="w-6 h-6 text-blue-500 mb-2" />
            <strong className="text-slate-800 dark:text-white">ESP32 + MAX6675</strong>
            <span className="text-[10px] text-slate-400 mt-1">ADC SPI & WiFi MQTT Publisher</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <Radio className="w-6 h-6 text-purple-500 mb-2" />
            <strong className="text-slate-800 dark:text-white">Mosquitto MQTT</strong>
            <span className="text-[10px] text-slate-400 mt-1">QoS 1 Message Broker & LWT</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <Server className="w-6 h-6 text-emerald-500 mb-2" />
            <strong className="text-slate-800 dark:text-white">FastAPI + PostgreSQL</strong>
            <span className="text-[10px] text-slate-400 mt-1">Validation, ORM & WebSocket</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <HardDrive className="w-6 h-6 text-cyan-500 mb-2" />
            <strong className="text-slate-800 dark:text-white">React + Recharts</strong>
            <span className="text-[10px] text-slate-400 mt-1">Industrial Real-Time Dashboard</span>
          </div>
        </div>
      </div>

      {/* 3. MQTT Topics Reference */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Radio className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          Struktur Topic MQTT Standar Industri
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">tps3r/insinerator01/temperature</span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Pengiriman telemetri suhu real-time dalam format JSON (QoS 1).
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">tps3r/insinerator01/status</span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Status koneksi online/offline ESP32 via Last Will and Testament (LWT) retained.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">tps3r/insinerator01/heartbeat</span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Heartbeat periodik berkala untuk memastikan perangkat tidak freeze/hang.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">tps3r/insinerator01/sensor</span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Status diagnostik modul MAX6675 dan integritas kabel thermocouple.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;

