import React from 'react';
import { PackagedResult } from '../../shared/types.js';
import { Download, CheckCircle, Clock, FileArchive, Layers } from 'lucide-react';

interface OutputCardProps {
  result: PackagedResult | null;
  onClose?: () => void;
}

export const OutputCard: React.FC<OutputCardProps> = ({ result, onClose }) => {
  if (!result) return null;

  const downloadUrl = `http://localhost:5050${result.downloadUrl}`;

  return (
    <div className="w-full bg-gradient-to-r from-emerald-950/40 via-cardbg to-blue-950/40 border border-emerald-500/50 rounded-xl p-5 shadow-[0_0_25px_rgba(34,197,94,0.15)] flex flex-wrap items-center justify-between gap-6 transition-all duration-300">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
          <CheckCircle className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
              JOB COMPLETED SUCCESSFULLY
            </span>
            <span className="text-xs font-mono text-slate-400">ID: {result.jobId.slice(0, 8)}</span>
          </div>
          <h3 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            <FileArchive className="w-4 h-4 text-blue-400" />
            {result.outputFileName}
          </h3>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="flex items-center gap-6 text-xs font-mono">
        <div className="bg-slate-900/80 px-3.5 py-2 rounded-lg border border-slate-800">
          <span className="text-slate-500 block text-[10px]">ORIGINAL SIZE</span>
          <span className="text-slate-200 font-bold">{(result.originalSizeBytes / 1024 / 1024).toFixed(2)} MB</span>
        </div>

        <div className="bg-slate-900/80 px-3.5 py-2 rounded-lg border border-slate-800">
          <span className="text-slate-500 block text-[10px]">OUTPUT BUNDLE</span>
          <span className="text-emerald-400 font-bold">{(result.outputSizeBytes / 1024 / 1024).toFixed(2)} MB</span>
        </div>

        <div className="bg-slate-900/80 px-3.5 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
          <Layers className="w-4 h-4 text-purple-400" />
          <div>
            <span className="text-slate-500 block text-[10px]">ENTITIES</span>
            <span className="text-slate-200 font-bold">{result.filesProcessedCount} items</span>
          </div>
        </div>

        <div className="bg-slate-900/80 px-3.5 py-2 rounded-lg border border-slate-800 flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-400" />
          <div>
            <span className="text-slate-500 block text-[10px]">TOTAL TIME</span>
            <span className="text-blue-400 font-bold">{(result.elapsedMs / 1000).toFixed(2)}s</span>
          </div>
        </div>
      </div>

      {/* Download Action */}
      <div className="flex items-center gap-2">
        <a
          href={downloadUrl}
          download={result.outputFileName}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg shadow-md transition"
        >
          <Download className="w-4 h-4 stroke-[2.5]" />
          <span>Download Processed ZIP</span>
        </a>
      </div>
    </div>
  );
};
