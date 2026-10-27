import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../../shared/types.js';
import { Terminal, Trash2 } from 'lucide-react';

interface TelemetryConsoleProps {
  logs: LogEntry[];
  onClear: () => void;
}

export const TelemetryConsole: React.FC<TelemetryConsoleProps> = ({ logs, onClear }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const getSourceBadge = (source: LogEntry['source']) => {
    switch (source) {
      case 'ORCHESTRATOR':
        return 'text-cyan-400 bg-cyan-950/60 border-cyan-800';
      case 'WORKER_1':
        return 'text-blue-400 bg-blue-950/60 border-blue-800';
      case 'WORKER_2':
        return 'text-purple-400 bg-purple-950/60 border-purple-800';
      case 'WORKER_3':
        return 'text-amber-400 bg-amber-950/60 border-amber-800';
      case 'SYSTEM':
        return 'text-emerald-400 bg-emerald-950/60 border-emerald-800';
      default:
        return 'text-slate-400 bg-slate-900 border-slate-700';
    }
  };

  const getLevelColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'error':
        return 'text-alertred font-semibold';
      case 'warn':
        return 'text-amber-400';
      case 'success':
        return 'text-emerald-400 font-semibold';
      default:
        return 'text-slate-300';
    }
  };

  return (
    <div className="w-full bg-[#090d16] border border-slate-800/80 rounded-xl p-4 shadow-lg flex flex-col h-[280px]">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold font-mono tracking-wider text-slate-200">
            DISTRIBUTED TELEMETRY & EVENT STREAM
          </span>
          <span className="text-[10px] font-mono text-slate-500">({logs.length} events)</span>
        </div>
        <button
          onClick={onClear}
          className="text-slate-500 hover:text-slate-300 text-xs flex items-center gap-1 transition"
          title="Clear Logs"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[11px] pr-2">
        {logs.length === 0 ? (
          <div className="text-slate-600 italic py-8 text-center">
            Waiting for pipeline activity. Click "Start Pipeline" to observe distributed events.
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="flex items-start gap-2.5 py-0.5 leading-relaxed">
              <span className="text-slate-500 text-[10px] whitespace-nowrap">{log.timestamp}</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded border font-semibold tracking-wider whitespace-nowrap ${getSourceBadge(log.source)}`}>
                {log.source}
              </span>
              <span className={`flex-1 break-words ${getLevelColor(log.level)}`}>{log.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
