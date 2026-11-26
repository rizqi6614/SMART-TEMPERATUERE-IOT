import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Lock, User, AlertCircle, ShieldCheck, Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Username atau password salah. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (uname, pass) => {
    setUsername(uname);
    setPassword(pass);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#0a1628] relative overflow-hidden font-sans">
      {/* Background Industrial Grid & Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(#1e3a5f_1px,transparent_1px)] [background-size:24px_24px] opacity-25"></div>
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none"></div>

      {/* Main Login Card */}
      <div className="relative w-full max-w-md bg-[#0f233f] border border-[#1b3a69] rounded-3xl p-8 shadow-2xl backdrop-blur-md">
        {/* Brand Logo & Title */}
        <div className="text-center mb-6">
          <div className="w-20 h-20 rounded-2xl bg-white p-2 mx-auto flex items-center justify-center shadow-xl shadow-emerald-500/20 mb-4 ring-4 ring-emerald-500/30 overflow-hidden">
            <img src="/logo-aksara.jpg" alt="Aksara Uninus Logo" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-lg font-extrabold text-white tracking-tight leading-snug">
            AKSARAUNINUS - TPS3R BABAKANSARI
          </h1>
          <p className="text-xs text-emerald-400 font-semibold mt-1">
            Smart Temperature Monitoring System Insinerator
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full pl-10 pr-4 py-2.5 bg-[#0a1b33] border border-[#1c3e70] rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-10 pr-4 py-2.5 bg-[#0a1b33] border border-[#1c3e70] rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all duration-200 disabled:opacity-50 mt-2"
          >
            {loading ? 'Memverifikasi Akses...' : 'Masuk ke Dashboard'}
          </button>
        </form>

        {/* Quick Demo Credentials for Fast Evaluation */}
        <div className="mt-6 pt-5 border-t border-[#1b3a69]/80 text-center">
          <span className="text-[11px] font-semibold text-slate-400 block mb-2">
            Akun Default Pengujian:
          </span>
          <div className="flex gap-2 justify-center">
            <button
              type="button"
              onClick={() => handleQuickLogin('admin', 'admin123')}
              className="px-3 py-1.5 rounded-lg bg-[#0d274a] hover:bg-[#133869] text-[11px] font-mono text-blue-300 border border-[#1f4780] transition-colors"
            >
              Admin: admin / admin123
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('operator', 'operator123')}
              className="px-3 py-1.5 rounded-lg bg-[#0d274a] hover:bg-[#133869] text-[11px] font-mono text-emerald-300 border border-[#1f4780] transition-colors"
            >
              Operator: operator / operator123
            </button>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-6 text-center text-[10px] text-slate-400">
          Aksara Mahasiswa UNINUS 2026 • TPS3R Babakansari • ESP32 & MAX6675 SPI
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

