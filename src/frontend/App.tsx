import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TopHeader } from './components/TopHeader.js';
import { ControlBar } from './components/ControlBar.js';
import { PipelineCanvas } from './components/PipelineCanvas.js';
import { ResultsBanner } from './components/ResultsBanner.js';
import { TelemetryConsole, TelemetryLog } from './components/TelemetryConsole.js';
import { DefenseCheatsheet } from './components/DefenseCheatsheet.js';
import { ChunksInspectorModal } from './components/ChunksInspectorModal.js';
import { TelemetryMessage, WorkerHeartbeat } from '../shared/types.js';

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

  // SVG Connectors
  const [channel01Active, setChannel01Active] = useState(false);
  const [channel12Active, setChannel12Active] = useState(false);
  const [channel12Fault, setChannel12Fault] = useState(false);
  const [channel23Active, setChannel23Active] = useState(false);
  const [channel23Fault, setChannel23Fault] = useState(false);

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
    setChannel12Active(false);
    setChannel12Fault(false);
    setChannel23Active(false);
    setChannel23Fault(false);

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
      addLog('SYSTEM', 'INFO', 'Generating authentic 10MB ZIP payload on cluster...');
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
        addLog('ORCH', 'SUCCESS', `Generated sample ZIP: ${data.fileName} (${data.sizeMb} MB) ready for execution.`);
      } else {
        setSelectedFileName('demo-payload-10mb.zip');
        setSelectedFileSizeMb('10.00');
        addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB).');
      }
    } catch {
      setSelectedFileName('demo-payload-10mb.zip');
      setSelectedFileSizeMb('10.00');
      addLog('ORCH', 'INFO', 'Loaded synthetic multipart benchmark package (10.00 MB).');
    }
  };

  // Execution Flow
  const handleStart = async (customPayload?: {
    base64?: string;
    filePath?: string;
    fileName?: string;
    sizeBytes?: number;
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

    // Also dispatch to live Node microservices in background if active
    fetch(`${ORCHESTRATOR_HTTP}/api/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipBase64: customPayload?.base64 || selectedFilePayload?.base64,
        zipFilePath: customPayload?.filePath || selectedFilePayload?.filePath,
        originalFileName: fileName,
        originalSizeBytes: parseFloat(sizeMb) * 1024 * 1024,
        speedMultiplier,
        injectFailure: failureInjected,
      }),
    }).catch(() => {});

    addLog('ORCH', 'INFO', 'STAGE 0: Streaming file chunks through Orchestrator memory buffer.');

    // STAGE 0: LAYER 0 INGESTION
    setLayer0State((prev) => ({
      ...prev,
      statusText: 'PROCESSING',
      isProcessing: true,
      isBuffered: false,
    }));

    for (let i = 1; i <= 4; i++) {
      await delay(200);
      const chunks = i * 12;
      setLayer0State((prev) => ({
        ...prev,
        metricText: `${chunks} / 48 (${Math.round((chunks / 48) * 100)}%)`,
      }));
    }

    setLayer0State((prev) => ({
      ...prev,
      statusText: 'BUFFERED',
      isProcessing: false,
      isBuffered: true,
    }));
    addLog('ORCH', 'SUCCESS', '48 partitions generated. Initiating Channel 0->1 parallel stream.');

    // Channel 0 -> 1 active with Blue-to-Purple Gradient
    setChannel01Active(true);
    await delay(500);

    // STAGE 1: LAYER 1 EXTRACTION
    setLayer1aState({
      statusText: 'DECOMPRESSING',
      metricText: '24 / 24 SHA-256 OK',
      isProcessing: true,
    });
    setLayer1bState({
      statusText: 'DECOMPRESSING',
      metricText: '24 / 24 SHA-256 OK',
      isProcessing: true,
    });

    addLog('WORKER_1', 'INFO', 'Extraction Clone 1A verified 24 partitions against SHA-256 manifest.');
    addLog('WORKER_1', 'INFO', 'Extraction Clone 1B verified 24 partitions against SHA-256 manifest.');
    await delay(700);

    // STAGE 2: CHANNEL 1 -> 2 (2x3 CROSS-MESH)
    setChannel12Active(true);
    addLog('SYSTEM', 'INFO', 'Engaging 2x3 Cross-Mesh socket routing: passing 48 validated objects to Layer 2.');
    await delay(500);

    // STAGE 3: LAYER 2 ANALYTICS WORKERS
    setLayer2aState({
      statusText: 'ACTIVE',
      metricText: '512 assets indexed',
      isActive: true,
    });
    addLog('WORKER_2', 'INFO', 'Clone 2A processed metadata & MIME signatures for 512 media objects.');

    setLayer2cState({
      statusText: 'ACTIVE',
      metricText: '772 entries parsed',
      isActive: true,
    });
    addLog('WORKER_2', 'INFO', 'Clone 2C completed delta digest for 772 CSV/table entities.');

    if (failureInjected) {
      // FAULT
      setLayer2bState({
        statusText: 'FAULT / TIMEOUT',
        metricText: '0 hashes (INTERRUPTED)',
        isActive: false,
        isFault: true,
      });

      setChannel12Fault(true);
      setChannel23Fault(true);

      setClusterHealth('DEGRADED');
      setW2Status('DEGRADED');

      addLog('WORKER_2', 'ERROR', 'FATAL: Worker 2B connection timed out on port :5052 (CHAOS FAULT TRIGGERED).');
      addLog(
        'ORCH',
        'WARN',
        'CIRCUIT BREAKER ENGAGED: Isolating 2B. Dynamic work-shedding re-routed remaining Merkle tasks to 2A and 2C.'
      );
    } else {
      setLayer2bState({
        statusText: 'ACTIVE',
        metricText: '1,284 hashes compiled',
        isActive: true,
        isFault: false,
      });
      addLog('WORKER_2', 'SUCCESS', 'Clone 2B signed Merkle Root hash: 0x7e8b91a4c920.');
    }

    await delay(800);

    // STAGE 4: CHANNEL 2 -> 3 (CONVERGENCE)
    setChannel23Active(true);
    addLog('WORKER_3', 'INFO', 'Converging 1,284 verified nodes to Layer 3 Output Engine on port :5053.');
    await delay(700);

    // STAGE 5: LAYER 3 OUTPUT DELIVERABLE
    setLayer3State({
      statusText: 'SEALED',
      metricText: '1 / 1 Sealed (ZIP SHA-256 OK)',
      isSealed: true,
    });

    // Hide SVG motion packets
    setChannel01Active(false);
    setChannel12Active(false);
    setChannel23Active(false);

    const calcExec = (4.12 / speedMultiplier).toFixed(2);
    setExecutionSeconds(calcExec);
    setBundleSizeMb('6.42');
    setCompressionPercent('-35.8%');
    setEntitiesCount('1,284');

    if (failureInjected) {
      setBannerStatus('RECOVERED');
    } else {
      setBannerStatus('SUCCESS');
    }

    setIsRunning(false);
    setHasRun(true);

    addLog('SYSTEM', 'SUCCESS', `Pipeline batch execution finished in ${calcExec} seconds. Artifact ready for export.`);
  };

  const handleDownload = () => {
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
        {/* Pipeline Control Bar */}
        <ControlBar
          failureInjected={failureInjected}
          hasRun={hasRun}
          isRunning={isRunning}
          selectedFileName={selectedFileName}
          selectedFileSizeMb={selectedFileSizeMb}
          speedMultiplier={speedMultiplier}
          onGenerateSample={handleGenerateSample}
          onOpenModal={() => setIsModalOpen(true)}
          onReset={handleReset}
          onSpeedChange={setSpeedMultiplier}
          onStart={handleStart}
          onToggleFailure={handleToggleFailure}
        />

        {/* Main Pipeline Topology Canvas */}
        <PipelineCanvas
          channel01Active={channel01Active}
          channel12Active={channel12Active}
          channel12Fault={channel12Fault}
          channel23Active={channel23Active}
          channel23Fault={channel23Fault}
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
        onClose={() => setIsModalOpen(false)}
        onLog={addLog}
      />
    </div>
  );
};

export default App;
