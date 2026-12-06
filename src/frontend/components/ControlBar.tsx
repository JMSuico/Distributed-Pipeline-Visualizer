import React, { useRef } from 'react';
import {
  Upload,
  FileCode,
  FolderArchive,
  FolderOpen,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  RotateCcw,
  Play,
  Package,
  FolderTree,
} from 'lucide-react';
import {
  extractZipFileNames,
  analyzeFileNames,
  formatFileSize,
  validateZipUploadLimit,
  MAX_TOTAL_ZIP_SIZE_LABEL,
  OutputMode,
} from '../../shared/file-categories.js';
import type { StagedUploadPayload } from '../../shared/types.js';

export interface ControlBarProps {
  onStart: (filePayload?: StagedUploadPayload) => void;
  onSelectFile?: (filePayload: StagedUploadPayload) => void;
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
  sharedLocation?: string | null;
  onChangeSharedLocation?: () => void;
  outputMode?: OutputMode;
  onOutputModeChange?: (mode: OutputMode) => void;
  onUploadError?: (error: string) => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  onStart,
  onSelectFile,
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
  sharedLocation,
  onChangeSharedLocation,
  outputMode = 'SEPARATE_ZIPS',
  onOutputModeChange,
  onUploadError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = async () => {
    if (window.electronAPI?.selectUploadFiles) {
      try {
        const res = await window.electronAPI.selectUploadFiles();
        if (res.canceled || !res.files || res.files.length === 0) return;

        if (res.isLimitExceeded) {
          const errMsg = `File size limit exceeded: Selected archives total ${formatFileSize(res.totalBytes)}. Maximum allowed limit is ${MAX_TOTAL_ZIP_SIZE_LABEL}.`;
          if (onUploadError) onUploadError(errMsg);
          else alert(errMsg);
          return;
        }

        const primaryFile = res.files[0];
        const filePaths = res.files.map((f) => f.filePath);
        const displayName = res.files.length > 1
          ? `${res.files.length} Archives (${primaryFile.fileName} + ${res.files.length - 1} more)`
          : primaryFile.fileName;

        const notify = onSelectFile || onStart;
        notify({
          filePaths,
          filePath: primaryFile.filePath,
          fileName: displayName,
          sizeBytes: res.totalBytes,
        });
        return;
      } catch (err) {
        console.warn('Native file dialog failed, falling back to input:', err);
      }
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const selectedFiles = Array.from(fileList);
    const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);

    const check = validateZipUploadLimit(totalBytes);
    if (!check.valid) {
      const errMsg = check.error || `File size limit exceeded: Maximum allowed is ${MAX_TOTAL_ZIP_SIZE_LABEL}.`;
      if (onUploadError) onUploadError(errMsg);
      else alert(errMsg);
      e.target.value = '';
      return;
    }

    const primaryFile = selectedFiles[0];
    const displayName = selectedFiles.length > 1
      ? `${selectedFiles.length} Archives (${primaryFile.name} + ${selectedFiles.length - 1} more)`
      : primaryFile.name;

    const notify = onSelectFile || onStart;

    const nativePaths = selectedFiles
      .map((file) => window.electronAPI?.getPathForFile?.(file) || '')
      .filter((p) => p.length > 0);

    // Electron environment: use native paths for zero-RAM handoff when all files resolve cleanly
    if (nativePaths.length === selectedFiles.length) {
      notify({
        filePaths: nativePaths,
        filePath: nativePaths[0],
        fileName: displayName,
        sizeBytes: totalBytes,
      });
      e.target.value = '';
      return;
    }

    // Web browser fallback: Read only the last 4MB tail for Central Directory inspection
    // to prevent V8 ArrayBuffer allocation failure on multi-gigabyte files, while retaining File handles for streaming upload!
    const tailSliceSize = Math.min(primaryFile.size, 4 * 1024 * 1024);
    const tailSlice = primaryFile.slice(Math.max(0, primaryFile.size - tailSliceSize), primaryFile.size);

    const reader = new FileReader();
    reader.onerror = (err) => {
      console.warn('FileReader tail slice error:', err);
      notify({
        files: selectedFiles,
        fileName: displayName,
        sizeBytes: totalBytes,
      });
    };
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const bytes = new Uint8Array(buffer);
        const fileNames = extractZipFileNames(bytes);
        const analysis = fileNames.length > 0 ? analyzeFileNames(fileNames) : undefined;
        notify({
          files: selectedFiles,
          fileName: displayName,
          sizeBytes: totalBytes,
          analysis,
        });
      } catch (err) {
        console.warn('Tail analysis parsing error:', err);
        notify({
          files: selectedFiles,
          fileName: displayName,
          sizeBytes: totalBytes,
        });
      }
    };
    reader.readAsArrayBuffer(tailSlice);
    e.target.value = '';
  };

  return (
    <section className="bg-[#F5F8FC] rounded-xl border border-[#CBD5E1] p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Section A: File Input Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            accept=".zip,.rar,.tar,.gz,.7z"
            className="hidden"
            id="file-upload-input"
            type="file"
            multiple
            onChange={handleFileChange}
          />
          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EAEFF6] hover:bg-[#E1E8F2] border border-[#CBD5E1] text-xs font-semibold text-slate-800 hover:text-slate-900 transition-all shadow-sm"
            id="btn-upload-file"
            type="button"
            onClick={handleUploadClick}
          >
            <Upload className="w-4 h-4 text-indigo-600" />
            <span>Upload Archive (ZIP/RAR)</span>
          </button>

          <button
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F0F4FA] hover:bg-[#E5ECF6] border border-[#CBD5E1] text-xs font-medium text-slate-700 hover:text-slate-900 transition-all shadow-sm"
            id="btn-sample-zip"
            type="button"
            onClick={onGenerateSample}
          >
            <FileCode className="w-4 h-4 text-slate-500" />
            <span>Generate Sample 10MB ZIP</span>
          </button>

          {/* Current Selected Ingestion Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#E8EEF6] border border-[#CBD5E1] font-mono text-xs text-slate-700 shadow-inner" id="file-pill">
            <FolderArchive className="w-4 h-4 text-indigo-600" />
            <span className="text-slate-900 font-medium truncate max-w-[200px]" id="chip-name" title={selectedFileName}>
              {selectedFileName}
            </span>
            <span className="text-slate-300">•</span>
            <span className="px-1.5 py-0.2 rounded bg-gradient-to-r from-blue-100 to-purple-100 text-indigo-800 border border-indigo-200/60 text-[10px] font-bold" id="chip-size">
              {parseFloat(selectedFileSizeMb) >= 1024
                ? `${(parseFloat(selectedFileSizeMb) / 1024).toFixed(2)} GB`
                : `${selectedFileSizeMb} MB`}
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-100 border border-indigo-300/80 text-indigo-800 font-semibold uppercase tracking-wider">
              10 GB MAX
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
            {failureInjected ? (
              <AlertTriangle className="w-4 h-4 text-white" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            )}
            <span id="fault-text">
              {failureInjected ? 'FAULT ARMED (Layer 2)' : 'Inject Failure / Test Red'}
            </span>
          </button>

          {/* Section D.1: Output Mode Selector (Separate ZIPs vs Single ZIP with Folders) */}
          <div className="inline-flex items-center rounded-lg bg-[#E2E8F0] p-0.5 border border-[#CBD5E1] shadow-inner text-xs font-mono" id="output-mode-selector">
            <button
              type="button"
              onClick={() => onOutputModeChange?.('SEPARATE_ZIPS')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold text-[11px] transition-all ${
                outputMode === 'SEPARATE_ZIPS'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
              id="mode-separate-zips"
              title="Organize separation ZIP files (MSWORD FILES.zip, PYTHON FILES.zip, C SHARP FILES.zip, etc.)"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Separate ZIPs</span>
            </button>
            <button
              type="button"
              onClick={() => onOutputModeChange?.('SINGLE_ZIP')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold text-[11px] transition-all ${
                outputMode === 'SINGLE_ZIP'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
              id="mode-single-zip"
              title="Organize into ONE master OUTPUT.zip containing folders (/MSWORD/, /PYTHON FILES/, /C SHARP FILES/, etc.)"
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Single ZIP (Folders)</span>
            </button>
          </div>

          {/* Section D.2: Shared Export Location Button */}
          <button
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EAEFF6] hover:bg-[#E1E8F2] border border-[#CBD5E1] text-slate-700 hover:text-slate-900 text-xs font-semibold transition-all shadow-sm group"
            id="btn-shared-location"
            title={sharedLocation ? `Shared Location: ${sharedLocation} (Click to change)` : 'Set Shared Location for pipeline output deliverables'}
            type="button"
            onClick={onChangeSharedLocation}
          >
            <FolderOpen className="w-4 h-4 text-indigo-600 group-hover:text-indigo-700" />
            <span className="font-mono text-[11px] max-w-[130px] truncate" id="shared-location-text">
              {sharedLocation ? (sharedLocation.split(/[\\/]/).filter(Boolean).pop() || 'Shared Location') : 'Shared Location'}
            </span>
          </button>

          {/* Section D: Primary Execution CTA */}
          <button
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 active:from-blue-700 active:to-purple-700 text-white font-display font-bold text-xs tracking-wider transition-all shadow-lg shadow-indigo-600/30 hover:shadow-purple-600/40"
            id="btn-start-pipeline"
            type="button"
            onClick={() => onStart()}
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : hasRun ? (
              <RotateCcw className="w-4 h-4 text-white" />
            ) : (
              <Play className="w-4 h-4 text-white fill-white" />
            )}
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
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
