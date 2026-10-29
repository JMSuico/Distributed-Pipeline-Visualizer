import React from 'react';

export const DefenseCheatsheet: React.FC = () => {
  return (
    <div className="bg-[#F5F8FC] rounded-xl border border-[#CBD5E1] p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)] flex flex-col justify-between h-[380px]">
      {/* Header */}
      <div className="pb-2.5 border-b border-[#CBD5E1] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-indigo-600 text-[18px]">verified_user</span>
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">TECHNICAL DEFENSE</h3>
          </div>
          <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mt-0.5">PD-101 · KEY CONCEPTS</p>
        </div>
        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold">
          DEFENSE READY
        </span>
      </div>

      {/* 3 Interactive Defense Cards */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 py-2 pr-1">
        {/* Card 1 */}
        <div className="bg-[#EBF0F7] rounded-lg border border-[#CBD5E1] p-3 hover:border-indigo-400 transition-colors shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-4 h-4 rounded bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-mono text-[10px] font-bold flex items-center justify-center shadow-xs">
              1
            </span>
            <h4 className="font-display font-bold text-xs text-indigo-950">Why is it distributed?</h4>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Task distribution across 4 decoupled microservices executing on loopback ports <span className="font-mono text-slate-900 font-semibold">:5050-:5053</span>. Each service maintains an isolated memory heap space, ensuring parallel chunk execution without lock contention or thread degradation.
          </p>
        </div>

        {/* Card 2 */}
        <div className="bg-[#EBF0F7] rounded-lg border border-[#CBD5E1] p-3 hover:border-emerald-400 transition-colors shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-4 h-4 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold flex items-center justify-center">
              2
            </span>
            <h4 className="font-display font-bold text-xs text-emerald-950">How do services communicate?</h4>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            HTTP/REST chunked binary streams transport zip entity payloads across pipeline stages, while high-frequency WebSocket duplex event sockets deliver sub-millisecond execution metrics back to the Electron HUD.
          </p>
        </div>

        {/* Card 3 */}
        <div className="bg-[#EBF0F7] rounded-lg border border-[#CBD5E1] p-3 hover:border-rose-400 transition-colors shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-4 h-4 rounded bg-rose-100 text-rose-800 font-mono text-[10px] font-bold flex items-center justify-center">
              3
            </span>
            <h4 className="font-display font-bold text-xs text-rose-950">Fault tolerance demonstration?</h4>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Injecting failure programmatically targets Worker 2B in Layer 2. The DAG visualizer traps connection loss, updates health to DEGRADED, marks connectors RED INTERRUPTED, and sheds cryptographic verification load onto surviving Clones 2A and 2C.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-[#CBD5E1] flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span className="flex items-center gap-1 font-semibold text-slate-700">
          <span className="material-symbols-outlined text-[13px] text-indigo-600">terminal</span>
          ELECTRON RUNTIME
        </span>
        <span className="text-slate-600 font-medium">NODE v20.10 / CHROMIUM 120</span>
      </div>
    </div>
  );
};
