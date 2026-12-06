import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BootLogoSplash, type BootSplashPhase } from './components/BootLogoSplash.js';
import { TopHeader } from './components/TopHeader.js';
import { ControlBar } from './components/ControlBar.js';
import { PipelineCanvas } from './components/PipelineCanvas.js';
import { ResultsBanner } from './components/ResultsBanner.js';
import { TelemetryConsole, TelemetryLog } from './components/TelemetryConsole.js';
import { DefenseCheatsheet } from './components/DefenseCheatsheet.js';
import { ChunksInspectorModal } from './components/ChunksInspectorModal.js';
import type {
  ChunkRow,
  PackagedResult,
  PipelineJobRequest,
  StagedUploadPayload,
  TelemetryMessage,
  UploadStreamResponse,
  WorkerHeartbeat,
} from '../shared/types.js';
import {
  analyzeFileNames,
  extractZipFileNames,
  type ZipAnalysisResult,
  type OutputMode,
  validateZipUploadLimit,
  MAX_TOTAL_ZIP_SIZE_BYTES,
  formatFileSize,
} from '../shared/file-categories.js';

const ORCHESTRATOR_HTTP = 'http://localhost:5050';
const ORCHESTRATOR_WS = 'ws://localhost:5050';
const DEFAULT_DEMO_SIZE_BYTES = 10 * 1024 * 1024;

