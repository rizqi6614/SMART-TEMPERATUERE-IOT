import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';

const PAGE_TITLES = {
  '/': { title: 'Monitoring Real-Time', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Deteksi Suhu Insinerator' },
  '/monitoring': { title: 'Monitoring Real-Time', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Deteksi Suhu Insinerator' },
  '/history': { title: 'Riwayat Data & Laporan', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Log Historis Suhu & Unduh Laporan' },
  '/notifications': { title: 'Notifikasi & Alarm', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Pusat Peringatan Dini Suhu Insinerator' },
  '/settings': { title: 'Pengaturan Sistem', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Konfigurasi Parameter Sensor, Alarm, MQTT & WiFi' },
  '/users': { title: 'Manajemen Pengguna', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Pengelolaan Hak Akses Operator & Administrator' },
  '/about': { title: 'Tentang Sistem', subtitle: 'AKSARAUNINUS-TPS3R-BABAKANSARI – Spesifikasi Teknis, Skema Wiring ESP32 & MAX6675' },
};

const MainLayout = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a1628] flex items-center justify-center text-white text-xs">
        Memuat Sistem Monitoring Insinerator...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const currentMeta = PAGE_TITLES[location.pathname] || {
    title: 'Monitoring Insinerator',
    subtitle: 'Sistem Telemetri Suhu TPS3R',
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f0f4f9] dark:bg-slate-950 font-sans">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden transition-opacity"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar Drawer (Mobile) / Permanent Side Nav (Desktop) */}
      <div
        className={`fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-in-out md:static md:translate-x-0 h-full ${
          mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <Sidebar onClose={() => setMobileSidebarOpen(false)} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Unified Top Header Bar */}
        <Header
          title={currentMeta.title}
          subtitle={currentMeta.subtitle}
          onMenuClick={() => setMobileSidebarOpen(true)}
        />

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
