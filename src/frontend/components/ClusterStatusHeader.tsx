import React from 'react';
import { WorkerHeartbeat } from '../../shared/types.js';
import { Network, Activity } from 'lucide-react';

interface ClusterStatusHeaderProps {
  workers: WorkerHeartbeat[];
  isConnectedWs: boolean;
}

export const ClusterStatusHeader: React.FC<ClusterStatusHeaderProps> = ({ workers, isConnectedWs }) => {
  const allWorkersOnline = workers.length > 0 && workers.every((w) => w.status !== 'offline');

  return (
    <header className="w-full bg-[#0b101d] border-b border-slate-800/80 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
          <Network className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-sm font-extrabold tracking-wider text-slate-100 flex items-center gap-2 uppercase">
            Distributed Pipeline Visualizer
            <span className="text-[10px] font-mono normal-case px-2 py-0.5 rounded bg-blue-950 text-blue-400 border border-blue-800/60 font-semibold">
              PD-101 Midterms to Finals
            </span>
          </h1>
          <p className="text-[11px] text-slate-400">
            2-Layer System Architecture • Isolated Microservices & Real-time Flow Telemetry
          </p>
        </div>
      </div>

      {/* Cluster Nodes Heartbeat Status Pills */}
      <div className="flex items-center gap-2">
        {/* Hub / WS Status */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono">
          <span className={`w-2 h-2 rounded-full ${isConnectedWs ? 'bg-emerald-400 animate-pulse' : 'bg-alertred'}`}></span>
          <span className="text-slate-300">Hub :5000</span>
        </div>

        {/* Worker 1 */}
        {workers.map((w) => (
          <div
            key={w.nodeId}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-mono transition-all ${
              w.status === 'offline'
                ? 'bg-red-950/40 text-red-400 border-red-900'
                : w.status === 'processing'
                ? 'bg-emerald-950 text-lightgreen border-lightgreen animate-pulse'
                : 'bg-slate-900 text-slate-300 border-slate-800'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                w.status === 'offline'
                  ? 'bg-alertred'
                  : w.status === 'processing'
                  ? 'bg-lightgreen shadow-[0_0_6px_#4ade80]'
                  : 'bg-emerald-400'
              }`}
            ></span>
            <span>{w.name.split(':')[0] || `Node :${w.port}`}</span>
            <span className="text-slate-500">:{w.port}</span>
          </div>
        ))}

        <div className="ml-2 pl-3 border-l border-slate-800 flex items-center gap-1.5 text-xs font-mono">
          <Activity className={`w-3.5 h-3.5 ${allWorkersOnline ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className={allWorkersOnline ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
            {allWorkersOnline ? 'Cluster Healthy (3/3 Nodes)' : 'Checking Nodes...'}
          </span>
        </div>
      </div>
    </header>
  );
};
