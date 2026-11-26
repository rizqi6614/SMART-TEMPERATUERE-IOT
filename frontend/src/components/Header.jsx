import React, { useState, useEffect } from 'react';
import {
  Bell,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Menu,
  Radio,
  Flame,
  CheckCircle2,
  AlertTriangle,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMonitoring } from '../context/MonitoringContext';
import { Link } from 'react-router-dom';

const Header = ({
  title = 'Monitoring Real-Time',
  subtitle = 'AKSARAUNINUS-TPS3R-BABAKANSARI – Deteksi Suhu Insinerator',
  onMenuClick
}) => {
  const { user } = useAuth();
  const {
    deviceStatus,
    unreadNotificationsCount,
    soundEnabled,
    toggleSound,
  } = useMonitoring();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('tp3sr_theme') === 'dark';
  });

  // Digital clock updating every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Theme toggle
  const toggleTheme = () => {
    const nextTheme = !isDarkMode;
    setIsDarkMode(nextTheme);
    if (nextTheme) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('tp3sr_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('tp3sr_theme', 'light');
    }
  };

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((e) => console.log(e));
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch((e) => console.log(e));
        setIsFullscreen(false);
      }
    }
  };

  // Format date & time for Asia/Jakarta (WIB)
  const formattedDate = currentTime.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const formattedTime = currentTime.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }) + ' WIB';

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 shadow-xs transition-colors duration-200">
      {/* Left: Mobile Menu Trigger + Title & Subtitle */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Mobile Hamburger Button */}
        <button
          onClick={onMenuClick}
          title="Buka Menu Navigasi"
          className="md:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-slate-800 dark:text-white tracking-tight truncate">
              {title}
            </h1>
            {deviceStatus.is_demo_mode && (
              <span className="hidden xs:inline-block px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wider shrink-0 animate-pulse">
                Demo
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[200px] sm:max-w-md md:max-w-lg">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Controls & Info */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Device Status Badge */}
        <div className="flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5">
            {deviceStatus.status === 'ONLINE' && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            )}
            <span
              className={`relative inline-flex rounded-full h-2 w-2 sm:h-2.5 sm:w-2.5 ${
                deviceStatus.status === 'ONLINE'
                  ? 'bg-emerald-500'
                  : deviceStatus.status === 'CONNECTING'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            ></span>
          </span>
          <div className="flex flex-col text-left">
            <span className="hidden sm:inline-block text-[9px] text-slate-400 uppercase tracking-wider font-semibold leading-tight">
              ESP32
            </span>
            <span
              className={`text-[10px] sm:text-xs font-bold leading-none ${
                deviceStatus.status === 'ONLINE'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : deviceStatus.status === 'CONNECTING'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {deviceStatus.status === 'ONLINE' ? 'ONLINE' : deviceStatus.status === 'CONNECTING' ? 'CONNECTING' : 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* Live Date & Time Display (Desktop) */}
        <div className="hidden lg:flex flex-col text-right px-3 py-1 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono">
            {formattedTime}
          </span>
          <span className="text-[10px] text-slate-400">
            {formattedDate}
          </span>
        </div>

        {/* Audio Alert Toggle */}
        <button
          onClick={toggleSound}
          title={soundEnabled ? 'Matikan Suara Alarm' : 'Aktifkan Suara Alarm'}
          className={`p-1.5 sm:p-2 rounded-xl transition-all border ${
            soundEnabled
              ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800'
              : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          title={isDarkMode ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
          className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Fullscreen Button (Tablet / Desktop only) */}
        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Keluar Fullscreen' : 'Mode Layar Penuh'}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors hidden sm:block"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Notifications Icon with Unread Badge */}
        <Link
          to="/notifications"
          title="Notifikasi & Alarm"
          className="relative p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white shadow animate-pulse">
              {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
            </span>
          )}
        </Link>

        {/* User Avatar */}
        <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-slate-200 dark:border-slate-800">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs ring-2 ring-blue-500/20 shrink-0">
            {user?.full_name ? user.full_name.charAt(0) : 'B'}
          </div>
          <div className="hidden md:block text-left">
            <span className="block text-xs font-bold text-slate-800 dark:text-white leading-tight truncate max-w-[100px]">
              {user?.full_name || 'Operator'}
            </span>
            <span className="block text-[10px] text-slate-400 capitalize">
              {user?.role === 'ADMIN' ? 'Admin' : 'Operator'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
