import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Network,
  Columns,
  Rows,
  Hand,
  FolderArchive,
  FolderOpen,
  Folder,
  GripVertical,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Layers,
  Package,
  FolderTree,
} from 'lucide-react';
import { FluidPipingDefs } from './FluidPipingDefs.js';
import { DynamicBezierMesh } from './DynamicBezierMesh.js';
import { AnimatedCheckmark } from './AnimatedCheckmark.js';
import { OutputMode } from '../../shared/file-categories.js';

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
  channel01Progress?: number;
  channel12Progress?: number;
  channel23Progress?: number;
  channel34Progress?: number;
  channel34Active?: boolean;
  layer0Complete?: boolean;
  layer1Complete?: boolean;
  layer2Complete?: boolean;
  layer3Complete?: boolean;
  layer4Complete?: boolean;
  // Dynamic scaling clone counts (L1: 3-6, L2: 4-8, L3: 5-10)
  l1CloneCount?: number;
  l2CloneCount?: number;
  l3CloneCount?: number;
  // Layer 4 Native OS Export Props
  exportState?: 'IDLE' | 'CACHE_WAITING' | 'EXPORTING' | 'READY_SHOW_OUTPUT';
  exportDirectory?: string | null;
  onSelectExportDirectory?: () => void;
  onShowOutputInExplorer?: () => void;
  outputMode?: OutputMode;
  onOutputModeChange?: (mode: OutputMode) => void;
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
  channel01Progress = 0,
  channel12Progress = 0,
  channel23Progress = 0,
  channel34Progress = 0,
  channel34Active = false,
  layer0Complete = false,
  layer1Complete = false,
  layer2Complete = false,
  layer3Complete = false,
  layer4Complete = false,
  l1CloneCount = 3,
  l2CloneCount = 4,
  l3CloneCount = 5,
  exportState = 'IDLE',
  exportDirectory = null,
  onSelectExportDirectory,
  onShowOutputInExplorer,
  outputMode = 'SEPARATE_ZIPS',
  onOutputModeChange,
}) => {
  // Infinite Canvas Pan, Zoom & Orientation State
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1.0);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');

  // Dynamic Card Draggable Offsets State (Individual Card Physics)
  const [cardOffsets, setCardOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{
    clientX: number;
    clientY: number;
    startOffsetX: number;
    startOffsetY: number;
  }>({ clientX: 0, clientY: 0, startOffsetX: 0, startOffsetY: 0 });

  const canvasViewportRef = useRef<HTMLDivElement>(null);

  // Card Drag Handlers (keeps connectors attached dynamically!)
  const handleCardDragStart = (e: React.MouseEvent, cardId: string) => {
    const target = e.target as HTMLElement;
    // Don't drag if clicking interactive buttons or inputs (e.g. Export buttons)
    if (target.closest('button') && !target.closest('.drag-handle-btn')) {
      return;
    }
    if (target.closest('input') || target.closest('a')) {
      return;
    }

    e.stopPropagation();
    e.preventDefault();
    setDraggingCardId(cardId);
    const currentOffset = cardOffsets[cardId] || { x: 0, y: 0 };
    setDragStartPos({
      clientX: e.clientX,
      clientY: e.clientY,
      startOffsetX: currentOffset.x,
      startOffsetY: currentOffset.y,
    });
  };

  // Global window listeners for card drag: silky smooth 60fps tracking without losing focus
  useEffect(() => {
    if (!draggingCardId) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      const deltaX = (e.clientX - dragStartPos.clientX) / zoom;
      const deltaY = (e.clientY - dragStartPos.clientY) / zoom;
      const newX = Math.round(dragStartPos.startOffsetX + deltaX);
      const newY = Math.round(dragStartPos.startOffsetY + deltaY);
      setCardOffsets((prev) => ({
        ...prev,
        [draggingCardId]: { x: newX, y: newY },
      }));
    };

    const handleWindowMouseUp = () => {
      setDraggingCardId(null);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [draggingCardId, dragStartPos, zoom]);

  // Canvas Mouse Pan Move Handler
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (draggingCardId) return;

    if (isPanning) {
      setPan({
        x: e.clientX - startPan.x,
        y: e.clientY - startPan.y,
      });
    }
  }, [draggingCardId, isPanning, startPan]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('.no-pan')) {
      return;
    }
    setIsPanning(true);
    setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  }, [pan]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setDraggingCardId(null);
  }, []);

  // Zoom control helpers
  const handleZoomIn = () => setZoom((prev) => Math.min(2.0, Number((prev + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((prev) => Math.max(0.4, Number((prev - 0.15).toFixed(2))));
  const handleResetView = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    setCardOffsets({});
  };
  const toggleOrientation = () => {
    setOrientation((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'));
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prev) => Math.max(0.4, Math.min(2.0, Number((prev * zoomFactor).toFixed(2)))));
  };

  // Dynamic clone configurations
  const l1Clones = [
    { id: 'l1a', title: 'Worker 1A: Code & Scripts', port: ':5051', desc: 'SHA-256 Audit: .py, .java, .cs, .ts', metric: layer1aState.metricText },
    { id: 'l1b', title: 'Worker 1B: Digital Docs', port: ':5051', desc: 'SHA-256 Audit: .pdf, .docx, .xlsx', metric: layer1bState.metricText },
    { id: 'l1c', title: 'Worker 1C: Images & Media', port: ':5051', desc: 'SHA-256 Audit: .png, .jpg, .webp', metric: '100% Verified' },
    { id: 'l1d', title: 'Worker 1D: Video Streams', port: ':5051', desc: 'SHA-256 Audit: .mp4, .mov, .mkv', metric: 'Partition D OK' },
    { id: 'l1e', title: 'Worker 1E: Audio Records', port: ':5051', desc: 'SHA-256 Audit: .mp3, .wav, .flac', metric: 'Partition E OK' },
    { id: 'l1f', title: 'Worker 1F: Binary Archives', port: ':5051', desc: 'SHA-256 Audit: .zip, .tar, .bin', metric: 'Partition F OK' },
  ].slice(0, Math.max(3, Math.min(6, l1CloneCount)));

  const l2Clones = [
    { id: 'l2a', title: 'Worker 2A: Source Code', port: ':5052', desc: 'Directory: /Source Code/', isFault: false, metric: layer2aState.metricText },
    { id: 'l2b', title: 'Worker 2B: Java & Merkle', port: ':5052', desc: 'Directory: /Java Files/ & Root Hash', isFault: layer2bState.isFault, metric: layer2bState.metricText },
    { id: 'l2c', title: 'Worker 2C: Digital Docs', port: ':5052', desc: 'Directory: /Digital Documents/', isFault: false, metric: layer2cState.metricText },
    { id: 'l2d', title: 'Worker 2D: Graphics & UI', port: ':5052', desc: 'Directory: /Images & Graphics/', isFault: false, metric: '512 assets indexed' },
    { id: 'l2e', title: 'Worker 2E: Video Media', port: ':5052', desc: 'Directory: /Video Media/', isFault: false, metric: '128 streams aligned' },
    { id: 'l2f', title: 'Worker 2F: Audio & Music', port: ':5052', desc: 'Directory: /Music & Audio/', isFault: false, metric: '256 tracks cached' },
    { id: 'l2g', title: 'Worker 2G: Data & SQL', port: ':5052', desc: 'Directory: /Data & SQL/', isFault: false, metric: '84 schemas mapped' },
    { id: 'l2h', title: 'Worker 2H: Archives', port: ':5052', desc: 'Directory: /Archives & Binaries/', isFault: false, metric: '42 archives linked' },
  ].slice(0, Math.max(4, Math.min(8, l2CloneCount)));

  const l3Clones = [
    { id: 'l3a', title: 'Worker 3A: Source Code.zip', port: ':5053', desc: 'Deflate: Source Code.zip', metric: '100% Sealed' },
    { id: 'l3b', title: 'Worker 3B: Java Files.zip', port: ':5053', desc: 'Deflate: Java Files.zip', metric: '100% Sealed' },
    { id: 'l3c', title: 'Worker 3C: Documents.zip', port: ':5053', desc: 'Deflate: Digital Documents.zip', metric: '100% Sealed' },
    { id: 'l3d', title: 'Worker 3D: Images.zip', port: ':5053', desc: 'Deflate: Images & Graphics.zip', metric: '100% Sealed' },
    { id: 'l3e', title: 'Worker 3E: Audio.zip', port: ':5053', desc: 'Deflate: Music & Audio.zip', metric: '100% Sealed' },
    { id: 'l3f', title: 'Worker 3F: Video.zip', port: ':5053', desc: 'Deflate: Video Media.zip', metric: '100% Sealed' },
    { id: 'l3g', title: 'Worker 3G: Data & SQL.zip', port: ':5053', desc: 'Deflate: Data Files.zip', metric: '100% Sealed' },
    { id: 'l3h', title: 'Worker 3H: Binaries.zip', port: ':5053', desc: 'Deflate: Binaries.zip', metric: '100% Sealed' },
    { id: 'l3i', title: 'Worker 3I: Master Bundle.zip', port: ':5053', desc: 'Deflate: Master Archive', metric: '100% Sealed' },
    { id: 'l3j', title: 'Worker 3J: Merkle Cert', port: ':5053', desc: 'SHA-256 Defense Certificate', metric: 'Root Verified' },
  ].slice(0, Math.max(5, Math.min(10, l3CloneCount)));

  const isL1Processing = layer1aState.isProcessing || layer1bState.isProcessing;
  const isL2Processing = layer2aState.isActive || layer2bState.isActive || layer2cState.isActive;

  // Offsets mapped to each layer's connector anchor array so Bézier wires stretch with cards!
  const l0Offset = [cardOffsets['l0'] || { x: 0, y: 0 }];
  const l1Offsets = l1Clones.map((c) => cardOffsets[c.id] || { x: 0, y: 0 });
  const l2Offsets = l2Clones.map((c) => cardOffsets[c.id] || { x: 0, y: 0 });
  const l3Offsets = l3Clones.map((c) => cardOffsets[c.id] || { x: 0, y: 0 });
  const l4Offset = [cardOffsets['l4'] || { x: 0, y: 0 }];

  return (
    <section className="rounded-xl border border-slate-800 infinite-canvas-grid p-4 sm:p-5 shadow-2xl relative overflow-hidden ring-1 ring-slate-900/50">
      {/* Global SVG Definitions for Fluid Gradients & Filters */}
      <FluidPipingDefs />

      {/* Infinite Canvas Header Chrome & Interactive Viewport Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-700/60 relative z-20">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Network className="text-indigo-400 w-5 h-5" />
            <h2 className="font-display font-bold text-xs sm:text-sm tracking-wide text-white uppercase">
              DISTRIBUTED PIPELINE TOPOLOGY
            </h2>
            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-indigo-300 text-[10px] font-mono font-semibold border border-indigo-500/30">
              5 LAYERS · DYNAMIC CLONES
            </span>
          </div>
          <span className="hidden md:inline-block w-px h-4 bg-slate-700" />
          <p className="text-[11px] font-mono text-slate-400 tracking-wider uppercase">
            L1 ({l1Clones.length} Clones) → L2 ({l2Clones.length} Clones) → L3 ({l3Clones.length} Clones) → L4 (Native Output)
          </p>
        </div>

        {/* Viewport Pan/Zoom & Orientation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Orientation Switcher Button */}
          <button
            onClick={toggleOrientation}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0D1424] hover:bg-[#1E293B] border border-slate-700 hover:border-indigo-500/50 text-[11px] font-mono text-slate-200 transition-all shadow active:scale-95"
            title="Toggle Pipeline Flow Orientation"
          >
            {orientation === 'horizontal' ? (
              <Columns className="text-indigo-400 w-4 h-4" />
            ) : (
              <Rows className="text-indigo-400 w-4 h-4" />
            )}
            <span>{orientation === 'horizontal' ? 'HORIZONTAL' : 'VERTICAL'}</span>
          </button>

          {/* Zoom In/Out & Reset HUD Controls */}
          <div className="flex items-center bg-[#090D16]/90 rounded border border-slate-700 p-0.5 text-[11px] font-mono shadow">
            <button
              onClick={handleZoomOut}
              className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleResetView}
              className="px-2 py-0.5 text-emerald-400 font-semibold hover:bg-slate-800 rounded flex items-center gap-1"
              title="Reset Zoom to 100% and Center Cards"
            >
              <RotateCcw className="w-3 h-3 text-slate-400" />
              <span>{Math.round(zoom * 100)}%</span>
            </button>
            <button
              onClick={handleZoomIn}
              className="p-1 hover:bg-slate-800 rounded text-slate-300 hover:text-white"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Canvas Drag indicator */}
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded bg-[#090D16]/80 border border-slate-800 text-[10px] font-mono text-slate-400">
            <Hand className="w-3.5 h-3.5 text-slate-400" />
            <span>Pan: {Math.round(pan.x)}, {Math.round(pan.y)}</span>
          </div>
        </div>
      </div>

      {/* Interactive Infinite Canvas Viewport */}
      <div
        ref={canvasViewportRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        className={`w-full overflow-hidden relative select-none rounded-lg border border-slate-800/80 bg-[#090D16]/70 min-h-[540px] transition-colors ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* World Transform Container */}
        <div
          className="origin-top-left p-6"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            width: orientation === 'horizontal' ? '1650px' : '100%',
          }}
        >
          {orientation === 'horizontal' ? (
            /* ============================================================== */
            /* HORIZONTAL 5-LAYER PIPELINE FLOW (Left-to-Right DAG)            */
            /* ============================================================== */
            <div className="grid grid-cols-[200px_90px_220px_110px_220px_110px_220px_90px_210px] items-center relative py-4">
              
              {/* LAYER 0: CLIENT UPLOAD INGESTION CARD */}
              <div
                className="flex flex-col items-center justify-center no-pan h-[460px]"
                style={{
                  transform: `translate(${cardOffsets['l0']?.x || 0}px, ${cardOffsets['l0']?.y || 0}px)`,
                  transition: draggingCardId === 'l0' ? 'none' : 'transform 0.15s ease-out',
                }}
              >
                <div
                  onMouseDown={(e) => handleCardDragStart(e, 'l0')}
                  className="mb-2 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center justify-between w-full px-1 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span>LAYER 0 · SOURCE</span>
                  </div>
                  <button
                    onMouseDown={(e) => handleCardDragStart(e, 'l0')}
                    className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-indigo-400 p-0.5"
                    title="Hold to drag card"
                    type="button"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div
                  onMouseDown={(e) => handleCardDragStart(e, 'l0')}
                  className={`w-full bg-[#111827] rounded-xl border p-3 flex flex-col justify-between transition-all duration-300 shadow-xl min-h-[170px] relative cursor-grab active:cursor-grabbing ${
                    draggingCardId === 'l0' ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.5)]' : ''
                  } ${
                    layer0State.isProcessing || layer0State.isBuffered
                      ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                      : 'border-slate-700/80'
                  }`}
                >
                  {/* Dynamic Output Connection Pin */}
                  <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.8)] pointer-events-none z-20" />

                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[9px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">SOURCE</span>
                      <h3 className="font-display font-bold text-xs text-white">Client ZIP Upload</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      {(layer0Complete || layer0State.isBuffered) && <AnimatedCheckmark size={16} />}
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-slate-700 text-indigo-300 font-semibold shadow-inner">
                        :5050
                      </span>
                    </div>
                  </div>
                  <div className="my-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                        layer0State.isProcessing
                          ? 'bg-emerald-950/40 border border-emerald-500/30 text-emerald-400'
                          : layer0State.isBuffered
                          ? 'bg-indigo-950/40 border border-indigo-500/30 text-indigo-300'
                          : 'bg-black/60 border border-slate-700 text-slate-300'
                      }`}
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
                      {layer0State.statusText}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">Multi-format sniffer &amp; cache</p>
                  </div>
                  <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between font-mono text-[10px]">
                    <span className="text-slate-400">CHUNKS</span>
                    <span className="text-slate-200 font-medium">{layer0State.metricText}</span>
                  </div>
                </div>
              </div>

              {/* CONNECTOR 0 -> 1: DYNAMIC BÉZIER FLUID PIPING MESH */}
              <div className="h-[460px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={1}
                  targetCount={l1Clones.length}
                  width={90}
                  height={460}
                  progressPercent={channel01Progress}
                  isActive={channel01Active}
                  isCompleted={layer4Complete}
                  channelLabel="PASS TO L1"
                  sourceOffsets={l0Offset}
                  targetOffsets={l1Offsets}
                />
              </div>

              {/* LAYER 1: FORMAT ALIGNMENT & CACHING (3 to 6 Clones) */}
              <div className="flex flex-col items-center no-pan h-[460px] justify-between">
                <div className="mb-1 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1 w-full justify-between px-1">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span>L1 · ALIGNMENT ({l1Clones.length} Clones)</span>
                  </div>
                </div>
                <div className="w-full flex-1 flex flex-col justify-between py-1.5">
                  {l1Clones.map((clone) => {
                    const offset = cardOffsets[clone.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={clone.id}
                        onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === clone.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`w-full bg-[#111827] rounded-lg border p-2 flex flex-col justify-between transition-all duration-300 shadow-md relative cursor-grab active:cursor-grabbing ${
                          draggingCardId === clone.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        } ${
                          channel01Active && channel01Progress >= 80
                            ? 'layer-startup-glow layer-glow-violet'
                            : isL1Processing
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-slate-700/80'
                        }`}
                      >
                        {/* Dynamic Connection Pins */}
                        <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-indigo-400 shadow-[0_0_6px_rgba(99,102,241,0.8)] pointer-events-none z-20" />
                        <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-purple-400 shadow-[0_0_6px_rgba(168,85,247,0.8)] pointer-events-none z-20" />

                        <div className="flex items-center justify-between">
                          <h4 className="font-display font-semibold text-[11px] text-white truncate">{clone.title}</h4>
                          <div className="flex items-center gap-1">
                            {layer1Complete && <AnimatedCheckmark size={13} />}
                            <span className="text-[8px] font-mono text-indigo-300">{clone.port}</span>
                            <button
                              onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                              className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5 ml-1"
                              title="Hold to drag card"
                              type="button"
                            >
                              <GripVertical className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[9px] text-slate-400 truncate">{clone.desc}</p>
                        <div className="pt-1 border-t border-slate-700/60 flex items-center justify-between font-mono text-[9px]">
                          <span className="text-slate-500">STATUS</span>
                          <span className="text-slate-300">{clone.metric}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CONNECTOR 1 -> 2: DYNAMIC CROSS-MESH */}
              <div className="h-[460px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l1Clones.length}
                  targetCount={l2Clones.length}
                  width={110}
                  height={460}
                  progressPercent={channel12Progress}
                  isActive={channel12Active}
                  isCompleted={layer4Complete}
                  isFault={channel12Fault}
                  faultTargetIndex={1}
                  channelLabel={`CROSS-MESH (${l1Clones.length}×${l2Clones.length})`}
                  sourceOffsets={l1Offsets}
                  targetOffsets={l2Offsets}
                />
              </div>

              {/* LAYER 2: CATEGORIZED FOLDER STRUCTURING (4 to 8 Clones) */}
              <div className="flex flex-col items-center no-pan h-[460px] justify-between">
                <div className="mb-1 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1 w-full justify-between px-1">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span>L2 · FOLDERS ({l2Clones.length} Clones)</span>
                  </div>
                </div>
                <div className="w-full flex-1 flex flex-col justify-between py-1.5">
                  {l2Clones.map((clone) => {
                    const offset = cardOffsets[clone.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={clone.id}
                        onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === clone.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`w-full bg-[#111827] rounded-lg border p-1.5 flex flex-col justify-between transition-all duration-300 shadow-md relative cursor-grab active:cursor-grabbing ${
                          draggingCardId === clone.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        } ${
                          clone.isFault
                            ? 'border-rose-500 bg-rose-950/30 ring-1 ring-rose-500/50'
                            : channel12Active && channel12Progress >= 80
                            ? 'layer-startup-glow layer-glow-blue'
                            : isL2Processing
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-slate-700/80'
                        }`}
                      >
                        {/* Dynamic Connection Pins */}
                        <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-purple-400 shadow-[0_0_6px_rgba(168,85,247,0.8)] pointer-events-none z-20" />
                        <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)] pointer-events-none z-20" />

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 truncate">
                            <span className={`w-1.5 h-1.5 rounded-full ${clone.isFault ? 'bg-rose-500' : isL2Processing ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                            <h4 className="font-display font-semibold text-[10px] text-white truncate">{clone.title}</h4>
                          </div>
                          <div className="flex items-center gap-1">
                            {!clone.isFault && layer2Complete && <AnimatedCheckmark size={12} />}
                            <span className="text-[8px] font-mono text-slate-400">{clone.port}</span>
                            <button
                              onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                              className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5 ml-1"
                              title="Hold to drag card"
                              type="button"
                            >
                              <GripVertical className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[8px] text-slate-400 truncate">{clone.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CONNECTOR 2 -> 3: DYNAMIC CROSS-MESH */}
              <div className="h-[460px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l2Clones.length}
                  targetCount={l3Clones.length}
                  width={110}
                  height={460}
                  progressPercent={channel23Progress}
                  isActive={channel23Active}
                  isCompleted={layer4Complete}
                  isFault={channel23Fault}
                  channelLabel={`COMPRESS (${l2Clones.length}×${l3Clones.length})`}
                  sourceOffsets={l2Offsets}
                  targetOffsets={l3Offsets}
                />
              </div>

              {/* LAYER 3: CATEGORICAL PARALLEL ZIP PACKAGING (5 to 10 Clones) */}
              <div className="flex flex-col items-center no-pan h-[460px] justify-between">
                <div className="mb-1 font-mono text-[10px] text-indigo-300 font-bold tracking-wider uppercase flex items-center gap-1 w-full justify-between px-1">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span>L3 · ZIP ENGINE ({l3Clones.length} Clones)</span>
                  </div>
                </div>
                <div className="w-full flex-1 flex flex-col justify-between py-1.5">
                  {l3Clones.map((clone) => {
                    const offset = cardOffsets[clone.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={clone.id}
                        onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === clone.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`w-full bg-[#111827] rounded-lg border p-1.5 flex flex-col justify-between transition-all duration-300 shadow-md relative cursor-grab active:cursor-grabbing ${
                          draggingCardId === clone.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        } ${
                          channel23Active && channel23Progress >= 80
                            ? 'layer-startup-glow layer-glow-emerald'
                            : layer3State.isSealed
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-slate-700/80'
                        }`}
                      >
                        {/* Dynamic Connection Pins */}
                        <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)] pointer-events-none z-20" />
                        <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-slate-900 border border-teal-400 shadow-[0_0_6px_rgba(45,212,191,0.8)] pointer-events-none z-20" />

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 truncate">
                            <FolderArchive className="w-3 h-3 text-amber-400 shrink-0" />
                            <h4 className="font-display font-semibold text-[10px] text-white truncate">{clone.title}</h4>
                          </div>
                          <div className="flex items-center gap-1">
                            {layer3Complete && <AnimatedCheckmark size={12} />}
                            <span className="text-[8px] font-mono text-emerald-400">{clone.port}</span>
                            <button
                              onMouseDown={(e) => handleCardDragStart(e, clone.id)}
                              className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5 ml-1"
                              title="Hold to drag card"
                              type="button"
                            >
                              <GripVertical className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[8px] font-mono pt-1 text-slate-400">
                          <span>DEFLATE</span>
                          <span className="text-slate-200">{layer3State.isSealed ? '100% Sealed' : 'Standby'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CONNECTOR 3 -> 4: CONVERGENCE CONDUIT */}
              <div className="h-[460px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l3Clones.length}
                  targetCount={1}
                  width={90}
                  height={460}
                  progressPercent={channel34Progress ?? (channel34Active ? 100 : 0)}
                  isActive={channel34Active}
                  isCompleted={layer4Complete}
                  channelLabel="CONVERGE TO L4"
                  sourceOffsets={l3Offsets}
                  targetOffsets={l4Offset}
                />
              </div>

              {/* LAYER 4: PC NATIVE OUTPUT & FILE EXPLORER INTEGRATION */}
              <div
                className="flex flex-col items-center justify-center no-pan h-[460px]"
                style={{
                  transform: `translate(${cardOffsets['l4']?.x || 0}px, ${cardOffsets['l4']?.y || 0}px)`,
                  transition: draggingCardId === 'l4' ? 'none' : 'transform 0.15s ease-out',
                }}
              >
                <div
                  onMouseDown={(e) => handleCardDragStart(e, 'l4')}
                  className="mb-2 font-mono text-[10px] text-emerald-400 font-bold tracking-wider uppercase flex items-center justify-between w-full px-1 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>LAYER 4 · PC OUTPUT</span>
                  </div>
                  <button
                    onMouseDown={(e) => handleCardDragStart(e, 'l4')}
                    className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-emerald-400 p-0.5"
                    title="Hold to drag card"
                    type="button"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div
                  onMouseDown={(e) => handleCardDragStart(e, 'l4')}
                  className={`w-full bg-[#111827] rounded-xl border p-3 flex flex-col justify-between transition-all duration-300 shadow-xl min-h-[190px] relative cursor-grab active:cursor-grabbing ${
                    draggingCardId === 'l4' ? 'z-30 ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]' : ''
                  } ${
                    exportState === 'READY_SHOW_OUTPUT'
                      ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/20'
                      : exportState === 'CACHE_WAITING'
                      ? 'border-amber-500/80 ring-1 ring-amber-500/30'
                      : 'border-slate-700/80'
                  }`}
                >
                  {/* Dynamic Input Connection Pin */}
                  <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)] pointer-events-none z-20" />
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[9px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">DELIVERABLE</span>
                      <h3 className="font-display font-bold text-xs text-white">Native PC Export</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      {exportState === 'READY_SHOW_OUTPUT' && <AnimatedCheckmark size={16} />}
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-slate-700 text-emerald-400 font-semibold">
                        OS DISK
                      </span>
                    </div>
                  </div>

                  {/* Packaging Mode Selector */}
                  <div className="my-2 p-1.5 bg-slate-900/90 rounded-lg border border-slate-700/80">
                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 mb-1">
                      <span>PACKAGING MODE</span>
                      <span className="text-emerald-400 font-bold">
                        {outputMode === 'SEPARATE_ZIPS' ? 'DISCRETE' : 'SINGLE'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 bg-black/60 p-0.5 rounded border border-slate-800">
                      <button
                        type="button"
                        onClick={() => onOutputModeChange?.('SEPARATE_ZIPS')}
                        className={`flex items-center justify-center gap-1 py-1 px-1 rounded text-[9px] font-mono font-medium transition-all ${
                          outputMode === 'SEPARATE_ZIPS'
                            ? 'bg-blue-600 text-white shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Discrete Category ZIPs"
                      >
                        <Package className="w-3 h-3" />
                        <span>Separate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOutputModeChange?.('SINGLE_ZIP')}
                        className={`flex items-center justify-center gap-1 py-1 px-1 rounded text-[9px] font-mono font-medium transition-all ${
                          outputMode === 'SINGLE_ZIP'
                            ? 'bg-indigo-600 text-white shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title="Single Master OUTPUT.zip"
                      >
                        <FolderTree className="w-3 h-3" />
                        <span>Single ZIP</span>
                      </button>
                    </div>
                    <p className="text-[8.5px] font-mono text-slate-400 mt-1 leading-tight truncate" title={
                      outputMode === 'SEPARATE_ZIPS'
                        ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
                        : 'Single OUTPUT.zip with Organized Subfolders'
                    }>
                      {outputMode === 'SEPARATE_ZIPS'
                        ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
                        : 'Single OUTPUT.zip with Organized Subfolders'}
                    </p>
                  </div>

                  <div className="my-2">
                    {exportState === 'CACHE_WAITING' ? (
                      <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-950/40 border border-amber-500/30 text-amber-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" /> CACHE WAITING
                        </span>
                        <p className="text-[10px] text-slate-300">Choose destination directory to export category ZIPs:</p>
                        <button
                          onClick={onSelectExportDirectory}
                          className="w-full py-1.5 px-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-mono text-[10px] font-semibold transition-all shadow flex items-center justify-center gap-1.5"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Select Directory Location</span>
                        </button>
                      </div>
                    ) : exportState === 'READY_SHOW_OUTPUT' ? (
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> READY
                        </span>
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[9px] text-slate-400 truncate flex-1" title={exportDirectory || ''}>
                            Dest: <span className="text-slate-200">{exportDirectory || 'Exports/'}</span>
                          </p>
                          <button
                            onClick={onSelectExportDirectory}
                            className="text-[9px] text-indigo-400 hover:text-indigo-300 underline font-mono shrink-0 ml-1"
                            title="Change directory location"
                          >
                            Change
                          </button>
                        </div>
                        <button
                          onClick={onShowOutputInExplorer}
                          className="w-full py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg font-mono text-[11px] font-bold transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center justify-center gap-1.5 active:scale-95"
                        >
                          <Folder className="w-4 h-4" />
                          <span>Show Output in Explorer</span>
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" /> {exportDirectory ? 'Shared Location Set' : 'Awaiting Pipeline'}
                          </span>
                          {exportDirectory && (
                            <button
                              onClick={onSelectExportDirectory}
                              className="text-[9px] text-indigo-400 hover:text-indigo-300 underline font-mono"
                              title="Change shared export directory"
                            >
                              Change
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-tight truncate" title={exportDirectory || ''}>
                          {exportDirectory ? `Auto-export: ${exportDirectory}` : 'Zipped archives will export to native PC storage'}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5 border-t border-slate-700/70 flex items-center justify-between font-mono text-[9px]">
                    <span className="text-slate-400">EXPLORER</span>
                    <span className="text-slate-200 font-medium">
                      {exportState === 'READY_SHOW_OUTPUT' ? 'EXPORTED' : 'STANDBY'}
                    </span>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            /* ============================================================== */
            /* VERTICAL PIPELINE FLOW (Top-to-Bottom Waterfall DAG)           */
            /* ============================================================== */
            <div className="flex flex-col items-center gap-4 py-4 max-w-4xl mx-auto">
              
              {/* STAGE 0 */}
              <div
                onMouseDown={(e) => handleCardDragStart(e, 'l0')}
                style={{
                  transform: `translate(${cardOffsets['l0']?.x || 0}px, ${cardOffsets['l0']?.y || 0}px)`,
                  transition: draggingCardId === 'l0' ? 'none' : 'transform 0.15s ease-out',
                }}
                className={`w-full max-w-md bg-[#111827] rounded-xl border border-slate-700 p-3 no-pan shadow-xl cursor-grab active:cursor-grabbing ${
                  draggingCardId === 'l0' ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_20px_rgba(99,102,241,0.5)]' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-indigo-400 font-bold">STAGE 0 · SOURCE INGESTION</span>
                  <div className="flex items-center gap-1">
                    {(layer0Complete || layer0State.isBuffered) && <AnimatedCheckmark size={16} />}
                    <span className="text-[9px] font-mono text-slate-400">:5050</span>
                    <button
                      onMouseDown={(e) => handleCardDragStart(e, 'l0')}
                      className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5 ml-1"
                      type="button"
                    >
                      <GripVertical className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-200 font-semibold mt-1">Client Upload Archive</p>
                <div className="flex justify-between text-[10px] font-mono text-slate-400 pt-1">
                  <span>CHUNKS:</span>
                  <span className="text-white">{layer0State.metricText}</span>
                </div>
              </div>

              {/* VERTICAL CONNECTOR 0 -> 1 */}
              <div className="w-full max-w-md h-[90px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={1}
                  targetCount={l1Clones.length}
                  width={380}
                  height={90}
                  progressPercent={channel01Progress}
                  isActive={channel01Active}
                  isCompleted={layer4Complete}
                  channelLabel="PASS TO L1"
                  orientation="vertical"
                  sourceOffsets={l0Offset}
                  targetOffsets={l1Offsets}
                />
              </div>

              {/* STAGE 1 */}
              <div className="w-full max-w-md bg-[#111827] rounded-xl border border-slate-700 p-3 no-pan shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-indigo-400 font-bold">
                    STAGE 1 · FORMAT ALIGNMENT ({l1Clones.length} Clones)
                  </span>
                  {layer1Complete && <AnimatedCheckmark size={16} />}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
                  {l1Clones.map((c) => {
                    const offset = cardOffsets[c.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={c.id}
                        onMouseDown={(e) => handleCardDragStart(e, c.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === c.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`p-1.5 rounded bg-black/40 border border-slate-800 text-[9px] font-mono flex flex-col justify-between cursor-grab active:cursor-grabbing ${
                          draggingCardId === c.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-slate-200 font-semibold block truncate">{c.title}</span>
                          <button
                            onMouseDown={(e) => handleCardDragStart(e, c.id)}
                            className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5"
                            type="button"
                          >
                            <GripVertical className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <span className="text-slate-400">{c.metric}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* VERTICAL CONNECTOR 1 -> 2 */}
              <div className="w-full max-w-md h-[100px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l1Clones.length}
                  targetCount={l2Clones.length}
                  width={380}
                  height={100}
                  progressPercent={channel12Progress}
                  isActive={channel12Active}
                  isCompleted={layer4Complete}
                  isFault={channel12Fault}
                  channelLabel="CROSS-MESH"
                  orientation="vertical"
                  sourceOffsets={l1Offsets}
                  targetOffsets={l2Offsets}
                />
              </div>

              {/* STAGE 2 */}
              <div className="w-full max-w-md bg-[#111827] rounded-xl border border-slate-700 p-3 no-pan shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-indigo-400 font-bold">
                    STAGE 2 · CATEGORIZED FOLDERS ({l2Clones.length} Clones)
                  </span>
                  {layer2Complete && <AnimatedCheckmark size={16} />}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-2">
                  {l2Clones.map((c) => {
                    const offset = cardOffsets[c.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={c.id}
                        onMouseDown={(e) => handleCardDragStart(e, c.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === c.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`p-1.5 rounded bg-black/40 border border-slate-800 text-[9px] font-mono flex flex-col justify-between cursor-grab active:cursor-grabbing ${
                          draggingCardId === c.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-slate-200 font-semibold block truncate">{c.title}</span>
                          <button
                            onMouseDown={(e) => handleCardDragStart(e, c.id)}
                            className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5"
                            type="button"
                          >
                            <GripVertical className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <span className="text-slate-400 truncate">{c.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* VERTICAL CONNECTOR 2 -> 3 */}
              <div className="w-full max-w-md h-[100px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l2Clones.length}
                  targetCount={l3Clones.length}
                  width={380}
                  height={100}
                  progressPercent={channel23Progress}
                  isActive={channel23Active}
                  isCompleted={layer4Complete}
                  isFault={channel23Fault}
                  channelLabel="COMPRESS"
                  orientation="vertical"
                  sourceOffsets={l2Offsets}
                  targetOffsets={l3Offsets}
                />
              </div>

              {/* STAGE 3 */}
              <div className="w-full max-w-md bg-[#111827] rounded-xl border border-slate-700 p-3 no-pan shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-indigo-400 font-bold">
                    STAGE 3 · CATEGORICAL ZIP ENGINE ({l3Clones.length} Clones)
                  </span>
                  {layer3Complete && <AnimatedCheckmark size={16} />}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 mt-2">
                  {l3Clones.map((c) => {
                    const offset = cardOffsets[c.id] || { x: 0, y: 0 };
                    return (
                      <div
                        key={c.id}
                        onMouseDown={(e) => handleCardDragStart(e, c.id)}
                        style={{
                          transform: `translate(${offset.x}px, ${offset.y}px)`,
                          transition: draggingCardId === c.id ? 'none' : 'transform 0.15s ease-out',
                        }}
                        className={`p-1 rounded bg-black/40 border border-slate-800 text-[8px] font-mono text-center flex flex-col justify-between cursor-grab active:cursor-grabbing ${
                          draggingCardId === c.id ? 'z-30 ring-2 ring-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-amber-400 block truncate">{c.title.replace('Worker 3', '')}</span>
                          <button
                            onMouseDown={(e) => handleCardDragStart(e, c.id)}
                            className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5"
                            type="button"
                          >
                            <GripVertical className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <span className="text-slate-400">{layer3State.isSealed ? 'ZIP OK' : 'Wait'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* VERTICAL CONNECTOR 3 -> 4 */}
              <div className="w-full max-w-md h-[90px] relative flex items-center justify-center">
                <DynamicBezierMesh
                  sourceCount={l3Clones.length}
                  targetCount={1}
                  width={380}
                  height={90}
                  progressPercent={channel34Progress ?? (channel34Active ? 100 : 0)}
                  isActive={channel34Active}
                  isCompleted={layer4Complete}
                  channelLabel="CONVERGE"
                  orientation="vertical"
                  sourceOffsets={l3Offsets}
                  targetOffsets={l4Offset}
                />
              </div>

              {/* STAGE 4: PC OUTPUT */}
              <div
                onMouseDown={(e) => handleCardDragStart(e, 'l4')}
                style={{
                  transform: `translate(${cardOffsets['l4']?.x || 0}px, ${cardOffsets['l4']?.y || 0}px)`,
                  transition: draggingCardId === 'l4' ? 'none' : 'transform 0.15s ease-out',
                }}
                className={`w-full max-w-md bg-[#111827] rounded-xl border border-slate-700 p-4 no-pan shadow-xl text-center cursor-grab active:cursor-grabbing ${
                  draggingCardId === 'l4' ? 'z-30 ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold block">STAGE 4 · NATIVE OS EXPORT</span>
                  <button
                    onMouseDown={(e) => handleCardDragStart(e, 'l4')}
                    className="drag-handle-btn cursor-grab active:cursor-grabbing text-slate-500 hover:text-white p-0.5"
                    type="button"
                  >
                    <GripVertical className="w-3 h-3" />
                  </button>
                </div>

                {/* Packaging Mode Selector */}
                <div className="my-2 p-2 bg-slate-900/80 rounded-lg border border-slate-700/80 text-left">
                  <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 mb-1">
                    <span>PACKAGING MODE</span>
                    <span className="text-emerald-400 font-bold">
                      {outputMode === 'SEPARATE_ZIPS' ? 'DISCRETE' : 'SINGLE'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-black/50 p-0.5 rounded border border-slate-800">
                    <button
                      type="button"
                      onClick={() => onOutputModeChange?.('SEPARATE_ZIPS')}
                      className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded text-[10px] font-mono font-medium transition-all ${
                        outputMode === 'SEPARATE_ZIPS'
                          ? 'bg-blue-600 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Discrete Category ZIPs"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Separate ZIPs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOutputModeChange?.('SINGLE_ZIP')}
                      className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded text-[10px] font-mono font-medium transition-all ${
                        outputMode === 'SINGLE_ZIP'
                          ? 'bg-indigo-600 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Single Master OUTPUT.zip"
                    >
                      <FolderTree className="w-3.5 h-3.5" />
                      <span>Single ZIP (Folders)</span>
                    </button>
                  </div>
                  <p className="text-[9px] font-mono text-slate-400 mt-1.5 leading-tight truncate" title={
                    outputMode === 'SEPARATE_ZIPS'
                      ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
                      : 'Single OUTPUT.zip with Organized Subfolders'
                  }>
                    {outputMode === 'SEPARATE_ZIPS'
                      ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
                      : 'Single OUTPUT.zip with Organized Subfolders'}
                  </p>
                </div>
                {exportState === 'READY_SHOW_OUTPUT' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className="truncate max-w-[220px]" title={exportDirectory || ''}>
                        Dest: <span className="text-slate-200">{exportDirectory || 'Exports/'}</span>
                      </span>
                      <button
                        onClick={onSelectExportDirectory}
                        className="text-indigo-400 hover:text-indigo-300 underline shrink-0 text-[10px]"
                        title="Change directory location"
                      >
                        Change
                      </button>
                    </div>
                    <button
                      onClick={onShowOutputInExplorer}
                      className="w-full py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-mono font-bold text-xs transition-all shadow flex items-center justify-center gap-2"
                    >
                      <Folder className="w-4 h-4" />
                      <span>Show Output in Explorer</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {exportDirectory && (
                      <p className="text-[10px] font-mono text-slate-400 truncate" title={exportDirectory}>
                        Shared: <span className="text-slate-300">{exportDirectory}</span>
                      </p>
                    )}
                    <button
                      onClick={onSelectExportDirectory}
                      className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-mono font-semibold text-xs transition-all shadow flex items-center justify-center gap-1.5"
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>{exportDirectory ? 'Change Shared Location' : 'Select Directory Location'}</span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      </div>
    </section>
  );
};
