import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Minus, Maximize2, Minimize2, X, Search, FileCode2, Table, Folder, Filter } from 'lucide-react';
import { ChunkRow } from '../../shared/types.js';
import { FILE_CATEGORIES, FileCategoryKey } from '../../shared/file-categories.js';

export interface ChunksInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFaultActive: boolean;
  channelProgress?: number;
  activeStage?: string;
  chunks?: ChunkRow[];
  onLog?: (source: string, severity: string, message: string) => void;
}

const DEFAULT_ROWS: ChunkRow[] = [
  {
    id: 'r1',
    name: 'chunk_00_header',
    stage: 'L0 · Ingest Buffer',
    worker: 'Hub Orchestrator',
    hash: 'e3b0c44298fc1c14...',
    size: '256.4 KB',
    status: 'COMPLETED',
    port: ':5050',
    latency: '1.2 ms',
    layer: 'L0',
  },
  {
    id: 'r2',
    name: 'chunk_01_manifest',
    stage: 'L0 · Ingest Buffer',
    worker: 'Hub Orchestrator',
    hash: '8f434346648f6b96...',
    size: '512.0 KB',
    status: 'COMPLETED',
    port: ':5050',
    latency: '2.4 ms',
    layer: 'L0',
  },
  {
    id: 'r3',
    name: 'part_00_23_stream',
    stage: 'L1 · Extraction',
    worker: 'Extraction Clone 1A',
    hash: 'a591a6d40bf42040...',
    size: '1,024 KB',
    status: 'COMPLETED',
    port: ':5051',
    latency: '14.8 ms',
    layer: 'L1',
  },
  {
    id: 'r4',
    name: 'part_24_47_stream',
    stage: 'L1 · Extraction',
    worker: 'Extraction Clone 1B',
    hash: '4b227777d4dd1fc6...',
    size: '1,024 KB',
    status: 'COMPLETED',
    port: ':5051',
    latency: '15.1 ms',
    layer: 'L1',
  },
  {
    id: 'r5',
    name: 'media_meta_index',
    stage: 'L2 · Analytics',
    worker: 'Analytics Clone 2A',
    hash: 'ef2d127de37b942b...',
    size: '512 assets',
    status: 'COMPLETED',
    port: ':5052',
    latency: '32.6 ms',
    layer: 'L2',
  },
  {
    id: 'r6',
    name: 'merkle_root_tree',
    stage: 'L2 · Analytics',
    worker: 'Analytics Clone 2B',
    hash: '0x7e8b91a4c920...',
    size: '1,284 hashes',
    status: 'COMPLETED',
    port: ':5052',
    latency: '29.4 ms',
    layer: 'L2',
    isTarget2b: true,
  },
  {
    id: 'r7',
    name: 'csv_digest_blocks',
    stage: 'L2 · Analytics',
    worker: 'Analytics Clone 2C',
    hash: '3f79bb7b435b0532...',
    size: '772 rows',
    status: 'COMPLETED',
    port: ':5052',
    latency: '22.1 ms',
    layer: 'L2',
  },
  {
    id: 'r8',
    name: 'seal_manifest_sig',
    stage: 'L3 · Output Package',
    worker: 'Deliverable Worker',
    hash: '89c09c31be29d107...',
    size: '6.42 MB',
    status: 'COMPLETED',
    port: ':5053',
    latency: '41.9 ms',
    layer: 'L3',
  },
];

