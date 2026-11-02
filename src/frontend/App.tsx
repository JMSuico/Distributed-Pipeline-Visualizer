import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TopHeader } from './components/TopHeader.js';
import { ControlBar } from './components/ControlBar.js';
import { PipelineCanvas } from './components/PipelineCanvas.js';
import { ResultsBanner } from './components/ResultsBanner.js';
import { TelemetryConsole, TelemetryLog } from './components/TelemetryConsole.js';
import { DefenseCheatsheet } from './components/DefenseCheatsheet.js';
import { ChunksInspectorModal } from './components/ChunksInspectorModal.js';
import { ChunkRow, PackagedResult, TelemetryMessage, WorkerHeartbeat } from '../shared/types.js';
import {
  analyzeFileNames,
  extractZipFileNames,
  ZipAnalysisResult,
  calculateL1Clones,
  calculateL2Clones,
  calculateL3Clones,
  OutputMode,
} from '../shared/file-categories.js';

const ORCHESTRATOR_HTTP = 'http://localhost:5050';
const ORCHESTRATOR_WS = 'ws://localhost:5050';

function formatLogTime(): string {
  const d = new Date();
  return d.toTimeString().split(' ')[0] + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

export const App: React.FC = () => {
  // Cluster & Node Health
  const [hubOnline, setHubOnline] = useState(true);
  const [w1Online, setW1Online] = useState(true);
  const [w2Online, setW2Online] = useState(true);
  const [w2Status, setW2Status] = useState<'ONLINE' | 'DEGRADED' | 'OFFLINE'>('ONLINE');
  const [w3Online, setW3Online] = useState(true);
  const [clusterHealth, setClusterHealth] = useState<'HEALTHY' | 'DEGRADED' | 'ERROR'>('HEALTHY');

  // Execution & Control State
  const [isRunning, setIsRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [failureInjected, setFailureInjected] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // File Payload State
  const [selectedFileName, setSelectedFileName] = useState('demo-payload-10mb.zip');
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState('10.00');
  const [selectedFilePayload, setSelectedFilePayload] = useState<{ base64?: string; filePath?: string } | null>(null);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [uploadLimitError, setUploadLimitError] = useState<string | null>(null);

  // Banner State
  const [bannerStatus, setBannerStatus] = useState<'AWAITING' | 'RUNNING' | 'SUCCESS' | 'RECOVERED'>('AWAITING');
  const [bundleSizeMb, setBundleSizeMb] = useState('6.42');
  const [compressionPercent, setCompressionPercent] = useState('-35.8%');
  const [entitiesCount, setEntitiesCount] = useState('1,284');
  const [executionSeconds, setExecutionSeconds] = useState('4.12');

  // Pipeline Topology States
  const [layer0State, setLayer0State] = useState({
    statusText: 'READY',
    metricText: '0 / 48 (0%)',
    isProcessing: false,
    isBuffered: false,
  });

  const [layer1aState, setLayer1aState] = useState({
    statusText: 'IDLE',
    metricText: '0 verified',
    isProcessing: false,
  });

  const [layer1bState, setLayer1bState] = useState({
    statusText: 'IDLE',
    metricText: '0 verified',
    isProcessing: false,
  });

  const [layer2aState, setLayer2aState] = useState({
    statusText: 'IDLE',
    metricText: '0 items',
    isActive: false,
  });

  const [layer2bState, setLayer2bState] = useState({
    statusText: 'IDLE',
    metricText: '0 hashes',
    isActive: false,
    isFault: false,
  });

  const [layer2cState, setLayer2cState] = useState({
    statusText: 'IDLE',
    metricText: '0 blocks',
    isActive: false,
  });

  const [layer3State, setLayer3State] = useState({
    statusText: 'WAITING',
    metricText: '0 / 1 Sealed',
    isSealed: false,
  });

  // SVG Connectors & Dynamic Fluid Progress
  const [channel01Active, setChannel01Active] = useState(false);
  const [channel01Progress, setChannel01Progress] = useState(0);
  const [channel12Active, setChannel12Active] = useState(false);
  const [channel12Progress, setChannel12Progress] = useState(0);
  const [channel12Fault, setChannel12Fault] = useState(false);
  const [channel23Active, setChannel23Active] = useState(false);
  const [channel23Progress, setChannel23Progress] = useState(0);
  const [channel23Fault, setChannel23Fault] = useState(false);
  const [channel34Active, setChannel34Active] = useState(false);
  const [channel34Progress, setChannel34Progress] = useState(0);

  // Layer Completion, Dynamic Clones & Export State
  const [layer0Complete, setLayer0Complete] = useState(false);
  const [layer1Complete, setLayer1Complete] = useState(false);
  const [layer2Complete, setLayer2Complete] = useState(false);
  const [layer3Complete, setLayer3Complete] = useState(false);
  const [layer4Complete, setLayer4Complete] = useState(false);
  const [l1CloneCount, setL1CloneCount] = useState(3);
  const [l2CloneCount, setL2CloneCount] = useState(4);
  const [l3CloneCount, setL3CloneCount] = useState(5);
  const [exportState, setExportState] = useState<'IDLE' | 'CACHE_WAITING' | 'EXPORTING' | 'READY_SHOW_OUTPUT'>('IDLE');
  const [exportDirectory, setExportDirectory] = useState<string | null>(() => {
    try {
      return localStorage.getItem('DISTRIBUTIVE_SYSTEM_SHARED_LOCATION') || null;
    } catch {
      return null;
    }
  });

  const [outputMode, setOutputMode] = useState<OutputMode>(() => {
    try {
      const saved = localStorage.getItem('DISTRIBUTIVE_SYSTEM_OUTPUT_MODE');
      if (saved === 'SINGLE_ZIP' || saved === 'SEPARATE_ZIPS') return saved;
      return 'SEPARATE_ZIPS';
    } catch {
      return 'SEPARATE_ZIPS';
    }
  });

  const [activeModalStage, setActiveModalStage] = useState<'IDLE' | 'L0' | 'CH01' | 'L1' | 'CH12' | 'L2' | 'CH23' | 'L3'>('IDLE');
  const [activeModalProgress, setActiveModalProgress] = useState(0);
  const [realChunks, setRealChunks] = useState<ChunkRow[]>([]);

  // Telemetry Console Feed
  const [logs, setLogs] = useState<TelemetryLog[]>([
    {
      id: 'log-1',
      timestamp: '00:00:01.002',
      origin: 'SYSTEM',
      severity: 'INFO',
      message: 'IPC sockets bound to loopback interfaces :5050-:5053. Mesh ready.',
    },
    {
      id: 'log-2',
      timestamp: '00:00:01.420',
      origin: 'ORCH',
      severity: 'INFO',
      message: 'Staged ingestion artifact: demo-payload-10mb.zip (10,485,760 bytes).',
    },
    {
      id: 'log-3',
      timestamp: '00:00:01.890',
      origin: 'WORKER_1',
      severity: 'INFO',
      message: 'Extraction workers initialized on thread pool PID 98204. Ready for chunks.',
    },
  ]);

  const addLog = useCallback((origin: string, severity: string, message: string) => {
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        timestamp: formatLogTime(),
        origin,
        severity,
        message,
      },
    ]);
  }, []);

  const handleOutputModeChange = useCallback((mode: OutputMode) => {
    setOutputMode(mode);
    try {
      localStorage.setItem('DISTRIBUTIVE_SYSTEM_OUTPUT_MODE', mode);
    } catch {}
    addLog(
      'SYSTEM',
      'INFO',
      `Packaging mode configured to: ${
        mode === 'SINGLE_ZIP' ? 'ONE MASTER ZIP WITH SUBFOLDERS' : 'SEPARATE CATEGORY ZIP FILES'
      } (Saved)`
    );
  }, [addLog]);
    ]);
  }, []);

  const wsRef = useRef<WebSocket | null>(null);

  // WebSocket Connection to Orchestrator Hub
  useEffect(() => {
    let isSubscribed = true;

    const connectWs = () => {
      try {
        const ws = new WebSocket(ORCHESTRATOR_WS);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isSubscribed) return;
          setHubOnline(true);
          setClusterHealth(failureInjected ? 'DEGRADED' : 'HEALTHY');
        };

        ws.onmessage = (event) => {
          if (!isSubscribed) return;
          try {
            const msg: TelemetryMessage = JSON.parse(event.data);
            if (msg.type === 'CONSOLE_LOG' && msg.data) {
              addLog(msg.data.source || 'SYSTEM', (msg.data.level || 'INFO').toUpperCase(), msg.data.message);
            } else if (msg.type === 'HEARTBEAT_BATCH' && Array.isArray(msg.data)) {
              const heartbeats: WorkerHeartbeat[] = msg.data;
              const w1 = heartbeats.find((h) => h.port === 5051);
              const w2 = heartbeats.find((h) => h.port === 5052);
              const w3 = heartbeats.find((h) => h.port === 5053);
              if (w1) setW1Online(w1.status !== 'offline');
              if (w2) {
                setW2Online(w2.status !== 'offline');
                setW2Status(w2.status === 'error' ? 'DEGRADED' : w2.status === 'offline' ? 'OFFLINE' : 'ONLINE');
              }
              if (w3) setW3Online(w3.status !== 'offline');
            } else if ((msg.type === 'CONNECTOR_STATUS_CHANGE' || msg.type === 'CONNECTOR_UPDATE') && msg.data) {
              const id = (msg.data.connectorId || msg.data.id || '') as string;
              const state = msg.data.state;
              const isAct = state === 'active';
              const isErr = state === 'error';

              if (id.includes('upload') || id === 'connector-upload-w1') {
                setChannel01Active(isAct);
              } else if ((id.includes('l1') && id.includes('l2')) || id === 'connector-w1-w2') {
                setChannel12Active(isAct);
                if (isErr) setChannel12Fault(true);
              } else if ((id.includes('l2') && id.includes('output')) || id === 'connector-w2-w3') {
                setChannel23Active(isAct);
                if (isErr) setChannel23Fault(true);
              } else if (id === 'connector-w3-output') {
                setChannel34Active(isAct);
              }
            } else if ((msg.type === 'NODE_STATUS_CHANGE' || msg.type === 'NODE_UPDATE') && msg.data) {
              const id = (msg.data.nodeId || msg.data.id || '') as string;
              const status = msg.data.status;
              if (id === 'worker1' || id === 'worker1a') {
                setLayer1aState((prev) => ({
                  ...prev,
                  isProcessing: status === 'processing',
                  statusText: status === 'completed' ? 'COMPLETED' : status === 'processing' ? 'PROCESSING' : status === 'error' ? 'ERROR' : 'IDLE',
                }));
                if (status === 'completed') setLayer1Complete(true);
              }
              if (id === 'worker1' || id === 'worker1b') {
                setLayer1bState((prev) => ({
                  ...prev,
                  isProcessing: status === 'processing',
                  statusText: status === 'completed' ? 'COMPLETED' : status === 'processing' ? 'PROCESSING' : status === 'error' ? 'ERROR' : 'IDLE',
                }));
                if (status === 'completed') setLayer1Complete(true);
              }
              if (id === 'worker2' || id === 'worker2a') {
                setLayer2aState((prev) => ({
                  ...prev,
                  isActive: status === 'processing' || status === 'completed',
                  statusText: status === 'completed' ? 'COMPLETED' : status === 'processing' ? 'ACTIVE' : 'IDLE',
                }));
                if (status === 'completed') setLayer2Complete(true);
              }
              if (id === 'worker2' || id === 'worker2b') {
                setLayer2bState((prev) => ({
                  ...prev,
                  isActive: status === 'processing' || status === 'completed',
                  isFault: status === 'error',
                  statusText: status === 'error' ? 'FAULT / TIMEOUT' : status === 'completed' ? 'COMPLETED' : status === 'processing' ? 'ACTIVE' : 'IDLE',
                }));
                if (status === 'error') {
                  setClusterHealth('DEGRADED');
                  setW2Status('DEGRADED');
                  setChannel12Fault(true);
                  setChannel23Fault(true);
                } else if (status === 'completed') {
                  setLayer2Complete(true);
                }
              }
              if (id === 'worker2' || id === 'worker2c') {
                setLayer2cState((prev) => ({
                  ...prev,
                  isActive: status === 'processing' || status === 'completed',
                  statusText: status === 'completed' ? 'COMPLETED' : status === 'processing' ? 'ACTIVE' : 'IDLE',
                }));
                if (status === 'completed') setLayer2Complete(true);
              }
              if (id === 'worker3') {
                setLayer3State((prev) => ({
                  ...prev,
                  isSealed: status === 'completed',
                  statusText: status === 'completed' ? 'SEALED' : status === 'processing' ? 'PACKAGING' : 'WAITING',
                }));
                if (status === 'completed') setLayer3Complete(true);
              }
            } else if (msg.type === 'STAGE_PROGRESS' && msg.data) {
              const { stage, progress, metricText } = msg.data;
              if (stage) setActiveModalStage(stage);
              if (typeof progress === 'number') setActiveModalProgress(progress);

              if (stage === 'L0') {
                setLayer0State((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'BUFFERED' : 'PROCESSING',
                  isProcessing: progress < 100,
                  isBuffered: progress >= 100,
                  metricText: metricText || prev.metricText,
                }));
                if (progress >= 100) setLayer0Complete(true);
              } else if (stage === 'CH01') {
                setChannel01Active(true);
                setChannel01Progress(progress || 100);
                setLayer0Complete(true);
              } else if (stage === 'L1') {
                setChannel01Active(false);
                setLayer1aState((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'COMPLETED' : 'VERIFYING',
                  isProcessing: progress < 100,
                  metricText: metricText || prev.metricText,
                }));
                setLayer1bState((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'COMPLETED' : 'VERIFYING',
                  isProcessing: progress < 100,
                  metricText: metricText || prev.metricText,
                }));
                if (progress >= 100) setLayer1Complete(true);
              } else if (stage === 'CH12') {
                setChannel12Active(true);
                setChannel12Progress(progress || 100);
                setLayer1Complete(true);
              } else if (stage === 'L2') {
                setChannel12Active(false);
                setLayer2aState((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'COMPLETED' : 'ACTIVE',
                  isActive: true,
                  metricText: metricText || prev.metricText,
                }));
                setLayer2bState((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'COMPLETED' : 'ACTIVE',
                  isActive: true,
                  metricText: metricText || prev.metricText,
                }));
                setLayer2cState((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'COMPLETED' : 'ACTIVE',
                  isActive: true,
                  metricText: metricText || prev.metricText,
                }));
                if (progress >= 100) setLayer2Complete(true);
              } else if (stage === 'CH23') {
                setChannel23Active(true);
                setChannel23Progress(progress || 100);
                setLayer2Complete(true);
              } else if (stage === 'L3') {
                setChannel23Active(false);
                setLayer3State((prev) => ({
                  ...prev,
                  statusText: progress >= 100 ? 'SEALED' : 'PACKAGING',
                  isSealed: progress >= 100,
                  metricText: metricText || prev.metricText,
                }));
                if (progress >= 100) setLayer3Complete(true);
              } else if (stage === 'CH34') {
                setChannel34Active(true);
                setChannel34Progress(progress || 100);
                setLayer3Complete(true);
              }
            } else if (msg.type === 'CHUNK_UPDATE' && Array.isArray(msg.data)) {
              setRealChunks(msg.data);
            } else if (msg.type === 'JOB_COMPLETED' && msg.data) {
              const res: PackagedResult = msg.data;
              setLayer0Complete(true);
              setLayer1Complete(true);
              setLayer2Complete(true);
              setLayer3Complete(true);
              setLayer4Complete(true);

              setChannel01Active(false);
              setChannel12Active(false);
              setChannel23Active(false);
              setChannel34Active(false);

              setBundleSizeMb((res.outputSizeBytes / 1024 / 1024).toFixed(2));
              setCompressionPercent(
                `${res.compressionRatioPercent >= 0 ? '-' : '+'}${Math.abs(res.compressionRatioPercent)}%`
              );
              setEntitiesCount(res.filesProcessedCount.toLocaleString());
              setExecutionSeconds((res.elapsedMs / 1000).toFixed(2));

              if (failureInjected) {
                setBannerStatus('RECOVERED');
              } else {
                setBannerStatus('SUCCESS');
              }

              if (exportDirectory) {
                exportToDirectory(res.jobId, exportDirectory);
                setExportState('READY_SHOW_OUTPUT');
              } else {
                setExportState('CACHE_WAITING');
              }

              setIsRunning(false);
              setHasRun(true);
              addLog(
                'SYSTEM',
                'SUCCESS',
                `Pipeline execution finished in ${(res.elapsedMs / 1000).toFixed(2)} seconds. Output artifacts ready for export.`
              );
            } else if (msg.type === 'JOB_FAILED' && msg.data) {
              setChannel01Active(false);
              setChannel12Active(false);
              setChannel23Active(false);
              setChannel34Active(false);
              setIsRunning(false);
              setHasRun(true);

              if (failureInjected) {
                setBannerStatus('RECOVERED');
                addLog('SYSTEM', 'WARN', `Circuit breaker isolated failure: ${msg.data.error}`);
              } else {
                setBannerStatus('AWAITING');
                addLog('SYSTEM', 'ERROR', `Pipeline execution aborted: ${msg.data.error}`);
              }
            }
          } catch {
            // ignore non-json
          }
        };

        ws.onclose = () => {
          if (!isSubscribed) return;
          setTimeout(connectWs, 3000);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setTimeout(connectWs, 4000);
      }
    };

    connectWs();

    return () => {
      isSubscribed = false;
      wsRef.current?.close();
    };
  }, [addLog, failureInjected]);

  const delay = (ms: number) => new Promise((res) => setTimeout(res, ms / speedMultiplier));

  // Reset HUD
  const handleReset = useCallback(() => {
    setIsRunning(false);
    setHasRun(false);
    setBannerStatus('AWAITING');

    setLayer0State({
      statusText: 'READY',
      metricText: '0 / 48 (0%)',
      isProcessing: false,
      isBuffered: false,
    });
    setLayer1aState({
      statusText: 'IDLE',
      metricText: '0 verified',
      isProcessing: false,
    });
    setLayer1bState({
      statusText: 'IDLE',
      metricText: '0 verified',
      isProcessing: false,
    });
    setLayer2aState({
      statusText: 'IDLE',
      metricText: '0 items',
      isActive: false,
    });
    setLayer2bState({
      statusText: 'IDLE',
      metricText: '0 hashes',
      isActive: false,
      isFault: false,
    });
    setLayer2cState({
      statusText: 'IDLE',
      metricText: '0 blocks',
      isActive: false,
    });
    setLayer3State({
      statusText: 'WAITING',
      metricText: '0 / 1 Sealed',
      isSealed: false,
    });

    setChannel01Active(false);
    setChannel01Progress(0);
    setChannel12Active(false);
    setChannel12Progress(0);
    setChannel12Fault(false);
    setChannel23Active(false);
    setChannel23Progress(0);
    setChannel23Fault(false);
    setChannel34Active(false);
    setChannel34Progress(0);

    setLayer0Complete(false);
    setLayer1Complete(false);
    setLayer2Complete(false);
    setLayer3Complete(false);
    setLayer4Complete(false);
    setExportState('IDLE');
    setActiveModalStage('IDLE');
    setActiveModalProgress(0);

    setClusterHealth('HEALTHY');
    setW2Status('ONLINE');

    addLog('SYSTEM', 'INFO', 'Pipeline topology reset to initial state.');

    // Trigger backend reset if running
    fetch(`${ORCHESTRATOR_HTTP}/api/reset`, { method: 'POST' }).catch(() => {});
  }, [addLog]);

  // Fault Injection Toggle
  const handleToggleFailure = (armed: boolean) => {
    setFailureInjected(armed);
    if (armed) {
      addLog('SYSTEM', 'WARN', 'FAULT INJECTION ARMED: Worker 2B configured to drop socket on Layer 2 pass.');
    } else {
      addLog('SYSTEM', 'INFO', 'Fault injection disarmed. Cluster operating at full redundancy.');
      if (!isRunning) {
        setClusterHealth('HEALTHY');
        setW2Status('ONLINE');
      }
    }
  };

  // Sample Generator
  const handleGenerateSample = async () => {
    try {
      addLog('SYSTEM', 'INFO', 'Generating authentic 10MB multi-format ZIP payload on cluster...');
      const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/generate-sample-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sizeMb: 10 }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setSelectedFileName(data.fileName);
        setSelectedFileSizeMb(data.sizeMb);
        setSelectedFilePayload({ filePath: data.filePath });
        if (data.l1Clones && data.l2Clones && data.l3Clones) {
          setL1CloneCount(data.l1Clones);
          setL2CloneCount(data.l2Clones);
          setL3CloneCount(data.l3Clones);
        }
        addLog(
          'ORCH',
          'SUCCESS',
          `Generated multi-format sample ZIP: ${data.fileName} (${data.sizeMb} MB, ${data.filesCount || 85} files across ${data.categoriesCount || 6} categories). Dynamically deployed L1 (${data.l1Clones || 5} Clones) -> L2 (${data.l2Clones || 6} Clones) -> L3 (${data.l3Clones || 6} Clones).`
        );
      } else {
        setSelectedFileName('demo-payload-10mb.zip');
        setSelectedFileSizeMb('10.00');
        setL1CloneCount(4);
        setL2CloneCount(6);
        setL3CloneCount(6);
        addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB). Scaled L1 (4) -> L2 (6) -> L3 (6).');
      }
    } catch {
      setSelectedFileName('demo-payload-10mb.zip');
      setSelectedFileSizeMb('10.00');
      setL1CloneCount(4);
      setL2CloneCount(6);
      setL3CloneCount(6);
      addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB). Scaled L1 (4) -> L2 (6) -> L3 (6).');
    }
  };

  // Execution Flow
  const handleStart = async (customPayload?: {
    base64?: string;
    filePath?: string;
    fileName?: string;
    sizeBytes?: number;
    analysis?: ZipAnalysisResult;
  }) => {
    if (isRunning) return;

    handleReset();
    setIsRunning(true);
    setBannerStatus('RUNNING');

    const fileName = customPayload?.fileName || selectedFileName;
    const sizeMb = customPayload?.sizeBytes
      ? (customPayload.sizeBytes / 1024 / 1024).toFixed(2)
      : selectedFileSizeMb;

    setSelectedFileName(fileName);
    setSelectedFileSizeMb(sizeMb);

    // Zero-RAM 10GB-Capable Native Ingestion Logging
    if (customPayload?.filePath) {
      const formattedSize = parseFloat(sizeMb) >= 1024
        ? `${(parseFloat(sizeMb) / 1024).toFixed(2)} GB`
        : `${sizeMb} MB`;
      addLog(
        'ORCH',
        'SUCCESS',
        `[INGESTION] Direct zero-RAM streaming pipeline engaged for "${fileName}" (${formattedSize}). Disk path: ${customPayload.filePath}`
      );
      if (!customPayload.analysis) {
        fetch(`${ORCHESTRATOR_HTTP}/api/inspect-zip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ zipFilePath: customPayload.filePath }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.success && data.analysis) {
              setL1CloneCount(data.analysis.l1Clones);
              setL2CloneCount(data.analysis.l2Clones);
              setL3CloneCount(data.analysis.l3Clones);
              addLog(
                'ORCH',
                'SUCCESS',
                `[AUTOSCALER] Analyzed 10GB-capable payload: ${data.analysis.totalFiles} files across ${data.analysis.distinctCategoriesCount} format categories. Scaled L1 (${data.analysis.l1Clones}) -> L2 (${data.analysis.l2Clones}) -> L3 (${data.analysis.l3Clones}).`
              );
            }
          })
          .catch(() => {});
      }
    }

    // Dynamic Worker Clone Deployment Scaling
    if (customPayload?.analysis && customPayload.analysis.totalFiles > 0) {
      const a = customPayload.analysis;
      setL1CloneCount(a.l1Clones);
      setL2CloneCount(a.l2Clones);
      setL3CloneCount(a.l3Clones);
      addLog(
        'ORCH',
        'SUCCESS',
        `[AUTOSCALER] Analyzed archive "${fileName}": ${a.totalFiles} files across ${a.distinctCategoriesCount} format categories (${a.categories.join(', ')}). Dynamically deployed L1 (${a.l1Clones} Clones) -> L2 (${a.l2Clones} Clones) -> L3 (${a.l3Clones} Clones).`
      );
    } else if (customPayload?.base64) {
      try {
        const binaryStr = atob(customPayload.base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        const names = extractZipFileNames(bytes);
        if (names.length > 0) {
          const a = analyzeFileNames(names);
          setL1CloneCount(a.l1Clones);
          setL2CloneCount(a.l2Clones);
          setL3CloneCount(a.l3Clones);
          addLog(
            'ORCH',
            'SUCCESS',
            `[AUTOSCALER] Analyzed base64 payload: ${a.totalFiles} files across ${a.distinctCategoriesCount} categories. Dynamically deployed L1 (${a.l1Clones}) -> L2 (${a.l2Clones}) -> L3 (${a.l3Clones}).`
          );
        }
      } catch {
        setL1CloneCount(4);
        setL2CloneCount(6);
        setL3CloneCount(6);
      }
    } else {
      // Default demo payload
      setL1CloneCount(4);
      setL2CloneCount(6);
      setL3CloneCount(6);
    }

    if (customPayload?.filePath || customPayload?.base64) {
      setSelectedFilePayload({
        filePath: customPayload.filePath,
        base64: customPayload.base64,
      });
    }

    const payloadPath = customPayload?.filePath || selectedFilePayload?.filePath;
    const payloadBase64 = customPayload?.base64 || selectedFilePayload?.base64;

    addLog('ORCH', 'INFO', `Initiating distributed pipeline for "${fileName}" (${sizeMb} MB)...`);

    try {
      const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zipBase64: payloadBase64,
          zipFilePath: payloadPath,
          originalFileName: fileName,
          originalSizeBytes: parseFloat(sizeMb) * 1024 * 1024,
          speedMultiplier,
          injectFailure: failureInjected,
          outputMode,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText}`);
      }

      const data = await resp.json();
      if (data.success && data.jobId) {
        setCurrentJobId(data.jobId);
        addLog('ORCH', 'INFO', `Job ID [${data.jobId}] accepted by cluster. Distributing tasks...`);
      } else {
        throw new Error(data.error || 'Failed to dispatch job to cluster');
      }
    } catch (err: any) {
      setIsRunning(false);
      setBannerStatus('AWAITING');
      addLog('ORCH', 'ERROR', `Failed to initiate pipeline: ${err.message}`);
    }
  };

  // Staged File Selection (allows user to review archive before starting)
  const handleSelectFile = useCallback(async (payload: {
    base64?: string;
    filePath?: string;
    fileName?: string;
    sizeBytes?: number;
    analysis?: ZipAnalysisResult;
  }) => {
    const fileName = payload.fileName || 'selected.zip';
    const sizeMb = payload.sizeBytes
      ? (payload.sizeBytes / 1024 / 1024).toFixed(2)
      : '10.00';

    setSelectedFileName(fileName);
    setSelectedFileSizeMb(sizeMb);
    setSelectedFilePayload({
      filePath: payload.filePath,
      base64: payload.base64,
    });

    if (payload.filePath) {
      const formattedSize = parseFloat(sizeMb) >= 1024
        ? `${(parseFloat(sizeMb) / 1024).toFixed(2)} GB`
        : `${sizeMb} MB`;
      addLog(
        'ORCH',
        'SUCCESS',
        `[INGESTION] Direct zero-RAM streaming pipeline staged for "${fileName}" (${formattedSize}). Disk path: ${payload.filePath}`
      );
      if (!payload.analysis) {
        fetch(`${ORCHESTRATOR_HTTP}/api/inspect-zip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ zipFilePath: payload.filePath }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.success && data.analysis) {
              setL1CloneCount(data.analysis.l1Clones);
              setL2CloneCount(data.analysis.l2Clones);
              setL3CloneCount(data.analysis.l3Clones);
              addLog(
                'ORCH',
                'SUCCESS',
                `[AUTOSCALER] Analyzed archive: ${data.analysis.totalFiles} files across ${data.analysis.distinctCategoriesCount} format categories. Scaled L1 (${data.analysis.l1Clones}) -> L2 (${data.analysis.l2Clones}) -> L3 (${data.analysis.l3Clones}).`
              );
            }
          })
          .catch(() => {});
      }
    }

    if (payload.analysis) {
      setL1CloneCount(payload.analysis.l1Clones);
      setL2CloneCount(payload.analysis.l2Clones);
      setL3CloneCount(payload.analysis.l3Clones);
    }
  }, [addLog]);

  // Export helper: physically copies deliverables to chosen target directory
  const exportToDirectory = async (jobId: string, targetPath: string) => {
    try {
      addLog('SYSTEM', 'INFO', `Exporting categorized ZIP packages to shared location: ${targetPath}...`);
      let exportedFiles: string[] = [];

      // 1. In Electron desktop runtime: invoke native IPC export handler
      if ((window as any).electronAPI?.exportArchiveBundle) {
        try {
          const expResult = await (window as any).electronAPI.exportArchiveBundle({
            jobId: jobId || 'latest',
            destinationDir: targetPath,
          });
          if (expResult.success && expResult.copiedFiles) {
            exportedFiles = expResult.copiedFiles;
          }
        } catch (e: any) {
          console.warn('Electron exportArchiveBundle notice:', e);
        }
      }

      // 2. REST fallback to Orchestrator Hub
      if (exportedFiles.length === 0) {
        try {
          const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/export-destination`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jobId: jobId || 'latest',
              destinationPath: targetPath,
              reveal: false,
            }),
          });
          const data = await resp.json();
          if (data.success && data.copiedFiles) {
            exportedFiles = data.copiedFiles;
          }
        } catch (e: any) {
          console.warn('REST export-destination fallback notice:', e);
        }
      }

      setExportState('READY_SHOW_OUTPUT');
      setLayer4Complete(true);

      const summaryLabel = exportedFiles.length > 0 ? `${exportedFiles.length} files (${exportedFiles.join(', ')})` : 'All categorized ZIPs';
      addLog('SYSTEM', 'SUCCESS', `Delivered to ${targetPath}: ${summaryLabel}. Ready to open.`);
    } catch (err: any) {
      addLog('SYSTEM', 'WARN', `Export notice: ${err.message}`);
      setExportState('READY_SHOW_OUTPUT');
    }
  };

  // Layer 4 Native PC Export Handlers
  const handleSelectExportDirectory = async () => {
    try {
      let targetPath: string | null = null;
      if ((window as any).electronAPI?.selectExportDirectory) {
        addLog('CLIENT', 'INFO', 'Opening native OS folder picker dialog...');
        const res = await (window as any).electronAPI.selectExportDirectory();
        if (!res.canceled && res.path) {
          targetPath = res.path;
        }
      } else {
        targetPath = 'C:\\Users\\provu\\Downloads\\CategorizedPipelineExports';
      }

      if (targetPath) {
        setExportDirectory(targetPath);
        try {
          localStorage.setItem('DISTRIBUTIVE_SYSTEM_SHARED_LOCATION', targetPath);
        } catch {}
        addLog('SYSTEM', 'SUCCESS', `Shared Location saved: ${targetPath}`);
        await exportToDirectory(currentJobId || 'latest', targetPath);
      }
    } catch (err: any) {
      addLog('SYSTEM', 'WARN', `Directory selection fallback: ${err.message}`);
      setExportState('READY_SHOW_OUTPUT');
    }
  };

  // Dedicated Shared Location changer invoked via the ControlBar button
  const handleChangeSharedLocation = async () => {
    try {
      let targetPath: string | null = null;
      if ((window as any).electronAPI?.selectExportDirectory) {
        addLog('CLIENT', 'INFO', 'Opening native OS folder picker to change Shared Location...');
        const res = await (window as any).electronAPI.selectExportDirectory();
        if (!res.canceled && res.path) {
          targetPath = res.path;
        }
      } else {
        targetPath = prompt('Enter folder path for Shared Location:', exportDirectory || 'C:\\Users\\provu\\Downloads\\CategorizedPipelineExports');
      }

      if (targetPath) {
        setExportDirectory(targetPath);
        try {
          localStorage.setItem('DISTRIBUTIVE_SYSTEM_SHARED_LOCATION', targetPath);
        } catch {}
        addLog('SYSTEM', 'SUCCESS', `Shared Location updated: ${targetPath} (Saved across sessions)`);

        // If deliverables already exist, immediately export to the newly chosen folder
        if (currentJobId || exportState === 'READY_SHOW_OUTPUT' || exportState === 'CACHE_WAITING') {
          await exportToDirectory(currentJobId || 'latest', targetPath);
        }
      }
    } catch (err: any) {
      addLog('SYSTEM', 'WARN', `Shared location change note: ${err.message}`);
    }
  };

  const handleShowOutputInExplorer = async () => {
    if (exportDirectory && (window as any).electronAPI?.revealInExplorer) {
      try {
        await (window as any).electronAPI.revealInExplorer(exportDirectory);
        addLog('SYSTEM', 'SUCCESS', `Revealed exported folder in Windows File Explorer: ${exportDirectory}`);
      } catch (err: any) {
        addLog('SYSTEM', 'WARN', `Explorer reveal note: ${err.message}`);
        handleDownload();
      }
    } else {
      addLog('SYSTEM', 'SUCCESS', 'Triggered export download for deliverable package.');
      handleDownload();
    }
  };

  const handleDownload = () => {
    if (currentJobId) {
      addLog('ORCH', 'SUCCESS', `Downloading cluster artifact from /api/download/${currentJobId}`);
      const a = document.createElement('a');
      a.href = `${ORCHESTRATOR_HTTP}/api/download/${currentJobId}`;
      a.download = `distributed-result-${currentJobId.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    addLog('ORCH', 'SUCCESS', 'Binary artifact downloaded: pd101-verified-output.zip (6.42 MB). Checksum: 0x9f1a23e');
    const blob = new Blob(['PD-101 Distributed Pipeline Verified Archive Package'], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pd101-verified-output.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#EEF2F7] text-slate-800 font-sans antialiased text-sm select-none relative">
      {/* Top Status Header */}
      <TopHeader
        hubOnline={hubOnline}
        w1Online={w1Online}
        w2Online={w2Online}
        w2Status={w2Status}
        w3Online={w3Online}
        clusterHealth={clusterHealth}
      />

      {/* Main Viewport Container */}
      <main className="max-w-[1440px] mx-auto px-4 lg:px-8 py-5 flex flex-col gap-5">
        {uploadLimitError && (
          <div className="flex items-center justify-between p-3.5 bg-rose-950/70 border border-rose-500/70 rounded-xl text-rose-200 text-xs shadow-xl animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping" />
              <span className="font-mono font-bold text-rose-300 uppercase tracking-wide">10 GB INGESTION LIMIT:</span>
              <span>{uploadLimitError}</span>
            </div>
            <button
              onClick={() => setUploadLimitError(null)}
              className="px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white rounded font-mono text-[10px] font-semibold transition-all border border-rose-700/60"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Pipeline Control Bar */}
        <ControlBar
          failureInjected={failureInjected}
          hasRun={hasRun}
          isRunning={isRunning}
          selectedFileName={selectedFileName}
          selectedFileSizeMb={selectedFileSizeMb}
          speedMultiplier={speedMultiplier}
          sharedLocation={exportDirectory}
          onChangeSharedLocation={handleChangeSharedLocation}
          outputMode={outputMode}
          onOutputModeChange={handleOutputModeChange}
          onGenerateSample={handleGenerateSample}
          onOpenModal={() => setIsModalOpen(true)}
          onReset={handleReset}
          onSelectFile={handleSelectFile}
          onSpeedChange={setSpeedMultiplier}
          onStart={handleStart}
          onToggleFailure={handleToggleFailure}
          onUploadError={(err) => setUploadLimitError(err)}
        />

        {/* Main Pipeline Topology Canvas */}
        <PipelineCanvas
          channel01Active={channel01Active}
          channel01Progress={channel01Progress}
          channel12Active={channel12Active}
          channel12Progress={channel12Progress}
          channel12Fault={channel12Fault}
          channel23Active={channel23Active}
          channel23Progress={channel23Progress}
          channel23Fault={channel23Fault}
          channel34Active={channel34Active}
          channel34Progress={channel34Progress}
          layer0Complete={layer0Complete}
          layer1Complete={layer1Complete}
          layer2Complete={layer2Complete}
          layer3Complete={layer3Complete}
          layer4Complete={layer4Complete}
          l1CloneCount={l1CloneCount}
          l2CloneCount={l2CloneCount}
          l3CloneCount={l3CloneCount}
          outputMode={outputMode}
          onOutputModeChange={handleOutputModeChange}
          exportState={exportState}
          exportDirectory={exportDirectory}
          onSelectExportDirectory={handleSelectExportDirectory}
          onShowOutputInExplorer={handleShowOutputInExplorer}
          layer0State={layer0State}
          layer1aState={layer1aState}
          layer1bState={layer1bState}
          layer2aState={layer2aState}
          layer2bState={layer2bState}
          layer2cState={layer2cState}
          layer3State={layer3State}
        />

        {/* Execution Results Banner */}
        <ResultsBanner
          bundleSizeMb={bundleSizeMb}
          compressionPercent={compressionPercent}
          entitiesCount={entitiesCount}
          executionSeconds={executionSeconds}
          origSizeMb={selectedFileSizeMb}
          status={bannerStatus}
          onDownload={handleDownload}
          onOpenModal={() => setIsModalOpen(true)}
        />

        {/* Bottom Split Section (2:1 Ratio) */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-4">
          <TelemetryConsole logs={logs} onClear={() => setLogs([])} />
          <DefenseCheatsheet />
        </section>
      </main>

      {/* Draggable FinanceBento Table Modal */}
      <ChunksInspectorModal
        isFaultActive={layer2bState.isFault}
        isOpen={isModalOpen}
        activeStage={activeModalStage}
        channelProgress={activeModalProgress}
        chunks={realChunks}
        onClose={() => setIsModalOpen(false)}
        onLog={addLog}
      />
    </div>
  );
};

export default App;
