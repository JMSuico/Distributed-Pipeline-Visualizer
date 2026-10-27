import React, { useRef } from 'react';
import { Play, RotateCcw, AlertOctagon, Zap, UploadCloud, Gauge } from 'lucide-react';

interface ControlBarProps {
  onStart: (filePayload?: { base64?: string; filePath?: string; fileName?: string; sizeBytes?: number }) => void;
  onGenerateSample: () => void;
  onReset: () => void;
  onToggleFailure: (enabled: boolean) => void;
  speedMultiplier: number;
  onSpeedChange: (speed: number) => void;
  isRunning: boolean;
  failureInjected: boolean;
  selectedFileName: string | null;
  selectedFileSizeMb: string | null;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  onStart,
  onGenerateSample,
  onReset,
  onToggleFailure,
  speedMultiplier,
  onSpeedChange,
  isRunning,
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
    <div className="w-full bg-[#101726] border border-slate-800 rounded-xl p-4 shadow-lg flex flex-wrap items-center justify-between gap-4">
      {/* File Action Controls */}
      <div className="flex items-center gap-3">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".zip"
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isRunning}
          className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition shadow-sm"
        >
          <UploadCloud className="w-4 h-4 text-blue-400" />
          <span>Upload ZIP File</span>
        </button>

        <button
          onClick={onGenerateSample}
          disabled={isRunning}
          className="flex items-center gap-2 px-3.5 py-2 bg-blue-950/60 hover:bg-blue-900/60 disabled:opacity-50 text-blue-300 text-xs font-semibold rounded-lg border border-blue-800/80 transition shadow-sm"
        >
          <Zap className="w-4 h-4 text-blue-400" />
          <span>Generate Sample 10MB ZIP</span>
        </button>

        {selectedFileName && (
          <div className="text-xs font-mono text-slate-300 bg-slate-900 px-3 py-1.5 rounded border border-slate-800 flex items-center gap-2">
            <span className="text-blue-400 font-bold">{selectedFileName}</span>
            {selectedFileSizeMb && <span className="text-slate-500">({selectedFileSizeMb} MB)</span>}
          </div>
        )}
      </div>

      {/* Execution & Speed Controls */}
      <div className="flex items-center gap-4">
        {/* Speed Slider */}
        <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
          <Gauge className="w-4 h-4 text-slate-400" />
          <span className="text-slate-400 font-mono">Speed:</span>
          <input
            type="range"
            min="0.5"
            max="3"
            step="0.5"
            value={speedMultiplier}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            className="w-20 accent-blue-500 cursor-pointer"
          />
          <span className="text-blue-400 font-mono font-bold w-7 text-right">{speedMultiplier}x</span>
        </div>

        {/* Defense Failure Injection Toggle */}
        <button
          onClick={() => onToggleFailure(!failureInjected)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            failureInjected
              ? 'bg-red-950 text-red-300 border-red-600 shadow-[0_0_12px_rgba(239,68,68,0.5)]'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-red-400'
          }`}
          title="Simulate Node 2 Failure to demonstrate the Red Error State for defense"
        >
          <AlertOctagon className={`w-4 h-4 ${failureInjected ? 'text-alertred animate-bounce' : 'text-slate-400'}`} />
          <span>{failureInjected ? '⚠ Failure Injected at L2' : 'Inject Failure (Test Red)'}</span>
        </button>

        {/* Primary Start Pipeline Button */}
        <button
          onClick={() => onStart()}
          disabled={isRunning}
          className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-xs tracking-wide rounded-lg shadow-[0_0_15px_rgba(59,130,246,0.4)] transition cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isRunning ? 'PIPELINE RUNNING...' : 'START PIPELINE'}</span>
        </button>

        {/* Reset Button */}
        <button
          onClick={onReset}
          className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg border border-slate-800 transition"
          title="Reset Pipeline"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
