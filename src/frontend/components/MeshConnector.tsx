import React from 'react';
import { ConnectorState } from '../../shared/types.js';

interface BranchLine {
  id: string;
  sourceY: number; // percentage 0-100
  targetY: number; // percentage 0-100
  state: ConnectorState;
  label?: string;
}

interface MeshConnectorProps {
  type: 'one-to-two' | 'two-to-three' | 'three-to-one';
  lines: BranchLine[];
  widthClass?: string;
  badgeLabel?: string;
}

export const MeshConnector: React.FC<MeshConnectorProps> = ({
  type,
  lines,
  widthClass = 'w-24 sm:w-28 md:w-32',
  badgeLabel,
}) => {
  // Height scale in viewBox units
  const H = 400;
  const W = 100;

  const anyActive = lines.some((l) => l.state === 'active');
  const anyError = lines.some((l) => l.state === 'error');

  let overallBadge = 'IDLE';
  let badgeColor = 'bg-slate-900/80 text-slate-400 border-slate-700';

  if (anyError) {
    overallBadge = 'INTERRUPTED';
    badgeColor = 'bg-red-950/90 text-red-400 border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.5)]';
  } else if (anyActive) {
    overallBadge = 'PASSING';
    badgeColor = 'bg-blue-950/90 text-blue-400 border-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]';
  }

  return (
    <div className={`relative flex flex-col items-center justify-center h-full min-h-[440px] px-1 ${widthClass} select-none`}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-full overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <filter id="glow-blue" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-red" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {lines.map((line) => {
          const y1 = (line.sourceY / 100) * H;
          const y2 = (line.targetY / 100) * H;
          const cp1x = W * 0.45;
          const cp2x = W * 0.55;
          const pathD = `M 0 ${y1} C ${cp1x} ${y1}, ${cp2x} ${y2}, ${W} ${y2}`;

          let strokeColor = '#475569'; // Grey idle
          let strokeWidth = 2;
          let lineClass = '';
          let filter = '';

          if (line.state === 'active') {
            strokeColor = '#3B82F6'; // Electric Blue
            strokeWidth = 3;
            lineClass = 'anim-flow-blue';
            filter = 'url(#glow-blue)';
          } else if (line.state === 'error') {
            strokeColor = '#EF4444'; // Red
            strokeWidth = 3.5;
            lineClass = 'anim-flow-red';
            filter = 'url(#glow-red)';
          }

          return (
            <g key={line.id}>
              {/* Background trace line for idle depth */}
              <path
                d={pathD}
                fill="none"
                stroke="#1E293B"
                strokeWidth={strokeWidth + 2}
                strokeLinecap="round"
              />
              {/* Active data line */}
              <path
                d={pathD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className={lineClass}
                filter={filter}
                strokeDasharray={line.state === 'idle' ? '4 4' : undefined}
              />
              {/* Flow packet when active */}
              {line.state === 'active' && (
                <>
                  <circle
                    cx={W * 0.5}
                    cy={(y1 + y2) / 2}
                    r={3.5}
                    fill="#93C5FD"
                    className="animate-pulse"
                  />
                  <circle
                    cx={W * 0.5}
                    cy={(y1 + y2) / 2}
                    r={2}
                    fill="#3B82F6"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Status Badge */}
      <div className="absolute bottom-2 flex flex-col items-center pointer-events-none">
        <span
          className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${badgeColor} font-bold tracking-wider uppercase transition-all duration-300 shadow-md`}
        >
          {badgeLabel || overallBadge}
        </span>
      </div>
    </div>
  );
};
