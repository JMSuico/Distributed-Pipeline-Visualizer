import React from 'react';

export interface PipelineCanvasProps {
  layer0State: {
    statusText: string;
    metricText: string;
    isProcessing: boolean;
    isBuffered: boolean;
  };
  layer1aState: {
    statusText: string;
    metricText: string;
    isProcessing: boolean;
  };
  layer1bState: {
    statusText: string;
    metricText: string;
    isProcessing: boolean;
  };
  layer2aState: {
    statusText: string;
    metricText: string;
    isActive: boolean;
  };
  layer2bState: {
    statusText: string;
    metricText: string;
    isActive: boolean;
    isFault: boolean;
  };
  layer2cState: {
    statusText: string;
    metricText: string;
    isActive: boolean;
  };
  layer3State: {
    statusText: string;
    metricText: string;
    isSealed: boolean;
  };
  channel01Active: boolean;
  channel12Active: boolean;
  channel12Fault: boolean;
  channel23Active: boolean;
  channel23Fault: boolean;
}

export const PipelineCanvas: React.FC<PipelineCanvasProps> = ({
  layer0State,
  layer1aState,
  layer1bState,
  layer2aState,
  layer2bState,
  layer2cState,
  layer3State,
  channel01Active,
  channel12Active,
  channel12Fault,
  channel23Active,
  channel23Fault,
}) => {
  return (
    <section className="rounded-xl border border-slate-800 infinite-canvas-grid p-5 shadow-2xl relative overflow-hidden ring-1 ring-slate-900/50">
      {/* Global SVG Defs for Blue-to-Purple Gradient Active Flow Lines */}
      <svg className="absolute w-0 h-0 pointer-events-none" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
        <defs>
          <linearGradient id="gradient-flow-01" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="50%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="gradient-mesh-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="45%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>
          <linearGradient id="gradient-converge-flow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="60%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <radialGradient id="particle-radial-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0E7FF" />
            <stop offset="35%" stopColor="#818CF8" />
            <stop offset="85%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#9333EA" />
          </radialGradient>
        </defs>
      </svg>

      {/* Infinite Canvas Header Chrome / Workspace Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-700/60 relative z-20">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-indigo-400 text-[20px]">account_tree</span>
            <h2 className="font-display font-bold text-sm tracking-wide text-white uppercase">PIPELINE TOPOLOGY</h2>
            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-indigo-300 text-[10px] font-mono font-semibold border border-indigo-500/30">
              CANVAS WORKSPACE · INFINITE DAG
            </span>
          </div>
          <span className="hidden md:inline-block w-px h-4 bg-slate-700" />
          <p className="text-[11px] font-mono text-slate-400 tracking-wider uppercase">
            4 LAYERS · 6 WORKER INSTANCES · DISTRIBUTED EXECUTION
          </p>
        </div>

        {/* Canvas Workspace Controls & 4-state legend */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Native Canvas HUD Tools (Zoom / Pan Indicators) */}
          <div className="hidden lg:flex items-center gap-2 bg-[#090D16]/90 px-2.5 py-1 rounded-md border border-slate-700 text-[11px] font-mono text-slate-300 shadow">
            <span className="flex items-center gap-1 text-slate-400">
              <span className="material-symbols-outlined text-[14px]">grid_4x4</span> GRID
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-emerald-400 font-semibold">100%</span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" /> 2D DAG
            </span>
          </div>

          {/* Compact 4-state legend */}
          <div className="flex flex-wrap items-center gap-3 bg-[#090D16]/95 px-3 py-1.5 rounded-lg border border-slate-700 text-[11px] font-mono shadow-inner">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-gradient-to-r from-blue-400 to-purple-500 rounded-full shadow-[0_0_8px_#818CF8]" />
              <span className="text-slate-200">Data Passing</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-idle rounded-full" />
              <span className="text-slate-400">Idle Connection</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-processing shadow-[0_0_6px_#22C55E]" />
              <span className="text-slate-200">Layer Processing</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-fault shadow-[0_0_6px_#EF4444]" />
              <span className="text-rose-400">Fault / Interrupted</span>
            </div>
          </div>
        </div>
      </div>

      {/* Flow Container Horizontal 4-Column Canvas with Exact Bézier Connections */}
      <div className="w-full overflow-x-auto pb-4 dark-scroll relative z-10">
        <div className="min-w-[1180px] grid grid-cols-[200px_100px_210px_130px_210px_100px_200px] items-center relative py-2">
          {/* LAYER 0 (Source Ingestion) */}
          <div className="flex flex-col items-center">
            <div className="mb-2 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" /> LAYER 0 · SOURCE
            </div>
            <div
              className={`w-full bg-[#111827] rounded-xl border p-3.5 flex flex-col justify-between transition-all duration-300 shadow-xl min-h-[170px] ${
                layer0State.isProcessing || layer0State.isBuffered
                  ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                  : 'border-slate-700/80'
              }`}
              id="node-l0"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">SOURCE</span>
                  <h3 className="font-display font-bold text-xs text-white">Client Upload Ingestion</h3>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-slate-700 text-indigo-300 font-semibold shadow-inner">
                  PORT 5050
                </span>
              </div>
              <div className="my-2.5">
                <span
                  className={
                    layer0State.isProcessing
                      ? 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-400'
                      : layer0State.isBuffered
                      ? 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-gradient-to-r from-blue-950/60 to-purple-950/60 border border-indigo-500/30 text-indigo-300'
                      : 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300'
                  }
                  id="l0-status"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      layer0State.isProcessing
                        ? 'bg-emerald-400 status-pulse'
                        : layer0State.isBuffered
                        ? 'bg-indigo-400'
                        : 'bg-slate-500'
                    }`}
                  />
                  {' '}{layer0State.statusText}
                </span>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-tight">Hub multipart buffer with SHA streaming validation</p>
              </div>
              <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between font-mono text-[11px]">
                <span className="text-slate-400">CHUNKS</span>
                <span className="text-slate-200 font-medium" id="l0-metric">{layer0State.metricText}</span>
              </div>
            </div>
          </div>

          {/* CHANNEL 0 -> 1: SVG Container (2 Béziers from Source to Clones 1A & 1B) */}
          <div className="h-[340px] relative flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full pointer-events-none" fill="none" viewBox="0 0 100 340">
              <path
                className="transition-colors duration-300"
                d="M 0 170 C 50 170, 50 95, 100 95"
                id="path-0-1a"
                stroke={channel01Active ? 'url(#gradient-flow-01)' : '#475569'}
                strokeLinecap="round"
                strokeWidth="2"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 170 C 50 170, 50 245, 100 245"
                id="path-0-1b"
                stroke={channel01Active ? 'url(#gradient-flow-01)' : '#475569'}
                strokeLinecap="round"
                strokeWidth="2"
              />
              <circle
                className={`${channel01Active ? '' : 'hidden'} transit-packet`}
                fill="url(#particle-radial-glow)"
                id="pkt-0-1a"
                r="4"
              >
                <animateMotion dur="0.9s" id="anim-0-1a" path="M 0 170 C 50 170, 50 95, 100 95" repeatCount="indefinite" />
              </circle>
              <circle
                className={`${channel01Active ? '' : 'hidden'} transit-packet`}
                fill="url(#particle-radial-glow)"
                id="pkt-0-1b"
                r="4"
              >
                <animateMotion dur="0.9s" id="anim-0-1b" path="M 0 170 C 50 170, 50 245, 100 245" repeatCount="indefinite" />
              </circle>
            </svg>
            <span className="relative z-10 px-2 py-0.5 rounded-full bg-[#0D1424]/95 border border-slate-700 text-[9px] font-mono text-slate-300 uppercase tracking-wider shadow">
              PASS TO L1
            </span>
          </div>

          {/* LAYER 1 (Extraction Workers: Exactly 2 distinct nodes stacked) */}
          <div className="flex flex-col items-center">
            <div className="mb-2 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" /> LAYER 1 · EXTRACTION
            </div>
            <div className="w-full flex flex-col gap-4">
              {/* Extraction Clone 1A */}
              <div
                className={`w-full bg-[#111827] rounded-xl border p-3 flex flex-col justify-between transition-all duration-300 shadow-xl h-[135px] ${
                  layer1aState.isProcessing ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-700/80'
                }`}
                id="node-l1a"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[9px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">L1 · WORKER 1</span>
                    <h3 className="font-display font-bold text-xs text-white">Extraction Clone 1A</h3>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-black/60 border border-slate-700 text-indigo-300 font-semibold shadow-inner">
                    PORT 5051
                  </span>
                </div>
                <div>
                  <span
                    className={
                      layer1aState.isProcessing
                        ? 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-400'
                        : 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300'
                    }
                    id="l1a-status"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${layer1aState.isProcessing ? 'bg-emerald-400 status-pulse' : 'bg-slate-500'}`} />
                    {' '}{layer1aState.statusText}
                  </span>
                  <p className="text-[10px] text-slate-400 mt-1">Partition A: SHA-256 Audit (00..23)</p>
                </div>
                <div className="pt-1.5 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-400">HASH AUDIT</span>
                  <span className="text-slate-200 font-medium" id="l1a-metric">{layer1aState.metricText}</span>
                </div>
              </div>

              {/* Extraction Clone 1B */}
              <div
                className={`w-full bg-[#111827] rounded-xl border p-3 flex flex-col justify-between transition-all duration-300 shadow-xl h-[135px] ${
                  layer1bState.isProcessing ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-700/80'
                }`}
                id="node-l1b"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[9px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">L1 · WORKER 1</span>
                    <h3 className="font-display font-bold text-xs text-white">Extraction Clone 1B</h3>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-black/60 border border-slate-700 text-indigo-300 font-semibold shadow-inner">
                    PORT 5051
                  </span>
                </div>
                <div>
                  <span
                    className={
                      layer1bState.isProcessing
                        ? 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-400'
                        : 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300'
                    }
                    id="l1b-status"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${layer1bState.isProcessing ? 'bg-emerald-400 status-pulse' : 'bg-slate-500'}`} />
                    {' '}{layer1bState.statusText}
                  </span>
                  <p className="text-[10px] text-slate-400 mt-1">Partition B: SHA-256 Audit (24..47)</p>
                </div>
                <div className="pt-1.5 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-400">HASH AUDIT</span>
                  <span className="text-slate-200 font-medium" id="l1b-metric">{layer1bState.metricText}</span>
                </div>
              </div>
            </div>
          </div>

          {/* CHANNEL 1 -> 2: FULL 2x3 CROSS-MESH (6 Distinct Cubic Bézier Curves) */}
          <div className="h-[340px] relative flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full pointer-events-none" fill="none" viewBox="0 0 130 340">
              <path
                className="transition-colors duration-300"
                d="M 0 95 C 65 95, 65 55, 130 55"
                id="mesh-1a-2a"
                stroke={channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeWidth="1.5"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 95 C 65 95, 65 170, 130 170"
                id="mesh-1a-2b"
                stroke={channel12Fault ? '#EF4444' : channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeDasharray={channel12Fault ? '4 3' : undefined}
                strokeWidth="1.5"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 95 C 65 95, 65 285, 130 285"
                id="mesh-1a-2c"
                stroke={channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeWidth="1.5"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 245 C 65 245, 65 55, 130 55"
                id="mesh-1b-2a"
                stroke={channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeWidth="1.5"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 245 C 65 245, 65 170, 130 170"
                id="mesh-1b-2b"
                stroke={channel12Fault ? '#EF4444' : channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeDasharray={channel12Fault ? '4 3' : undefined}
                strokeWidth="1.5"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 245 C 65 245, 65 285, 130 285"
                id="mesh-1b-2c"
                stroke={channel12Active ? 'url(#gradient-mesh-flow)' : '#475569'}
                strokeWidth="1.5"
              />

              <circle
                className={`${channel12Active ? '' : 'hidden'} transit-packet`}
                fill="url(#particle-radial-glow)"
                id="pkt-mesh-1"
                r="3.5"
              >
                <animateMotion dur="0.9s" id="anim-mesh-1" path="M 0 95 C 65 95, 65 170, 130 170" repeatCount="indefinite" />
              </circle>
              <circle
                className={`${channel12Active ? '' : 'hidden'} transit-packet`}
                fill="url(#particle-radial-glow)"
                id="pkt-mesh-2"
                r="3.5"
              >
                <animateMotion dur="0.9s" id="anim-mesh-2" path="M 0 245 C 65 245, 65 285, 130 285" repeatCount="indefinite" />
              </circle>
            </svg>
            <span className="relative z-10 px-2 py-0.5 rounded-full bg-[#0D1424]/95 border border-slate-700 text-[9px] font-mono text-slate-300 uppercase tracking-wider shadow">
              CROSS-MESH (2×3)
            </span>
          </div>

          {/* LAYER 2 (Analytics Workers: Exactly 3 distinct node cards stacked) */}
          <div className="flex flex-col items-center">
            <div className="mb-2 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" /> LAYER 2 · ANALYTICS
            </div>
            <div className="w-full flex flex-col gap-2.5">
              {/* Analytics Clone 2A */}
              <div
                className={`w-full bg-[#111827] rounded-xl border p-2.5 flex flex-col justify-between transition-all duration-300 shadow-xl h-[95px] ${
                  layer2aState.isActive ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-700/80'
                }`}
                id="node-l2a"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${layer2aState.isActive ? 'bg-emerald-400' : 'bg-slate-500'}`} id="dot-l2a" />
                    <h3 className="font-display font-bold text-xs text-white">Analytics Clone 2A</h3>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400">W2 :5052</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Media &amp; Binary Indexing</span>
                  <span className={`font-mono font-semibold ${layer2aState.isActive ? 'text-emerald-400' : 'text-slate-300'}`} id="l2a-status">
                    {layer2aState.statusText}
                  </span>
                </div>
                <div className="pt-1 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-400">ITEMS</span>
                  <span className="text-slate-200 font-medium" id="l2a-metric">{layer2aState.metricText}</span>
                </div>
              </div>

              {/* Analytics Clone 2B (Merkle Tree Root Engine - Fault Target) */}
              <div
                className={`w-full bg-[#111827] rounded-xl border p-2.5 flex flex-col justify-between transition-all duration-300 shadow-xl h-[95px] ${
                  layer2bState.isFault
                    ? 'border-rose-500 bg-rose-950/30 ring-1 ring-rose-500/50'
                    : layer2bState.isActive
                    ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                    : 'border-slate-700/80'
                }`}
                id="node-l2b"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        layer2bState.isFault ? 'bg-rose-500' : layer2bState.isActive ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                      id="dot-l2b"
                    />
                    <h3 className="font-display font-bold text-xs text-white">Analytics Clone 2B</h3>
                  </div>
                  <span
                    className={`text-[9px] font-mono ${
                      layer2bState.isFault ? 'text-rose-400 font-bold' : 'text-slate-400'
                    }`}
                    id="l2b-port-badge"
                  >
                    {layer2bState.isFault ? 'ERR :5052' : 'W2 :5052'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Merkle Tree Root Engine</span>
                  <span
                    className={`font-mono ${
                      layer2bState.isFault
                        ? 'text-rose-400 font-bold'
                        : layer2bState.isActive
                        ? 'text-emerald-400 font-semibold'
                        : 'text-slate-300 font-semibold'
                    }`}
                    id="l2b-status"
                  >
                    {layer2bState.statusText}
                  </span>
                </div>
                <div className="pt-1 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-400">HASHES</span>
                  <span className="text-slate-200 font-medium" id="l2b-metric">{layer2bState.metricText}</span>
                </div>
              </div>

              {/* Analytics Clone 2C */}
              <div
                className={`w-full bg-[#111827] rounded-xl border p-2.5 flex flex-col justify-between transition-all duration-300 shadow-xl h-[95px] ${
                  layer2cState.isActive ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-700/80'
                }`}
                id="node-l2c"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${layer2cState.isActive ? 'bg-emerald-400' : 'bg-slate-500'}`} id="dot-l2c" />
                    <h3 className="font-display font-bold text-xs text-white">Analytics Clone 2C</h3>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400">W2 :5052</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Data Ledgers &amp; CSV Digest</span>
                  <span className={`font-mono font-semibold ${layer2cState.isActive ? 'text-emerald-400' : 'text-slate-300'}`} id="l2c-status">
                    {layer2cState.statusText}
                  </span>
                </div>
                <div className="pt-1 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-400">BLOCKS</span>
                  <span className="text-slate-200 font-medium" id="l2c-metric">{layer2cState.metricText}</span>
                </div>
              </div>
            </div>
          </div>

          {/* CHANNEL 2 -> 3: 3-to-1 CONVERGENCE (3 Béziers from 2A, 2B, 2C into Layer 3) */}
          <div className="h-[340px] relative flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full pointer-events-none" fill="none" viewBox="0 0 100 340">
              <path
                className="transition-colors duration-300"
                d="M 0 55 C 50 55, 50 170, 100 170"
                id="path-2a-3"
                stroke={channel23Active ? 'url(#gradient-converge-flow)' : '#475569'}
                strokeLinecap="round"
                strokeWidth="2"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 170 C 50 170, 50 170, 100 170"
                id="path-2b-3"
                stroke={
                  channel23Fault
                    ? '#EF4444'
                    : channel23Active
                    ? 'url(#gradient-converge-flow)'
                    : '#475569'
                }
                strokeDasharray={channel23Fault ? '4 3' : undefined}
                strokeLinecap="round"
                strokeWidth="2"
              />
              <path
                className="transition-colors duration-300"
                d="M 0 285 C 50 285, 50 170, 100 170"
                id="path-2c-3"
                stroke={channel23Active ? 'url(#gradient-converge-flow)' : '#475569'}
                strokeLinecap="round"
                strokeWidth="2"
              />
              <circle
                className={`${channel23Active ? '' : 'hidden'} transit-packet`}
                fill="url(#particle-radial-glow)"
                id="pkt-converge"
                r="4"
              >
                <animateMotion dur="0.9s" id="anim-converge" path="M 0 170 C 50 170, 50 170, 100 170" repeatCount="indefinite" />
              </circle>
            </svg>
            <span className="relative z-10 px-2 py-0.5 rounded-full bg-[#0D1424]/95 border border-slate-700 text-[9px] font-mono text-slate-300 uppercase tracking-wider shadow text-center">
              CONVERGE TO L3
            </span>
          </div>

          {/* LAYER 3 (Output Deliverable) */}
          <div className="flex flex-col items-center">
            <div className="mb-2 font-mono text-[10px] text-emerald-400 font-bold tracking-wider uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> LAYER 3 · OUTPUT
            </div>
            <div
              className={`w-full bg-[#111827] rounded-xl border p-3.5 flex flex-col justify-between transition-all duration-300 shadow-xl min-h-[170px] ${
                layer3State.isSealed ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-700/80'
              }`}
              id="node-l3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">DELIVERABLE</span>
                  <h3 className="font-display font-bold text-xs text-white">Verified Distributed Package</h3>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-slate-700 text-emerald-400 font-semibold shadow-inner">
                  PORT 5053
                </span>
              </div>
              <div className="my-2.5">
                <span
                  className={
                    layer3State.isSealed
                      ? 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-400'
                      : 'inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300'
                  }
                  id="l3-status"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${layer3State.isSealed ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                  {' '}{layer3State.statusText}
                </span>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-tight">Cryptographic compilation, ZIP sealing, and client delivery</p>
              </div>
              <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between font-mono text-[11px]">
                <span className="text-slate-400">SEALED STATE</span>
                <span className="text-slate-200 font-medium" id="l3-metric">{layer3State.metricText}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
