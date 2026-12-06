import React from 'react';

export interface TopHeaderProps {
  hubOnline?: boolean;
  w1Online?: boolean;
  w2Online?: boolean;
  w2Status?: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  w3Online?: boolean;
  clusterHealth?: 'HEALTHY' | 'DEGRADED' | 'ERROR';
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  hubOnline = true,
  w1Online = true,
  w2Online = true,
  w2Status = 'ONLINE',
  w3Online = true,
  clusterHealth = 'HEALTHY',
}) => {
  const isHealthy = clusterHealth === 'HEALTHY';

  return (
    <header className="w-full bg-[#F4F7FB] border-b border-[#CBD5E1] sticky top-0 z-40 px-4 lg:px-8 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors">
      <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Identity */}
        <div className="flex items-center gap-3.5">
          <div
            className="header-logo-emblem group relative overflow-hidden w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500/15 via-indigo-500/20 to-purple-500/20 border border-indigo-300/90 flex items-center justify-center text-indigo-600 shadow-sm shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:shadow-md hover:border-indigo-400"
            title="DISTRIBUTED by JM Suico"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/50 to-transparent skew-x-[-20deg]"
            />
            <svg className="relative w-5 h-5 text-indigo-600 transition-transform duration-300 group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-bold text-base text-slate-900 tracking-tight">
                Distributed Pipeline Visualizer
              </h1>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-gradient-to-r from-blue-50 to-purple-50 text-indigo-700 border border-indigo-200/80 uppercase tracking-wide">
                PD-101 Midterms to Finals
              </span>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-900 text-cyan-200 border border-slate-700 tracking-wide">
                DISTRIBUTED by JM Suico
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 tracking-wider uppercase mt-0.5">
              Parallel &amp; Distributed Computing Architecture
            </p>
          </div>
        </div>

        {/* Right: 5 Health Indicators in clean pills */}
        <div className="flex items-center flex-wrap gap-2 text-xs font-mono">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E8EEF5] border border-[#CBD5E1] shadow-sm" id="pill-hub">
            <span className={`w-2 h-2 rounded-full ${hubOnline ? 'bg-emerald-500 status-pulse' : 'bg-rose-500'}`} id="dot-hub" />
            <span className="text-slate-500">HUB:</span>
            <span className="text-slate-800 font-semibold">:5050</span>
            <span className={`text-[10px] font-bold ml-0.5 ${hubOnline ? 'text-emerald-600' : 'text-rose-600'}`} id="label-hub">
              {hubOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E8EEF5] border border-[#CBD5E1] shadow-sm" id="pill-w1">
            <span className={`w-2 h-2 rounded-full ${w1Online ? 'bg-emerald-500' : 'bg-rose-500'}`} id="dot-w1" />
            <span className="text-slate-500">W1:</span>
            <span className="text-slate-800 font-semibold">:5051</span>
            <span className={`text-[10px] font-bold ml-0.5 ${w1Online ? 'text-emerald-600' : 'text-rose-600'}`} id="label-w1">
              {w1Online ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E8EEF5] border border-[#CBD5E1] shadow-sm" id="pill-w2">
            <span
              className={`w-2 h-2 rounded-full ${
                w2Status === 'ONLINE'
                  ? 'bg-emerald-500'
                  : w2Status === 'DEGRADED'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              id="dot-w2"
            />
            <span className="text-slate-500">W2:</span>
            <span className="text-slate-800 font-semibold">:5052</span>
            <span
              className={`text-[10px] font-bold ml-0.5 ${
                w2Status === 'ONLINE'
                  ? 'text-emerald-600'
                  : w2Status === 'DEGRADED'
                  ? 'text-amber-700'
                  : 'text-rose-600'
              }`}
              id="label-w2"
            >
              {w2Status}
            </span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E8EEF5] border border-[#CBD5E1] shadow-sm" id="pill-w3">
            <span className={`w-2 h-2 rounded-full ${w3Online ? 'bg-emerald-500' : 'bg-rose-500'}`} id="dot-w3" />
            <span className="text-slate-500">W3:</span>
            <span className="text-slate-800 font-semibold">:5053</span>
            <span className={`text-[10px] font-bold ml-0.5 ${w3Online ? 'text-emerald-600' : 'text-rose-600'}`} id="label-w3">
              {w3Online ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border shadow-sm transition-colors ${
              isHealthy
                ? 'bg-[#E2F5EA] border-emerald-300'
                : 'bg-rose-50 border-rose-300'
            }`}
            id="pill-cluster"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isHealthy ? 'bg-emerald-500 status-pulse' : 'bg-rose-500'
              }`}
              id="dot-cluster"
            />
            <span
              className={`text-[10px] font-bold tracking-wide ${
                isHealthy ? 'text-emerald-700' : 'text-rose-700'
              }`}
              id="label-cluster"
            >
              CLUSTER HEALTH: {clusterHealth}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
