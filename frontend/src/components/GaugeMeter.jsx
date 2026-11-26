import React from 'react';
import { Thermometer, AlertTriangle, ShieldCheck, Flame } from 'lucide-react';

const GaugeMeter = ({
  temperature = 0,
  status = 'NORMAL',
  min = 0,
  max = 1200,
  warningLimit = 800,
  criticalLimit = 1000,
  sensorStatus = 'OK'
}) => {
  // Clamp value between min and max
  const validTemp = isNaN(temperature) ? 0 : Math.min(Math.max(temperature, min), max);
  const percentage = (validTemp - min) / (max - min);

  // Circular gauge math for 240 degree arc
  // Radius = 68, Center = (100, 100)
  const radius = 68;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  // Arc angle: 240 degrees, leaving 120 degrees open at the bottom
  const arcLength = circumference * (240 / 360);
  const strokeDashoffset = arcLength - (arcLength * percentage);

  // Status configuration
  let statusBadgeColor = 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
  let statusText = 'Normal';
  let arcStrokeColor = 'url(#normalGradient)';

  if (sensorStatus !== 'OK' || status === 'SENSOR_ERROR') {
    statusBadgeColor = 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    statusText = 'Sensor Error';
    arcStrokeColor = '#94a3b8';
  } else if (status === 'CRITICAL' || validTemp >= criticalLimit) {
    statusBadgeColor = 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 animate-pulse';
    statusText = 'Critical';
    arcStrokeColor = 'url(#criticalGradient)';
  } else if (status === 'WARNING' || validTemp >= warningLimit) {
    statusBadgeColor = 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    statusText = 'Warning';
    arcStrokeColor = 'url(#warningGradient)';
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 p-2 sm:p-4 w-full justify-center">
      {/* SVG Arc Gauge */}
      <div className="relative w-32 h-32 sm:w-40 sm:h-40 shrink-0 flex items-center justify-center">
        <svg
          className="w-full h-full transform -rotate-[210deg]"
          viewBox="0 0 200 200"
        >
          <defs>
            {/* Gradients matching industrial palette */}
            <linearGradient id="normalGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <linearGradient id="warningGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id="criticalGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
          </defs>

          {/* Background Track Arc */}
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-slate-800"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />

          {/* Active Value Arc */}
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={arcStrokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center Thermometer Icon and Glow */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-inner">
            <Thermometer className={`w-5 h-5 sm:w-7 sm:h-7 ${
              statusText === 'Critical' ? 'text-rose-500 animate-bounce' :
              statusText === 'Warning' ? 'text-amber-500' :
              statusText === 'Sensor Error' ? 'text-slate-400' :
              'text-blue-500'
            }`} />
          </div>
        </div>
      </div>

      {/* Temperature Readings & Status Details */}
      <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
        <div className="flex items-baseline gap-1">
          <span className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-800 dark:text-white tracking-tight font-mono">
            {sensorStatus !== 'OK' || status === 'SENSOR_ERROR' ? 'ERR' : validTemp.toFixed(1)}
          </span>
          <span className="text-lg sm:text-xl md:text-2xl font-bold text-slate-400 dark:text-slate-500">
            °C
          </span>
        </div>

        {/* Status Pill Badge */}
        <div className="mt-1 flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold border shadow-xs ${statusBadgeColor}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
            {statusText}
          </span>
        </div>

        {/* Configured Thresholds Text */}
        <p className="mt-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
          Normal: &lt; {warningLimit}°C | Kritis: &ge; {criticalLimit}°C
        </p>
      </div>
    </div>
  );
};

export default GaugeMeter;
