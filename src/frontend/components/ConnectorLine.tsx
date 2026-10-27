import React from 'react';
import { ConnectorState } from '../../shared/types.js';

interface ConnectorLineProps {
  id: string;
  state: ConnectorState;
  label?: string;
  isVertical?: boolean;
}

export const ConnectorLine: React.FC<ConnectorLineProps> = ({ state, label, isVertical = false }) => {
  let strokeColor = '#64748B'; // Grey (idle)
  let lineClass = '';
  let badgeColor = 'bg-slate-800 text-slate-400 border-slate-700';
  let badgeText = 'IDLE';

  if (state === 'active') {
    strokeColor = '#3B82F6'; // Blue (active transit)
    lineClass = 'anim-flow-blue';
    badgeColor = 'bg-blue-950/80 text-blue-400 border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]';
    badgeText = 'PASSING THROUGH';
  } else if (state === 'error') {
    strokeColor = '#EF4444'; // Red (error/stalled)
    lineClass = 'anim-flow-red';
    badgeColor = 'bg-red-950/80 text-red-400 border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]';
    badgeText = 'INTERRUPTED';
  }

  if (isVertical) {
    return (
      <div className="flex flex-col items-center justify-center my-1 relative h-16 w-full">
        <svg className="w-8 h-16 overflow-visible">
          <line
            x1="16"
            y1="0"
            x2="16"
            y2="64"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            className={lineClass}
          />
          {state === 'active' && (
            <circle cx="16" cy="32" r="4" fill="#60A5FA" className="animate-ping" />
          )}
        </svg>
        {label && (
          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${badgeColor} tracking-wider mt-1`}>
            {badgeText}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center relative min-w-[70px] max-w-[130px] px-1">
      <div className="w-full relative flex items-center justify-center">
        <svg className="w-full h-8 overflow-visible">
          <line
            x1="0"
            y1="16"
            x2="100%"
            y2="16"
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinecap="round"
            className={lineClass}
          />
          {state === 'active' && (
            <>
              {/* Animated packet traveling through line */}
              <circle cx="50%" cy="16" r="5" fill="#93C5FD" className="animate-pulse" />
              <circle cx="50%" cy="16" r="3" fill="#3B82F6" />
            </>
          )}
        </svg>
      </div>
      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${badgeColor} font-semibold tracking-wide uppercase transition-all duration-300 mt-1 shadow-sm`}>
        {state === 'active' ? 'Passing' : state === 'error' ? 'Failed' : 'Idle'}
      </span>
    </div>
  );
};
