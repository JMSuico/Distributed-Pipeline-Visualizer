import React, { useRef } from 'react';

export interface ControlBarProps {
  onStart: (filePayload?: { base64?: string; filePath?: string; fileName?: string; sizeBytes?: number }) => void;
  onGenerateSample: () => void;
  onReset: () => void;
  onToggleFailure: (enabled: boolean) => void;
  onOpenModal: () => void;
  speedMultiplier: number;
  onSpeedChange: (speed: number) => void;
  isRunning: boolean;
  hasRun: boolean;
  failureInjected: boolean;
  selectedFileName: string;
  selectedFileSizeMb: string;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  onStart,
  onGenerateSample,
  onReset,
  onToggleFailure,
  onOpenModal,
  speedMultiplier,
  onSpeedChange,
  isRunning,
  hasRun,
  failureInjected,
  selectedFileName,
  selectedFileSizeMb,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      onStart({
        base64,
        fileName: file.name,
        sizeBytes: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="bg-[#F5F8FC] rounded-xl border border-[#CBD5E1] p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Section A: File Input Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            accept=".zip,.tar,.gz"
            className="hidden"
            id="file-upload-input"
            type="file"
            onChange={handleFileChange}
          />
          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EAEFF6] hover:bg-[#E1E8F2] border border-[#CBD5E1] text-xs font-semibold text-slate-800 hover:text-slate-900 transition-all shadow-sm"
            id="btn-upload-file"
            type="button"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="material-symbols-outlined text-[16px] text-indigo-600">upload_file</span>
            <span>Upload ZIP File</span>
          </button>

          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F0F4FA] hover:bg-[#E5ECF6] border border-[#CBD5E1] text-xs font-medium text-slate-700 hover:text-slate-900 transition-all shadow-sm"
            id="btn-sample-zip"
            type="button"
            onClick={onGenerateSample}
          >
            <span className="material-symbols-outlined text-[16px] text-slate-500">data_object</span>
            <span>Generate Sample 10MB ZIP</span>
          </button>

          {/* Current Selected Ingestion Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#E8EEF6] border border-[#CBD5E1] font-mono text-xs text-slate-700 shadow-inner" id="file-pill">
            <span className="material-symbols-outlined text-[15px] text-indigo-600">folder_zip</span>
            <span className="text-slate-900 font-medium" id="chip-name">{selectedFileName}</span>
            <span className="text-slate-300">•</span>
            <span className="px-1.5 py-0.2 rounded bg-gradient-to-r from-blue-100 to-purple-100 text-indigo-800 border border-indigo-200/60 text-[10px] font-bold" id="chip-size">
              {selectedFileSizeMb} MB
            </span>
          </div>

          {/* Trigger Modal from Control Bar */}
          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black border border-slate-800 text-xs font-mono font-medium text-[#E8FF1F] shadow transition-all group"
            id="btn-open-modal-top"
            type="button"
            onClick={onOpenModal}
          >
            <span className="w-2 h-2 rounded-full bg-[#E8FF1F] group-hover:scale-125 transition-transform" />
            <span className="text-white">Inspect Chunks / Items</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-white/20 text-[#E8FF1F] font-semibold">TABLE</span>
          </button>
        </div>

        {/* Right Clusters: Speed, Fault, Start CTA, Reset */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Section B: Speed Slider */}
          <div className="flex items-center gap-2 bg-[#E8EEF6] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-inner">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-semibold tracking-wider">SPEED</span>
            <input
              className="w-20 h-1.5 bg-[#CBD5E1] rounded-lg appearance-none cursor-pointer accent-indigo-600"
              id="speed-slider"
              max="3.0"
              min="0.5"
              step="0.5"
              type="range"
              value={speedMultiplier}
              onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            />
            <span className="font-mono text-xs font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent w-8 text-right" id="speed-label">
              {speedMultiplier.toFixed(1)}x
            </span>
          </div>

          {/* Section C: Fault Injection Toggle */}
          <button
            className={
              failureInjected
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md shadow-rose-600/30 transition-all'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50/90 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-all shadow-sm'
            }
            id="btn-inject-fault"
            type="button"
            onClick={() => onToggleFailure(!failureInjected)}
          >
            <span className={`material-symbols-outlined text-[16px] ${failureInjected ? 'text-white' : 'text-rose-600'}`} id="fault-icon">
              {failureInjected ? 'warning' : 'gpp_maybe'}
            </span>
            <span id="fault-text">
              {failureInjected ? 'FAULT ARMED (Layer 2)' : 'Inject Failure / Test Red'}
            </span>
          </button>

          {/* Section D: Primary Execution CTA (Electric Blue-to-Purple / Violet Gradient) */}
          <button
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 active:from-blue-700 active:to-purple-700 text-white font-display font-bold text-xs tracking-wider transition-all shadow-lg shadow-indigo-600/30 hover:shadow-purple-600/40"
            id="btn-start-pipeline"
            type="button"
            onClick={() => onStart()}
          >
            <span className={`material-symbols-outlined text-[18px] ${isRunning ? 'animate-spin' : ''}`} id="start-btn-icon">
              {isRunning ? 'sync' : hasRun ? 'replay' : 'play_arrow'}
            </span>
            <span id="start-btn-text">
              {isRunning ? 'PIPELINE RUNNING' : hasRun ? 'RUN AGAIN' : 'START PIPELINE'}
            </span>
          </button>

          {/* Section E: Reset Action */}
          <button
            className="inline-flex items-center justify-center p-2 rounded-lg bg-[#EAEFF6] hover:bg-[#E1E8F2] border border-[#CBD5E1] text-slate-600 hover:text-slate-900 transition-all shadow-sm"
            id="btn-reset"
            title="Reset Pipeline HUD"
            type="button"
            onClick={onReset}
          >
            <span className="material-symbols-outlined text-[18px]">restart_alt</span>
          </button>
        </div>
      </div>
    </section>
  );
};
