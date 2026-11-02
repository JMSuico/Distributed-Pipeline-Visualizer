import React from 'react';

export interface PercentagePillProps {
  progress: number; // 0 to 100
  label?: string;
  isFault?: boolean;
  isActive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Centered Percentage Pill HUD for Pipeline Connector Channels.
 * Displays live, algorithmically accurate percentage indication,
 * micro radial completion gauge, and glassmorphic telemetry status styling.
 */
export const PercentagePill: React.FC<PercentagePillProps> = ({
  progress,
  label,
  isFault = false,
  isActive = false,
  className = '',
  style,
}) => {
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const isComplete = clampedProgress === 100 && !isFault;

  // SVG mini circular progress bar constants
  const size = 18;
  const strokeWidth = 2.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedProgress / 100);

  // Dynamic theme colors
  let ringStroke = '#6366F1'; // Indigo active
  let textClass = 'text-indigo-300';
  let borderClass = 'border-indigo-500/40 shadow-[0_0_15px_rgba(99,102,241,0.25)]';
  let badgeText = label || (isActive ? 'PASSING' : 'IDLE');

  if (isFault) {
    ringStroke = '#EF4444';
    textClass = 'text-rose-400';
    borderClass = 'border-rose-500/60 shadow-[0_0_15px_rgba(239,68,68,0.35)]';
    badgeText = label || 'FAULT';
  } else if (isComplete) {
    ringStroke = '#10B981';
    textClass = 'text-emerald-400';
    borderClass = 'border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.3)]';
    badgeText = label || 'COMPLETED';
  } else if (!isActive && clampedProgress === 0) {
    ringStroke = '#475569';
    textClass = 'text-slate-400';
    borderClass = 'border-slate-700/60';
    badgeText = label || 'IDLE';
  }

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#090D16]/95 backdrop-blur-md border ${borderClass} select-none transition-all duration-300 pointer-events-auto ${className}`}
      style={style}
    >
      {/* Micro Circular Progress Ring */}
      <div className="relative flex items-center justify-center w-[18px] h-[18px]">
        <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
          {/* Background circle track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1E293B"
            strokeWidth={strokeWidth}
          />
          {/* Animated active fill */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-200 ease-out"
          />
        </svg>
        {isComplete && (
          <span className="absolute w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping opacity-75" />
        )}
      </div>

      {/* Percentage Readout (Tabular Figures) */}
      <span className={`font-mono font-bold text-[11px] tracking-tight tabular-nums ${textClass}`}>
        {clampedProgress}%
      </span>

      {/* Optional Channel State Badge */}
      <span className="text-[9px] font-mono tracking-wider uppercase text-slate-400 border-l border-slate-700/80 pl-1.5 hidden xs:inline-block">
        {badgeText}
      </span>
    </div>
  );
};
