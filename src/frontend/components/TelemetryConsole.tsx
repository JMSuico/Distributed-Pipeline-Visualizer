import React, { useState, useEffect, useRef } from 'react';

export interface TelemetryLog {
  id: string;
  timestamp: string;
  origin: string; // 'SYSTEM' | 'ORCH' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3'
  severity: string; // 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR'
  message: string;
}

export interface TelemetryConsoleProps {
  logs: TelemetryLog[];
  onClear: () => void;
}

export const TelemetryConsole: React.FC<TelemetryConsoleProps> = ({ logs, onClear }) => {
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [logs]);

  const filteredLogs = logs.filter((log) => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'ORCH') return log.origin === 'ORCH';
    if (activeFilter === 'WORKER_1') return log.origin === 'WORKER_1';
    if (activeFilter === 'WORKER_2') return log.origin === 'WORKER_2';
    if (activeFilter === 'WORKER_3') return log.origin === 'WORKER_3';
    return true;
  });

  return (
    <div className="lg:col-span-2 bg-[#090D16] rounded-xl border border-slate-800 p-4 shadow-xl flex flex-col justify-between h-[380px] ring-1 ring-slate-900/40">
      {/* Terminal Top Bar */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[18px] text-indigo-400">terminal</span>
          <h3 className="font-display font-bold text-xs uppercase tracking-wider text-white">TELEMETRY CONSOLE</h3>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 status-pulse" />
            STREAM ACTIVE
          </div>
          <span className="text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700" id="telemetry-count">
            {logs.length} EVENTS
          </span>
        </div>

        {/* Filter Pills & Clear Action */}
        <div className="flex items-center gap-1 font-mono text-[10px]">
          {(['ALL', 'ORCH', 'WORKER_1', 'WORKER_2', 'WORKER_3'] as const).map((f) => {
            const label = f === 'ALL' ? 'ALL' : f === 'ORCH' ? 'ORCH' : f === 'WORKER_1' ? 'W1' : f === 'WORKER_2' ? 'W2' : 'W3';
            const isActive = activeFilter === f;
            return (
              <button
                key={f}
                className={`filter-btn px-2 py-0.5 rounded transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-500/25 to-purple-500/25 text-indigo-200 font-semibold border border-indigo-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                type="button"
                onClick={() => setActiveFilter(f)}
              >
                {label}
              </button>
            );
          })}

          <button
            className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
            id="btn-clear-terminal"
            type="button"
            onClick={onClear}
          >
            <span className="material-symbols-outlined text-[12px]">delete_sweep</span>
            CLEAR
          </button>
        </div>
      </div>

      {/* Terminal Stream Feed */}
      <div ref={feedRef} className="flex-1 overflow-y-auto font-mono text-xs flex flex-col gap-1.5 py-2.5 pr-2 dark-scroll" id="terminal-feed">
        {filteredLogs.map((entry) => {
          let badgeBg = 'bg-slate-800 text-slate-300';
          if (entry.origin === 'ORCH') badgeBg = 'bg-gradient-to-r from-blue-950/70 to-indigo-950/70 text-indigo-300 border border-indigo-500/30';
          else if (entry.origin === 'WORKER_1') badgeBg = 'bg-indigo-900/40 text-indigo-300 border border-indigo-500/30';
          else if (entry.origin === 'WORKER_2') {
            badgeBg = entry.severity === 'ERROR'
              ? 'bg-rose-950 text-rose-300 border border-rose-500/50'
              : 'bg-purple-900/40 text-purple-300 border border-purple-500/30';
          } else if (entry.origin === 'WORKER_3') {
            badgeBg = 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/30';
          }

          let sevBg = 'bg-slate-800 text-slate-400';
          if (entry.severity === 'INFO') sevBg = 'bg-gradient-to-r from-blue-950/80 to-purple-950/80 text-indigo-300 border border-indigo-500/20';
          if (entry.severity === 'SUCCESS') sevBg = 'bg-emerald-950/60 text-emerald-400';
          if (entry.severity === 'WARN') sevBg = 'bg-amber-950/60 text-amber-400';
          if (entry.severity === 'ERROR') sevBg = 'bg-rose-950 text-rose-400 font-bold';

          return (
            <div key={entry.id} className="flex items-start gap-2 leading-relaxed text-slate-400 transition-opacity">
              <span className="text-slate-600 select-none">{entry.timestamp}</span>
              <span className={`px-1.5 py-0.2 rounded font-semibold text-[10px] ${badgeBg}`}>{entry.origin}</span>
              <span className={`text-[10px] px-1 rounded font-semibold ${sevBg}`}>{entry.severity}</span>
              <span className={entry.severity === 'ERROR' ? 'text-rose-300 font-medium' : 'text-slate-300'}>{entry.message}</span>
            </div>
          );
        })}
      </div>

      {/* Terminal Autoscroll Footer */}
      <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>WS TELEMETRY SOCKET: 127.0.0.1:5050/stream</span>
        </div>
        <span className="text-slate-500">AUTOSCROLL: ACTIVE</span>
      </div>
    </div>
  );
};