export const ChunksInspectorModal: React.FC<ChunksInspectorModalProps> = ({
  isOpen,
  onClose,
  isFaultActive,
  channelProgress = 0,
  activeStage = 'IDLE',
  chunks,
  onLog,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLayer, setSelectedLayer] = useState<'ALL' | 'L0' | 'L1' | 'L2' | 'L3'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const displayRows = (chunks && chunks.length > 0) ? chunks : DEFAULT_ROWS;

  // Granular Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: displayRows.length };
    for (const row of displayRows) {
      for (const [key, meta] of Object.entries(FILE_CATEGORIES)) {
        if (
          row.stage.toUpperCase().includes(key) ||
          row.stage.toUpperCase().includes(meta.folderName.toUpperCase()) ||
          meta.extensions.some((ext) => row.name.toLowerCase().endsWith('.' + ext))
        ) {
          counts[key] = (counts[key] || 0) + 1;
          break;
        }
      }
    }
    return counts;
  }, [displayRows]);

  // Draggable state
  const [position, setPosition] = useState<{ top: number; left: number }>({
    top: 110,
    left: Math.max(20, (typeof window !== 'undefined' ? window.innerWidth / 2 - 470 : 100)),
  });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; initialLeft: number; initialTop: number }>({
    x: 0,
    y: 0,
    initialLeft: 0,
    initialTop: 0,
  });

  // Center on initial open if needed
  useEffect(() => {
    if (isOpen) {
      const initialLeft = Math.max(20, window.innerWidth / 2 - 470);
      setPosition((prev) => ({ ...prev, left: initialLeft, top: 110 }));
    }
  }, [isOpen]);

  const handleMouseDown = (e: React.MouseEvent) => {
    // If clicked on button or input, don't drag
    if ((e.target as HTMLElement).closest('button, input')) return;

    isDraggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      initialLeft: position.left,
      initialTop: position.top,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const deltaX = moveEvent.clientX - dragStartRef.current.x;
      const deltaY = moveEvent.clientY - dragStartRef.current.y;

      let newLeft = dragStartRef.current.initialLeft + deltaX;
      let newTop = dragStartRef.current.initialTop + deltaY;

      newTop = Math.max(10, Math.min(window.innerHeight - 80, newTop));
      newLeft = Math.max(10, Math.min(window.innerWidth - 100, newLeft));

      setPosition({ top: newTop, left: newLeft });
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleExportJson = () => {
    onLog?.('SYSTEM', 'SUCCESS', 'Exported chunk inspection table as payload-execution.json');
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(displayRows, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'payload-execution.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportCsv = () => {
    onLog?.('SYSTEM', 'SUCCESS', 'Exported chunk telemetry metrics as payload-execution.csv');
    const headers = ['Chunk', 'Stage', 'Worker', 'Hash', 'Size', 'Status', 'Port', 'Latency'];
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        headers.join(','),
        ...displayRows.map((r) =>
          [r.name, r.stage, r.worker, r.hash, r.size, r.status, r.port, r.latency].join(',')
        ),
      ].join('\n');
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', encodeURI(csvContent));
    downloadAnchor.setAttribute('download', 'payload-execution.csv');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  if (!isOpen) return null;

  const filteredRows = displayRows.filter((row) => {
    const matchesLayer = selectedLayer === 'ALL' || row.layer === selectedLayer;
    let matchesCategory = selectedCategory === 'ALL';
    if (!matchesCategory) {
      const meta = FILE_CATEGORIES[selectedCategory as FileCategoryKey];
      const catFolderName = meta?.folderName || selectedCategory;
      matchesCategory =
        row.stage.toUpperCase().includes(selectedCategory.toUpperCase()) ||
        row.stage.toUpperCase().includes(catFolderName.toUpperCase()) ||
        (meta ? meta.extensions.some((ext) => row.name.toLowerCase().endsWith('.' + ext)) : false);
    }
    const q = searchQuery.toLowerCase().trim();
    const textMatch =
      !q ||
      row.name.toLowerCase().includes(q) ||
      row.stage.toLowerCase().includes(q) ||
      row.worker.toLowerCase().includes(q) ||
      row.hash.toLowerCase().includes(q) ||
      row.port.toLowerCase().includes(q);
    return matchesLayer && matchesCategory && textMatch;
  });

  const modalStyle: React.CSSProperties = maximized
    ? {
        top: '70px',
        left: '20px',
        width: 'calc(100vw - 40px)',
        maxWidth: 'calc(100vw - 40px)',
      }
    : {
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: '940px',
        maxWidth: '95vw',
      };

  return (
    <div
      className="fixed z-50 select-none"
      id="draggableModalContainer"
      style={modalStyle}
    >
      <div
        className="bg-bentoDark text-slate-100 rounded-xl border border-white/10 bento-glow bento-border flex flex-col overflow-hidden shadow-2xl backdrop-blur-md"
        id="modalCard"
      >
        {/* DRAGGABLE HEADER BAR */}
        <div
          className="bg-neutral-950/95 border-b border-white/10 px-4 py-2.5 flex items-center justify-between cursor-move cursor-grab-active"
          id="modalHeader"
          onMouseDown={handleMouseDown}
        >
          {/* Title & Branding */}
          <div className="flex items-center gap-2.5 pointer-events-none">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#E8FF1F] shadow-[0_0_10px_#E8FF1F]" />
            <span className="font-geist font-semibold text-xs tracking-tight text-white flex items-center gap-2">
              EXECUTION CHUNKS INSPECTOR
              <span className="text-[10px] font-geistmono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300 font-normal">
                {chunks && chunks.length > 0 ? 'Live Backend Telemetry' : 'Standby Data Stream'}
              </span>
            </span>
          </div>

          {/* Live quick stats in header */}
          <div className="hidden sm:flex items-center gap-3 font-geistmono text-[11px] text-neutral-400 pointer-events-none">
            <div>TOTAL: <span className="text-white font-semibold" id="table-total-count">{displayRows.length} chunks</span></div>
            <div>PROCESSED: <span className="text-[#E8FF1F] font-semibold" id="table-processed-count">{displayRows.filter(r => r.status === 'COMPLETED' || r.status === 'SEALED' || r.status === 'VERIFIED' || r.status === 'INDEXED').length}/{displayRows.length}</span></div>
            <div>STATUS: <span className="text-white font-semibold">{activeStage || 'READY'}</span></div>
          </div>

          {/* Window Action Controls */}
          <div className="flex items-center gap-1.5">
            <button
              className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
              id="btn-modal-minimize"
              title="Minimize / Expand View"
              type="button"
              onClick={() => setMinimized(!minimized)}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
              id="btn-modal-maximize"
              title="Maximize View"
              type="button"
              onClick={() => setMaximized(!maximized)}
            >
              {maximized ? (
                <Minimize2 className="w-3.5 h-3.5" id="max-icon" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" id="max-icon" />
              )}
            </button>
            <button
              className="w-6 h-6 rounded flex items-center justify-center text-neutral-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
              id="btn-modal-close"
              title="Close"
              type="button"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MODAL BODY */}
        {!minimized && (
          <div className="flex flex-col bg-bentoSurface" id="modalContentWrapper">
            {/* CONTROL TOOLBAR (Search, Node Filters, Export) */}
            <div className="p-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 bg-neutral-950/70">
              {/* Search & Filter Cluster */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Search box */}
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-neutral-500 absolute left-2.5 pointer-events-none" />
                  <input
                    className="bg-black border border-white/15 focus:border-[#E8FF1F]/70 focus:ring-0 text-xs font-geistmono text-white rounded-lg pl-8 pr-3 py-1.5 w-48 placeholder-neutral-500"
                    id="tableSearchInput"
                    placeholder="Search chunk, hash, port..."
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Filter tags */}
                <div className="flex items-center gap-1 font-geist text-xs">
                  {(['ALL', 'L0', 'L1', 'L2', 'L3'] as const).map((layer) => {
                    const label =
                      layer === 'ALL'
                        ? 'All Layers'
                        : layer === 'L0'
                        ? 'L0 Ingest'
                        : layer === 'L1'
                        ? 'L1 Extract'
                        : layer === 'L2'
                        ? 'L2 Analytics'
                        : 'L3 Output';
                    const isActive = selectedLayer === layer;
                    return (
                      <button
                        key={layer}
                        className={`tbl-filter px-2 py-1 rounded transition-colors ${
                          isActive
                            ? 'bg-[#E8FF1F]/15 border border-[#E8FF1F]/40 text-[#E8FF1F] font-medium'
                            : 'bg-black/60 border border-white/10 text-neutral-400 hover:text-white hover:border-white/20'
                        }`}
                        data-layer={layer}
                        type="button"
                        onClick={() => setSelectedLayer(layer)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export & Refresh Tools */}
              <div className="flex items-center gap-2">
                <button
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-neutral-900 border border-white/15 text-neutral-300 hover:text-white hover:border-white/30 text-xs font-geistmono transition-colors"
                  id="btn-export-json"
                  type="button"
                  onClick={handleExportJson}
                >
                  <FileCode2 className="w-3.5 h-3.5 text-neutral-400" />
                  <span>JSON</span>
                </button>
                <button
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-neutral-900 border border-white/15 text-neutral-300 hover:text-white hover:border-white/30 text-xs font-geistmono transition-colors"
                  id="btn-export-csv"
                  type="button"
                  onClick={handleExportCsv}
                >
                  <Table className="w-3.5 h-3.5 text-neutral-400" />
                  <span>CSV</span>
                </button>
                <div className="h-4 w-px bg-white/10" />
                <span className="text-[10px] font-geistmono text-neutral-400 tracking-wider uppercase">
                  IPC STREAM SYNCED
                </span>
              </div>
            </div>

            {/* CATEGORY FILTER CHIPS BAR */}
            <div className="px-3 py-2 border-b border-white/10 bg-neutral-950/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs font-geist">
              <span className="text-[10px] font-geistmono text-neutral-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
                <Folder className="w-3 h-3 text-emerald-400" />
                CATEGORY:
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-2 py-0.5 rounded text-[11px] font-geistmono transition-colors flex items-center gap-1.5 shrink-0 ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#E8FF1F]/15 border border-[#E8FF1F]/40 text-[#E8FF1F] font-semibold'
                    : 'bg-black/60 border border-white/10 text-neutral-400 hover:text-white hover:border-white/20'
                }`}
              >
                <span>All Files</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedCategory === 'ALL' ? 'bg-[#E8FF1F]/30 text-white font-bold' : 'bg-white/10 text-neutral-400'}`}>
                  {displayRows.length}
                </span>
              </button>
              {Object.entries(FILE_CATEGORIES).map(([catKey, meta]) => {
                const count = categoryCounts[catKey] || 0;
                const isSelected = selectedCategory === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setSelectedCategory(catKey)}
                    className={`px-2 py-0.5 rounded text-[11px] font-geistmono transition-colors flex items-center gap-1.5 shrink-0 ${
                      isSelected
                        ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-semibold'
                        : count > 0
                        ? 'bg-black/60 border border-white/15 text-neutral-300 hover:text-white hover:border-white/30'
                        : 'bg-black/40 border border-white/5 text-neutral-500 hover:text-neutral-400 opacity-60'
                    }`}
                  >
                    <span>{meta.label}</span>
                    {count > 0 && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-emerald-500/40 text-white font-bold' : 'bg-white/10 text-neutral-400'}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* DATA TABLE (FinanceBento / n8n Automation Execution View) */}
            <div className="max-h-[360px] overflow-y-auto modal-scroll relative">
              <table className="w-full text-left border-collapse font-geist text-xs">
                <thead className="bg-black/90 sticky top-0 z-10 border-b border-white/10 text-[11px] font-geist uppercase text-neutral-400 tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5 font-medium">Chunk / Item</th>
                    <th className="py-2.5 px-3 font-medium">Pipeline Stage</th>
                    <th className="py-2.5 px-3 font-medium">Worker Node</th>
                    <th className="py-2.5 px-3 font-medium font-geistmono">SHA-256 Digest</th>
                    <th className="py-2.5 px-3 font-medium font-geistmono text-right">Size</th>
                    <th className="py-2.5 px-3 font-medium text-center">Status</th>
                    <th className="py-2.5 px-3 font-medium font-geistmono text-right">Port</th>
                    <th className="py-2.5 px-3 font-medium font-geistmono text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-geistmono text-xs" id="tableBodyRows">
                  {filteredRows.map((row) => {
                    const isFaultRow = row.isTarget2b && isFaultActive;

                    // Dynamic location state based on active stage & progress
                    const isTransit01 = activeStage === 'CH01' && (row.layer === 'L0' || row.layer === 'L1');
                    const isTransit12 = activeStage === 'CH12' && (row.layer === 'L1' || row.layer === 'L2');
                    const isTransit23 = activeStage === 'CH23' && (row.layer === 'L2' || row.layer === 'L3');
                    const isTransitActive = isTransit01 || isTransit12 || isTransit23;

                    let dynamicStage = row.stage;
                    if (isFaultRow) {
                      dynamicStage = 'MESH 1->2 (FAULT ISOLATED)';
                    } else if (isTransit01) {
                      dynamicStage = `CH 0->1 Transit (${channelProgress}%)`;
                    } else if (isTransit12) {
                      dynamicStage = `Mesh 1->2 Fluid (${channelProgress}%)`;
                    } else if (isTransit23) {
                      dynamicStage = `Converge 2->3 (${channelProgress}%)`;
                    }

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isTransitActive ? 'bg-indigo-950/20' : 'hover:bg-white/[0.03]'
                        }`}
                        data-layer={row.layer}
                        id={row.isTarget2b ? 'row-target-2b' : undefined}
                      >
                        <td className="py-2.5 px-3.5 font-geist font-medium text-white flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isFaultRow
                                ? 'bg-rose-500'
                                : isTransitActive
                                ? 'bg-indigo-400 animate-ping'
                                : 'bg-[#E8FF1F]'
                            }`}
                            id={row.isTarget2b ? 'row-dot-2b' : undefined}
                          />
                          {row.name}
                        </td>
                        <td className={`py-2.5 px-3 font-geist ${isTransitActive ? 'text-indigo-300 font-semibold' : 'text-neutral-300'}`}>
                          {dynamicStage.includes('/') ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 font-mono text-[10.5px] text-emerald-300 shadow-sm">
                              <Folder className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>{dynamicStage}</span>
                            </span>
                          ) : (
                            dynamicStage
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-geist ${
                            row.layer === 'L0'
                              ? 'text-indigo-400'
                              : row.layer === 'L1'
                              ? 'text-indigo-300'
                              : row.layer === 'L2'
                              ? 'text-purple-300'
                              : 'text-emerald-300'
                          }`}
                          id={row.isTarget2b ? 'row-target-name' : undefined}
                        >
                          {row.worker}
                        </td>
                        <td className="py-2.5 px-3 text-neutral-300 text-[11px]" id={row.isTarget2b ? 'row-target-hash' : undefined}>
                          {row.hash}
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-200">{row.size}</td>
                        <td className="py-2.5 px-3 text-center" id={row.isTarget2b ? 'row-target-status-cell' : undefined}>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              isFaultRow
                                ? 'bg-rose-950/70 text-rose-400 border-rose-500/40'
                                : isTransitActive
                                ? 'bg-indigo-950/70 text-indigo-300 border-indigo-500/40'
                                : 'bg-[#E8FF1F]/15 text-[#E8FF1F] border-[#E8FF1F]/30'
                            }`}
                            id={row.isTarget2b ? 'row-target-status-badge' : undefined}
                          >
                            {isFaultRow ? 'FAULT (REROUTED)' : isTransitActive ? 'FLOWING' : row.status}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right ${isFaultRow ? 'text-rose-400 font-bold' : 'text-neutral-400'}`}
                          id={row.isTarget2b ? 'row-target-port' : undefined}
                        >
                          {isFaultRow ? 'ERR :5052' : row.port}
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-300" id={row.isTarget2b ? 'row-target-latency' : undefined}>
                          {isFaultRow ? 'TIMEOUT' : row.latency}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MODAL FOOTER */}
            <div className="px-4 py-2.5 border-t border-white/10 bg-neutral-950 flex flex-wrap items-center justify-between text-[11px] font-geistmono text-neutral-400">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#E8FF1F]" />
                <span className="text-neutral-300">FinanceBento High-Fidelity Inspection Mode</span>
                <span className="text-neutral-600">|</span>
                <span>Click &amp; Drag header anywhere</span>
              </div>
              <div className="flex items-center gap-3">
                <span>COMPRESSION: <span className="text-emerald-400">-35.8%</span></span>
                <button
                  className="text-neutral-300 hover:text-white underline underline-offset-2"
                  id="btn-close-modal-link"
                  type="button"
                  onClick={onClose}
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
