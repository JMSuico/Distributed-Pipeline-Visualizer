import React from 'react';
import { NodeStatus } from '../../shared/types.js';
import { CheckCircle2, AlertTriangle, Loader2, Server, HardDrive, Cpu, Archive } from 'lucide-react';

interface NodeBoxProps {
  id: string;
  stageNumber?: number;
  title: string;
  subtitle: string;
  port?: number;
  status: NodeStatus;
  iconType: 'upload' | 'extract' | 'transform' | 'package' | 'output';
  details?: string;
  className?: string;
  metrics?: {
    memoryMb?: number;
    filesCount?: number;
  };
}

export const NodeBox: React.FC<NodeBoxProps> = ({
  stageNumber,
  title,
  subtitle,
  port,
  status,
  iconType,
  details,
  className = 'w-60 min-h-[155px]',
  metrics,
}) => {
  const getIcon = () => {
    switch (iconType) {
      case 'upload':
        return <HardDrive className="w-4 h-4" />;
      case 'extract':
        return <Server className="w-4 h-4" />;
      case 'transform':
        return <Cpu className="w-4 h-4" />;
      case 'package':
        return <Archive className="w-4 h-4" />;
      case 'output':
        return <CheckCircle2 className="w-4 h-4" />;
    }
  };

  // Determine styling based on NodeStatus
  let containerBorder = 'border-slate-800 bg-cardbg';
  let badgeStyle = 'bg-slate-800/80 text-slate-400 border-slate-700';
  let statusText = 'STANDBY';
  let statusIcon = null;
  let customClass = '';

  if (status === 'processing') {
    containerBorder = 'border-lightgreen bg-[#132822]';
    badgeStyle = 'bg-emerald-950 text-lightgreen border-lightgreen font-bold animate-pulse';
    statusText = 'PROCESSING';
    statusIcon = <Loader2 className="w-3 h-3 animate-spin text-lightgreen" />;
    customClass = 'node-processing';
  } else if (status === 'completed') {
    containerBorder = 'border-emerald-500 bg-cardbg';
    badgeStyle = 'bg-emerald-950/80 text-emerald-400 border-emerald-600';
    statusText = 'COMPLETED';
    statusIcon = <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
  } else if (status === 'error') {
    containerBorder = 'border-alertred bg-[#2a1318]';
    badgeStyle = 'bg-red-950 text-alertred border-alertred font-bold';
    statusText = 'FAILED';
    statusIcon = <AlertTriangle className="w-3 h-3 text-alertred" />;
    customClass = 'node-error';
  } else if (status === 'offline') {
    containerBorder = 'border-dashed border-slate-700 bg-slate-900/60 opacity-60';
    badgeStyle = 'bg-slate-900 text-slate-500 border-slate-800';
    statusText = 'OFFLINE';
  }

  return (
    <div
      className={`relative flex flex-col justify-between p-3.5 rounded-xl border-2 transition-all duration-300 shadow-lg ${containerBorder} ${customClass} ${className}`}
    >
      {/* Header with Stage Number & Status Badge */}
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-1.5">
          {stageNumber !== undefined && (
            <span className="w-5 h-5 rounded bg-slate-800/90 text-blue-400 border border-slate-700 font-mono text-[11px] font-bold flex items-center justify-center">
              L{stageNumber}
            </span>
          )}
          <span className="text-slate-400">{getIcon()}</span>
        </div>

        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-mono tracking-wider ${badgeStyle}`}>
          {statusIcon}
          <span>{statusText}</span>
        </div>
      </div>

      {/* Title & Subtitle */}
      <div className="my-1">
        <h4 className="font-bold text-slate-100 text-xs tracking-tight leading-snug">{title}</h4>
        <p className="text-[11px] text-slate-400 font-mono mt-0.5">{subtitle}</p>
        {port && (
          <span className="inline-block mt-1 text-[10px] font-mono text-blue-400 bg-blue-950/40 border border-blue-900/60 px-1.5 py-0.2 rounded">
            Port :{port}
          </span>
        )}
      </div>

      {/* Details / Metrics */}
      <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between font-mono">
        <span className="truncate max-w-[130px]">{details || (status === 'processing' ? 'Working...' : 'Ready for job')}</span>
        {metrics?.memoryMb !== undefined && (
          <span className="text-slate-500">{metrics.memoryMb} MB</span>
        )}
      </div>
    </div>
  );
};
