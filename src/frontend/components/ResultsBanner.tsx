import React from 'react';
import { CheckCircle2, Loader2, Hourglass, Table, Download } from 'lucide-react';

export interface ResultsBannerProps {
  status: 'AWAITING' | 'RUNNING' | 'SUCCESS' | 'RECOVERED';
  origSizeMb: string;
  bundleSizeMb: string;
  compressionPercent: string;
  entitiesCount: string;
  executionSeconds: string;
  onOpenModal: () => void;
  onDownload: () => void;
}

export const ResultsBanner: React.FC<ResultsBannerProps> = ({
  status,
  origSizeMb,
  bundleSizeMb,
  compressionPercent,
  entitiesCount,
  executionSeconds,
  onOpenModal,
  onDownload,
}) => {
  const isCompleted = status === 'SUCCESS' || status === 'RECOVERED';
  const isRunning = status === 'RUNNING';

  return (
    <section
      className="rounded-xl border border-[#CBD5E1] bg-gradient-to-b from-[#F7FAFD] to-[#EFF3F9] p-4 transition-all duration-300 shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
      id="results-banner"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Status & Header */}
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg bg-emerald-100/70 border border-emerald-300 flex items-center justify-center text-emerald-700 shrink-0"
            id="banner-icon-box"
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700" id="banner-icon" />
            ) : isRunning ? (
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" id="banner-icon" />
            ) : (
              <Hourglass className="w-5 h-5 text-slate-500" id="banner-icon" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">
                PIPELINE EXECUTION RESULT
              </h3>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                  status === 'AWAITING'
                    ? 'bg-[#E4EBF5] border-[#CBD5E1] text-slate-700'
                    : status === 'RUNNING'
                    ? 'bg-gradient-to-r from-blue-100 to-purple-100 text-indigo-800 border-indigo-300'
                    : status === 'SUCCESS'
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
                id="banner-status-pill"
              >
                {status === 'AWAITING'
                  ? 'AWAITING EXECUTION'
                  : status === 'RUNNING'
                  ? 'IN PROGRESS'
                  : status === 'SUCCESS'
                  ? 'COMPLETED SUCCESSFULLY'
                  : 'COMPLETED (FAULT RECOVERED)'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5" id="banner-desc">
              {status === 'AWAITING'
                ? 'Run pipeline to begin distributed processing across workers :5050 - :5053.'
                : status === 'RUNNING'
                ? 'Dispatching parallel worker threads across cluster ports :5050 - :5053...'
                : status === 'SUCCESS'
                ? `Pipeline processed ${origSizeMb} MB payload down to ${bundleSizeMb} MB in ${executionSeconds}s. Zero corruption.`
                : `Completed in ${executionSeconds}s with automatic failover recovery. ${entitiesCount} entities signed.`}
            </p>
          </div>
        </div>

        {/* 5 Compact Metric Groups & Buttons */}
        <div className="flex flex-wrap items-center gap-2 lg:gap-3 font-mono text-xs">
          <div className="bg-[#EBF0F7] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-sm">
            <span className="text-[10px] text-slate-500 uppercase block font-semibold tracking-wider">Orig Size</span>
            <span className="font-bold text-slate-800" id="res-orig-size">{origSizeMb} MB</span>
          </div>

          <div className="bg-[#EBF0F7] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-sm">
            <span className="text-[10px] text-slate-500 uppercase block font-semibold tracking-wider">Bundle Size</span>
            <span className="font-bold text-emerald-700" id="res-bundle-size">
              {bundleSizeMb} MB <span className="text-[10px] text-emerald-800">({compressionPercent})</span>
            </span>
          </div>

          <div className="bg-[#EBF0F7] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-sm">
            <span className="text-[10px] text-slate-500 uppercase block font-semibold tracking-wider">Entities</span>
            <span className="font-bold text-slate-800" id="res-entities">{entitiesCount}</span>
          </div>

          <div className="bg-[#EBF0F7] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-sm">
            <span className="text-[10px] text-slate-500 uppercase block font-semibold tracking-wider">Execution</span>
            <span className="font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent" id="res-exec-time">
              {executionSeconds} s
            </span>
          </div>

          <div className="bg-[#EBF0F7] px-3 py-1.5 rounded-lg border border-[#CBD5E1] shadow-sm">
            <span
              className={`font-bold ${
                status === 'AWAITING' || status === 'RUNNING'
                  ? 'text-slate-500'
                  : status === 'SUCCESS'
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
              id="res-outcome"
            >
              {status === 'AWAITING' || status === 'RUNNING' ? 'PENDING' : status === 'SUCCESS' ? 'SUCCESS' : 'RECOVERED'}
            </span>
          </div>

          {/* Trigger Modal from Banner */}
          <button
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-black border border-slate-800 text-[#E8FF1F] hover:border-[#E8FF1F]/50 font-medium text-xs transition-all shadow"
            id="btn-open-modal-banner"
            type="button"
            onClick={onOpenModal}
          >
            <Table className="w-4 h-4 text-[#E8FF1F]" />
            <span className="font-geist">Inspect Table</span>
          </button>

          {/* Download Action */}
          <button
            className={
              isCompleted
                ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-md shadow-emerald-600/30 cursor-pointer'
                : 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E2E8F0] border border-[#CBD5E1] text-slate-400 cursor-not-allowed font-medium text-xs transition-all shadow-sm'
            }
            disabled={!isCompleted}
            id="btn-download"
            type="button"
            onClick={onDownload}
          >
            <Download className="w-4 h-4" />
            <span>Download Processed ZIP</span>
          </button>
        </div>
      </div>
    </section>
  );
};