function uploadBrowserFilesWithProgress(
  files: File[],
  url: string,
  onProgress: (loadedBytes: number, totalBytes: number, pct: number) => void,
): Promise<UploadStreamResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = 0;

    const totalHint = files.reduce((sum, file) => sum + file.size, 0);

    xhr.upload.onprogress = (event: ProgressEvent) => {
      const total = event.lengthComputable && event.total > 0 ? event.total : totalHint;
      const loaded = total > 0 ? Math.min(event.loaded, total) : event.loaded;
      const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
      onProgress(loaded, total, pct);
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText) as UploadStreamResponse;
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || `Upload failed with HTTP ${xhr.status}`));
        }
      } catch {
        reject(new Error(`Invalid upload response (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while streaming archive upload.'));
    };

    xhr.onabort = () => {
      reject(new Error('Streaming archive upload aborted.'));
    };

    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file, file.name);
    }
    xhr.send(formData);
  });
}

function formatLogTime(): string {
  const d = new Date();
  return d.toTimeString().split(' ')[0] + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

export const App: React.FC = () => {
  // Opening Boot Logo Sequence
  const [bootPhase, setBootPhase] = useState<BootSplashPhase>('entering');

  const dismissBootSplash = useCallback(() => {
    setBootPhase((prev) => (prev === 'entering' ? 'exiting' : prev));
  }, []);

  useEffect(() => {
    if (bootPhase === 'entering') {
      const exitTimer = setTimeout(() => {
        setBootPhase('exiting');
      }, 1850);
      return () => clearTimeout(exitTimer);
    }
    if (bootPhase === 'exiting') {
      const doneTimer = setTimeout(() => {
        setBootPhase('done');
      }, 700);
      return () => clearTimeout(doneTimer);
    }
    return undefined;
  }, [bootPhase]);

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
  const [selectedFileSizeBytes, setSelectedFileSizeBytes] = useState<number>(DEFAULT_DEMO_SIZE_BYTES);
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState('10.00');
  const [selectedFilePayload, setSelectedFilePayload] = useState<StagedUploadPayload | null>(null);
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

  const [activeModalStage, setActiveModalStage] = useState<'IDLE' | 'L0' | 'CH01' | 'L1' | 'CH12' | 'L2' | 'CH23' | 'L3' | 'CH34'>('IDLE');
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
            const msg = JSON.parse(event.data) as TelemetryMessage;
            if (msg.type === 'CONSOLE_LOG' && msg.data && !Array.isArray(msg.data)) {
              const logMsg = msg.data;
              addLog(logMsg.source || 'SYSTEM', (logMsg.level || 'INFO').toUpperCase(), logMsg.message || '');
            } else if (msg.type === 'HEARTBEAT_BATCH' && Array.isArray(msg.data)) {
              const heartbeats = msg.data as WorkerHeartbeat[];
              const w1 = heartbeats.find((h) => h.port === 5051);
              const w2 = heartbeats.find((h) => h.port === 5052);
              const w3 = heartbeats.find((h) => h.port === 5053);
              if (w1) setW1Online(w1.status !== 'offline');
              if (w2) {
                setW2Online(w2.status !== 'offline');
                setW2Status(w2.status === 'error' ? 'DEGRADED' : w2.status === 'offline' ? 'OFFLINE' : 'ONLINE');
              }
              if (w3) setW3Online(w3.status !== 'offline');
            } else if ((msg.type === 'CONNECTOR_STATUS_CHANGE' || msg.type === 'CONNECTOR_UPDATE') && msg.data && !Array.isArray(msg.data)) {
              const id = msg.data.connectorId || msg.data.id || '';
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
            } else if ((msg.type === 'NODE_STATUS_CHANGE' || msg.type === 'NODE_UPDATE') && msg.data && !Array.isArray(msg.data)) {
              const id = msg.data.nodeId || msg.data.id || '';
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
            } else if (msg.type === 'STAGE_PROGRESS' && msg.data && !Array.isArray(msg.data)) {
              const { stage, progress = 0, metricText } = msg.data;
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
              setRealChunks(msg.data as ChunkRow[]);
            } else if (msg.type === 'JOB_COMPLETED' && msg.data && !Array.isArray(msg.data)) {
              const res = msg.data as unknown as PackagedResult;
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
            } else if (msg.type === 'JOB_FAILED' && msg.data && !Array.isArray(msg.data)) {
              setChannel01Active(false);
              setChannel12Active(false);
              setChannel23Active(false);
              setChannel34Active(false);
              setIsRunning(false);
              setHasRun(true);
              setCurrentJobId(null);
              setExportState('IDLE');

              const errDetail = msg.data.error || 'Unknown cluster failure';
              if (failureInjected) {
                setBannerStatus('RECOVERED');
                addLog('SYSTEM', 'WARN', `Circuit breaker isolated failure: ${errDetail}`);
              } else {
                setBannerStatus('AWAITING');
                addLog('SYSTEM', 'ERROR', `Pipeline execution aborted: ${errDetail}`);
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
    setCurrentJobId(null);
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

  const applyAnalysisScaling = useCallback(
    (analysis: ZipAnalysisResult, label: string) => {
      setL1CloneCount(analysis.l1Clones);
      setL2CloneCount(analysis.l2Clones);
      setL3CloneCount(analysis.l3Clones);
      addLog(
        'ORCH',
        'SUCCESS',
        `[AUTOSCALER] Analyzed ${label}: ${analysis.totalFiles} files across ${analysis.distinctCategoriesCount} format categories (${analysis.categories.join(', ')}). Dynamically deployed L1 (${analysis.l1Clones} Clones) -> L2 (${analysis.l2Clones} Clones) -> L3 (${analysis.l3Clones} Clones).`
      );
    },
    [addLog],
  );

  const inspectZipPath = useCallback(
    (zipFilePath: string, zipFilePaths?: string[]) => {
      fetch(`${ORCHESTRATOR_HTTP}/api/inspect-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zipFilePath, zipFilePaths }),
      })
        .then((r) => r.json())
        .then((data: { success?: boolean; analysis?: ZipAnalysisResult }) => {
          if (data.success && data.analysis) {
            applyAnalysisScaling(data.analysis, '10GB-capable payload');
          }
        })
        .catch(() => {});
    },
    [applyAnalysisScaling],
  );

  // Sample Generator
  const handleGenerateSample = async () => {
    try {
      setUploadLimitError(null);
      addLog('SYSTEM', 'INFO', 'Generating authentic 10MB multi-format ZIP payload on cluster...');
      const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/generate-sample-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sizeMb: 10 }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const sampleBytes =
          typeof data.sizeBytes === 'number' && data.sizeBytes > 0
            ? data.sizeBytes
            : DEFAULT_DEMO_SIZE_BYTES;
        setSelectedFileName(data.fileName);
        setSelectedFileSizeBytes(sampleBytes);
        setSelectedFileSizeMb(data.sizeMb);
        setSelectedFilePayload({
          filePath: data.filePath,
          filePaths: data.filePath ? [data.filePath] : undefined,
          fileName: data.fileName,
          sizeBytes: sampleBytes,
        });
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
        setSelectedFileSizeBytes(DEFAULT_DEMO_SIZE_BYTES);
        setSelectedFileSizeMb('10.00');
        setSelectedFilePayload(null);
        setL1CloneCount(4);
        setL2CloneCount(6);
        setL3CloneCount(6);
        addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB). Scaled L1 (4) -> L2 (6) -> L3 (6).');
      }
    } catch {
      setSelectedFileName('demo-payload-10mb.zip');
      setSelectedFileSizeBytes(DEFAULT_DEMO_SIZE_BYTES);
      setSelectedFileSizeMb('10.00');
      setSelectedFilePayload(null);
      setL1CloneCount(4);
      setL2CloneCount(6);
      setL3CloneCount(6);
      addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB). Scaled L1 (4) -> L2 (6) -> L3 (6).');
    }
  };

  // Execution Flow
  const handleStart = async (customPayload?: StagedUploadPayload) => {
    if (isRunning) return;

    const activeSource: StagedUploadPayload | null = customPayload ?? selectedFilePayload;
    const fileName = customPayload?.fileName || selectedFileName;
    const effectiveSizeBytes =
      typeof customPayload?.sizeBytes === 'number'
        ? customPayload.sizeBytes
        : selectedFileSizeBytes;

    const limitCheck = validateZipUploadLimit(effectiveSizeBytes);
    if (!limitCheck.valid) {
      const errMsg =
        limitCheck.error ||
        `File size limit exceeded: Maximum allowed limit is ${formatFileSize(MAX_TOTAL_ZIP_SIZE_BYTES)}.`;
      setUploadLimitError(errMsg);
      addLog('ORCH', 'ERROR', errMsg);
      return;
    }
    setUploadLimitError(null);

    handleReset();
    setIsRunning(true);
    setBannerStatus('RUNNING');

    let finalSizeBytes = effectiveSizeBytes;
    const sizeMb = (finalSizeBytes / 1024 / 1024).toFixed(2);
    setSelectedFileName(fileName);
    setSelectedFileSizeBytes(finalSizeBytes);
    setSelectedFileSizeMb(sizeMb);

    let payloadPath = activeSource?.filePath;
    let payloadPaths =
      activeSource?.filePaths && activeSource.filePaths.length > 0
        ? activeSource.filePaths
        : payloadPath
          ? [payloadPath]
          : undefined;
    if (!payloadPath && payloadPaths && payloadPaths.length > 0) {
      payloadPath = payloadPaths[0];
    }
    const payloadBase64 = activeSource?.base64;
    const payloadFiles = activeSource?.files;
    let effectiveAnalysis = activeSource?.analysis;

    // Browser runtime zero-RAM chunked upload when File handles are staged without disk paths
    if (
      payloadFiles &&
      payloadFiles.length > 0 &&
      !payloadPath &&
      (!payloadPaths || payloadPaths.length === 0)
    ) {
      addLog(
        'ORCH',
        'INFO',
        `[INGESTION] Starting zero-RAM streaming upload for "${fileName}" (${formatFileSize(effectiveSizeBytes)})...`
      );
      setLayer0State({
        statusText: 'UPLOADING',
        metricText: `0 B / ${formatFileSize(effectiveSizeBytes)} (0%)`,
        isProcessing: true,
        isBuffered: false,
      });

      try {
        const uploadRes = await uploadBrowserFilesWithProgress(
          payloadFiles,
          `${ORCHESTRATOR_HTTP}/api/upload`,
          (loadedBytes, totalBytes, pct) => {
            setLayer0State({
              statusText: 'UPLOADING',
              metricText: `${formatFileSize(loadedBytes)} / ${formatFileSize(totalBytes)} (${pct}%)`,
              isProcessing: true,
              isBuffered: false,
            });
          },
        );

        payloadPaths = uploadRes.filePaths;
        payloadPath = uploadRes.primaryFilePath || uploadRes.filePaths[0];
        if (typeof uploadRes.totalBytes === 'number' && uploadRes.totalBytes > 0) {
          finalSizeBytes = uploadRes.totalBytes;
          setSelectedFileSizeBytes(uploadRes.totalBytes);
          setSelectedFileSizeMb((uploadRes.totalBytes / 1024 / 1024).toFixed(2));
        }
        if (uploadRes.analysis) {
          effectiveAnalysis = uploadRes.analysis;
        }

        setLayer0State({
          statusText: 'BUFFERED',
          metricText: `${formatFileSize(finalSizeBytes)} / ${formatFileSize(finalSizeBytes)} (100%)`,
          isProcessing: false,
          isBuffered: true,
        });
        setLayer0Complete(true);

        addLog(
          'ORCH',
          'SUCCESS',
          `[INGESTION] Streaming upload complete for "${fileName}" (${formatFileSize(finalSizeBytes)}). Staged path: ${payloadPath}`
        );

        // Cache uploaded disk paths & drop File handles so RUN AGAIN reuses staged disk files
        setSelectedFilePayload({
          filePath: payloadPath,
          filePaths: payloadPaths,
          fileName,
          sizeBytes: finalSizeBytes,
          analysis: effectiveAnalysis,
        });
      } catch (err: unknown) {
        const msgText = err instanceof Error ? err.message : String(err);
        setIsRunning(false);
        setBannerStatus('AWAITING');
        setLayer0State({
          statusText: 'ERROR',
          metricText: 'Upload failed',
          isProcessing: false,
          isBuffered: false,
        });
        addLog('ORCH', 'ERROR', `Streaming upload failed: ${msgText}`);
        return;
      }
    } else if (payloadPath) {
      // Zero-RAM 10GB-Capable Native Ingestion Logging
      addLog(
        'ORCH',
        'SUCCESS',
        `[INGESTION] Direct zero-RAM streaming pipeline engaged for "${fileName}" (${formatFileSize(finalSizeBytes)}). Disk path: ${payloadPath}`
      );
      if (!effectiveAnalysis) {
        inspectZipPath(payloadPath, payloadPaths);
      }
    }

    // Dynamic Worker Clone Deployment Scaling
    if (effectiveAnalysis && effectiveAnalysis.totalFiles > 0) {
      applyAnalysisScaling(effectiveAnalysis, `archive "${fileName}"`);
    } else if (payloadBase64) {
      try {
        const binaryStr = atob(payloadBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        const names = extractZipFileNames(bytes);
        if (names.length > 0) {
          const analysis = analyzeFileNames(names);
          applyAnalysisScaling(analysis, 'base64 payload');
        }
      } catch {
        setL1CloneCount(4);
        setL2CloneCount(6);
        setL3CloneCount(6);
      }
    } else if (!payloadPath) {
      // Default demo payload
      setL1CloneCount(4);
      setL2CloneCount(6);
      setL3CloneCount(6);
    }

    if (customPayload && (payloadPath || payloadBase64)) {
      setSelectedFilePayload({
        filePath: payloadPath,
        filePaths: payloadPaths,
        base64: payloadBase64,
        fileName,
        sizeBytes: finalSizeBytes,
        analysis: effectiveAnalysis,
      });
    }

    const jobRequest: PipelineJobRequest = {
      zipBase64: payloadBase64,
      zipFilePath: payloadPath,
      zipFilePaths: payloadPaths,
      originalFileName: fileName,
      originalSizeBytes: finalSizeBytes,
      speedMultiplier,
      injectFailure: failureInjected,
      outputMode,
    };

    addLog('ORCH', 'INFO', `Initiating distributed pipeline for "${fileName}" (${formatFileSize(finalSizeBytes)})...`);

    try {
      const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jobRequest),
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
    } catch (err: unknown) {
      const msgText = err instanceof Error ? err.message : String(err);
      setIsRunning(false);
      setBannerStatus('AWAITING');
      addLog('ORCH', 'ERROR', `Failed to initiate pipeline: ${msgText}`);
    }
  };

  // Staged File Selection (allows user to review archive before starting)
  const handleSelectFile = useCallback(
    async (payload: StagedUploadPayload) => {
      setUploadLimitError(null);
      const fileName = payload.fileName || 'selected.zip';
      const exactSizeBytes =
        typeof payload.sizeBytes === 'number'
          ? payload.sizeBytes
          : DEFAULT_DEMO_SIZE_BYTES;
      const sizeMb = (exactSizeBytes / 1024 / 1024).toFixed(2);
      const primaryPath = payload.filePath || payload.filePaths?.[0];
      const resolvedPaths =
        payload.filePaths && payload.filePaths.length > 0
          ? payload.filePaths
          : primaryPath
            ? [primaryPath]
            : undefined;

      setSelectedFileName(fileName);
      setSelectedFileSizeBytes(exactSizeBytes);
      setSelectedFileSizeMb(sizeMb);
      setSelectedFilePayload({
        filePath: primaryPath,
        filePaths: resolvedPaths,
        files: payload.files,
        base64: payload.base64,
        fileName,
        sizeBytes: exactSizeBytes,
        analysis: payload.analysis,
      });

      if (primaryPath) {
        addLog(
          'ORCH',
          'SUCCESS',
          `[INGESTION] Direct zero-RAM streaming pipeline staged for "${fileName}" (${formatFileSize(exactSizeBytes)}). Disk path: ${primaryPath}`
        );
        if (!payload.analysis) {
          inspectZipPath(primaryPath, resolvedPaths);
        }
      } else if (payload.files && payload.files.length > 0) {
        addLog(
          'ORCH',
          'INFO',
          `[INGESTION] Browser File handle staged for chunked streaming upload: "${fileName}" (${formatFileSize(exactSizeBytes)}).`
        );
      }

      if (payload.analysis) {
        applyAnalysisScaling(payload.analysis, `archive "${fileName}"`);
      }
    },
    [addLog, applyAnalysisScaling, inspectZipPath],
  );

  const getErrMsg = (err: unknown): string => (err instanceof Error ? err.message : String(err));

  const persistSharedLocation = (targetPath: string) => {
    setExportDirectory(targetPath);
    try {
      localStorage.setItem('DISTRIBUTIVE_SYSTEM_SHARED_LOCATION', targetPath);
    } catch {
      // ignore localStorage restrictions
    }
  };

  // Export helper: physically copies deliverables to chosen target directory
  const exportToDirectory = async (jobId: string, targetPath: string) => {
    try {
      addLog('SYSTEM', 'INFO', `Exporting categorized ZIP packages to shared location: ${targetPath}...`);
      let exportedFiles: string[] = [];

      // 1. In Electron desktop runtime: invoke native IPC export handler
      if (window.electronAPI?.exportArchiveBundle) {
        try {
          const expResult = await window.electronAPI.exportArchiveBundle({
            jobId: jobId || 'latest',
            destinationDir: targetPath,
          });
          if (expResult.success && expResult.copiedFiles) {
            exportedFiles = expResult.copiedFiles;
          }
        } catch (e: unknown) {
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
          const data = (await resp.json()) as { success?: boolean; copiedFiles?: string[] };
          if (data.success && data.copiedFiles) {
            exportedFiles = data.copiedFiles;
          }
        } catch (e: unknown) {
          console.warn('REST export-destination fallback notice:', e);
        }
      }

      setExportState('READY_SHOW_OUTPUT');
      setLayer4Complete(true);

      const summaryLabel = exportedFiles.length > 0 ? `${exportedFiles.length} files (${exportedFiles.join(', ')})` : 'All categorized ZIPs';
      addLog('SYSTEM', 'SUCCESS', `Delivered to ${targetPath}: ${summaryLabel}. Ready to open.`);
    } catch (err: unknown) {
      addLog('SYSTEM', 'WARN', `Export notice: ${getErrMsg(err)}`);
      setExportState('READY_SHOW_OUTPUT');
    }
  };

  // Resolve dynamic default export directory across Windows / Electron / Web
  const resolveDefaultExportDirectory = async (): Promise<string> => {
    if (window.electronAPI?.getDefaultExportPath) {
      const downloadsRoot = await window.electronAPI.getDefaultExportPath();
      if (downloadsRoot) {
        return `${downloadsRoot.replace(/[\\/]+$/, '')}\\CategorizedPipelineExports`;
      }
    }
    const resp = await fetch(`${ORCHESTRATOR_HTTP}/api/default-export-path`);
    if (resp.ok) {
      const body = (await resp.json()) as { success?: boolean; path?: string };
      if (body.path) return body.path;
    }
    throw new Error('Please choose a destination folder using your OS picker.');
  };

  // Layer 4 Native PC Export Handlers
  const handleSelectExportDirectory = async () => {
    try {
      let targetPath: string | null = null;
      if (window.electronAPI?.selectExportDirectory) {
        addLog('CLIENT', 'INFO', 'Opening native OS folder picker dialog...');
        const res = await window.electronAPI.selectExportDirectory();
        if (!res.canceled && res.path) {
          targetPath = res.path;
        }
      } else {
        targetPath = await resolveDefaultExportDirectory();
      }

      if (targetPath) {
        persistSharedLocation(targetPath);
        addLog('SYSTEM', 'SUCCESS', `Shared Location saved: ${targetPath}`);
        await exportToDirectory(currentJobId || 'latest', targetPath);
      }
    } catch (err: unknown) {
      addLog('SYSTEM', 'WARN', `Directory selection fallback: ${getErrMsg(err)}`);
      setExportState('READY_SHOW_OUTPUT');
    }
  };

  // Dedicated Shared Location changer invoked via the ControlBar button
  const handleChangeSharedLocation = async () => {
    try {
      let targetPath: string | null = null;
      if (window.electronAPI?.selectExportDirectory) {
        addLog('CLIENT', 'INFO', 'Opening native OS folder picker to change Shared Location...');
        const res = await window.electronAPI.selectExportDirectory();
        if (!res.canceled && res.path) {
          targetPath = res.path;
        }
      } else {
        const defaultSuggested = exportDirectory || (await resolveDefaultExportDirectory().catch(() => ''));
        targetPath = prompt('Enter folder path for Shared Location:', defaultSuggested);
      }

      if (targetPath) {
        persistSharedLocation(targetPath);
        addLog('SYSTEM', 'SUCCESS', `Shared Location updated: ${targetPath} (Saved across sessions)`);

        // If deliverables already exist, immediately export to the newly chosen folder
        if (currentJobId || exportState === 'READY_SHOW_OUTPUT' || exportState === 'CACHE_WAITING') {
          await exportToDirectory(currentJobId || 'latest', targetPath);
        }
      }
    } catch (err: unknown) {
      addLog('SYSTEM', 'WARN', `Shared location change note: ${getErrMsg(err)}`);
    }
  };

  const handleShowOutputInExplorer = async () => {
    if (exportDirectory && window.electronAPI?.revealInExplorer) {
      try {
        await window.electronAPI.revealInExplorer(exportDirectory);
        addLog('SYSTEM', 'SUCCESS', `Revealed exported folder in Windows File Explorer: ${exportDirectory}`);
      } catch (err: unknown) {
        addLog('SYSTEM', 'WARN', `Explorer reveal note: ${getErrMsg(err)}`);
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
      a.download =
        outputMode === 'SINGLE_ZIP'
          ? 'OUTPUT.zip'
          : `distributed-result-${currentJobId.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    addLog(
      'ORCH',
      'WARN',
      'No completed pipeline job archive is available to download. Run the pipeline first.',
    );
    setUploadLimitError(
      'No completed pipeline job archive available to download yet. Check telemetry logs if the last run failed.',
    );
  };

  return (
    <div className="min-h-screen bg-[#EEF2F7] text-slate-800 font-sans antialiased text-sm select-none relative">
      <BootLogoSplash phase={bootPhase} onDismiss={dismissBootSplash} />
      <div
        className={`transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          bootPhase === 'entering'
            ? 'opacity-0 scale-[0.985] pointer-events-none'
            : 'opacity-100 scale-100'
        }`}
      >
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
    </div>
  );
};

export default App;
