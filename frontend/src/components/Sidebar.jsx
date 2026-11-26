import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Flame,
  History,
  Bell,
  Settings,
  Users,
  Info,
  LogOut,
  Radio,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMonitoring } from '../context/MonitoringContext';

const Sidebar = ({ onClose }) => {
  const { user, logout, isAdmin } = useAuth();
  const { deviceStatus, unreadNotificationsCount } = useMonitoring();
  const navigate = useNavigate();

  const handleLogout = () => {
    if (onClose) onClose();
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Monitoring', path: '/monitoring', icon: Flame },
    { name: 'Riwayat Data', path: '/history', icon: History },
    { name: 'Notifikasi', path: '/notifications', icon: Bell, badge: unreadNotificationsCount },
    { name: 'Pengaturan', path: '/settings', icon: Settings },
    ...(isAdmin ? [{ name: 'Manajemen Pengguna', path: '/users', icon: Users }] : []),
    { name: 'Tentang Sistem', path: '/about', icon: Info },
  ];

  return (
    <aside className="w-64 md:w-64 h-full bg-[#0a1b33] text-slate-200 flex flex-col justify-between shrink-0 shadow-2xl z-30 select-none border-r border-[#152e52] relative overflow-hidden">
      {/* Top Section: Branding, Status, and Nav */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Branding Header */}
        <div className="px-4 py-3.5 flex items-center justify-between border-b border-[#152e52]/70 bg-[#081529]/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0 ring-2 ring-emerald-500/40 overflow-hidden">
              <img
                src="/logo-aksara.jpg"
                alt="Aksara Uninus Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-xs tracking-wider text-white leading-tight truncate">
                AKSARA UNINUS
              </span>
              <span className="text-[10px] text-emerald-400 font-bold tracking-wider truncate">
                TPS3R BABAKANSARI
              </span>
            </div>
          </div>

          {/* Close button for mobile drawer */}
          <button
            onClick={onClose}
            title="Tutup Menu"
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Device Status Pill */}
        <div className="mx-3.5 my-3 px-3 py-2 rounded-xl bg-[#0e2547] border border-[#1b3a69] flex items-center justify-between text-xs shrink-0 shadow-xs">
          <div className="flex items-center gap-2">
            <Radio
              className={`w-3.5 h-3.5 ${
                deviceStatus.status === 'ONLINE'
                  ? 'text-emerald-400 animate-pulse'
                  : deviceStatus.status === 'CONNECTING'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            />
            <span className="text-slate-300 font-medium text-[11px]">ESP32 IoT:</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
              deviceStatus.status === 'ONLINE'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : deviceStatus.status === 'CONNECTING'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
            }`}
          >
            {deviceStatus.status}
          </span>
        </div>

        {/* Scrollable Navigation Items */}
        <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-xl font-medium text-xs sm:text-sm transition-all duration-150 group ${
                    isActive
                      ? 'bg-[#1d64d8] text-white shadow-md shadow-blue-900/50 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-[#132c52]'
                  }`
                }
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0 transition-transform group-hover:scale-105" />
                  <span className="truncate">{item.name}</span>
                </div>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-rose-500 text-white rounded-full shrink-0 shadow animate-pulse">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom User Profile Section */}
      <div className="p-3 border-t border-[#152e52]/70 bg-[#081529]/80 shrink-0">
        <div className="flex items-center justify-between p-2 rounded-xl bg-[#0d2242] border border-[#1a3863]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center font-bold text-xs ring-1 ring-blue-300/40 shrink-0 shadow-xs">
              {user?.full_name ? user.full_name.charAt(0) : 'O'}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">
                {user?.full_name || 'Operator TPS3R'}
              </p>
              <p className="text-[10px] text-blue-300 capitalize truncate flex items-center gap-1">
                <ShieldCheck className="w-2.5 h-2.5 inline text-emerald-400" />
                {user?.role || 'Operator'}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Keluar / Logout"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
