import React, { useEffect } from 'react';

export type BootSplashPhase = 'entering' | 'exiting' | 'done';

export interface BootLogoSplashProps {
  phase: BootSplashPhase;
  onDismiss: () => void;
}

export const BootLogoSplash: React.FC<BootLogoSplashProps> = ({ phase, onDismiss }) => {
  useEffect(() => {
    if (phase === 'done') return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        onDismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [phase, onDismiss]);

  if (phase === 'done') {
    return null;
  }

  const isExiting = phase === 'exiting';

  return (
    <div
      aria-label="Opening Distributed Pipeline Visualizer logo"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center infinite-canvas-grid px-6 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting
          ? 'opacity-0 scale-[1.03] blur-sm pointer-events-none'
          : 'opacity-100 scale-100 blur-0'
      }`}
      id="boot-logo-splash"
      role="button"
      tabIndex={0}
      onClick={onDismiss}
    >
      {/* Subtle radial atmosphere aligned to cluster colors */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[540px] h-[540px] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.22)_0%,rgba(56,189,248,0.08)_42%,transparent_72%)] blur-2xl"
      />

      {/* Signature Illuminated Logo Crest */}
      <div className="relative anim-logo-crest flex flex-col items-center">
        <div
          className="relative overflow-hidden rounded-3xl border border-indigo-400/35 bg-[#0D1424]/90 backdrop-blur-xl px-10 py-9 sm:px-14 sm:py-11 shadow-[0_24px_80px_-16px_rgba(15,23,42,0.9),0_0_48px_-12px_rgba(99,102,241,0.45)] flex flex-col items-center text-center"
          id="boot-logo-crest"
        >
          {/* Specular Titanium Sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent anim-logo-sheen"
          />

          {/* Orbiting Geometry & Animated Circuit Emblem */}
          <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl border border-cyan-400/30 anim-logo-orbit"
            />
            <div
              aria-hidden="true"
              className="absolute inset-1.5 rounded-xl bg-gradient-to-br from-indigo-500/20 via-blue-500/15 to-cyan-400/15 border border-indigo-400/40 shadow-inner"
            />
            <svg
              aria-hidden="true"
              className="relative w-11 h-11 text-cyan-300 drop-shadow-[0_0_12px_rgba(56,189,248,0.55)]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              viewBox="0 0 24 24"
            >
              <path
                className="anim-logo-stroke"
                d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle className="fill-indigo-400 stroke-none" cx="4" cy="5" r="1.4" />
              <circle className="fill-cyan-300 stroke-none" cx="20" cy="19" r="1.4" />
            </svg>
          </div>

          {/* Exact Brand Text Inside Logo Crest */}
          <div className="flex flex-col items-center gap-2" id="boot-logo-wordmark">
            <div className="anim-logo-distributed flex items-baseline justify-center gap-2.5 flex-wrap">
              <span className="font-display font-extrabold text-2xl sm:text-4xl tracking-[0.22em] bg-gradient-to-r from-white via-cyan-100 to-indigo-200 bg-clip-text text-transparent">
                DISTRIBUTED
              </span>
              <span className="font-mono text-sm sm:text-base font-semibold tracking-widest text-cyan-300 lowercase">
                by
              </span>
            </div>

            <div className="anim-logo-author relative pt-1">
              <span className="font-display font-bold text-xl sm:text-3xl tracking-[0.14em] text-slate-100">
                JM Suico
              </span>
              <div
                aria-hidden="true"
                className="mt-2.5 h-[2px] w-full rounded-full bg-gradient-to-r from-transparent via-indigo-400 to-cyan-300 opacity-80"
              />
            </div>
          </div>

          {/* Smooth Cluster Readiness Sync Bar */}
          <div className="mt-7 w-52 sm:w-64 h-1 rounded-full bg-slate-800/90 overflow-hidden border border-slate-700/60">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-bentoLime anim-splash-progress" />
          </div>

          <span className="mt-3 font-mono text-[10px] tracking-[0.2em] text-slate-400 uppercase">
            Initializing Distributed Cluster
          </span>
        </div>
      </div>
    </div>
  );
};
