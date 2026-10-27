import React, { useState, useEffect, useRef } from 'react';
import { ConnectorState, LogEntry, NodeStatus, PackagedResult, TelemetryMessage, WorkerHeartbeat } from '../shared/types.js';
import { ClusterStatusHeader } from './components/ClusterStatusHeader.js';
import { ControlBar } from './components/ControlBar.js';
import { PipelineCanvas } from './components/PipelineCanvas.js';
import { OutputCard } from './components/OutputCard.js';
import { TelemetryConsole } from './components/TelemetryConsole.js';

const ORCHESTRATOR_HTTP = 'http://localhost:5000';
const ORCHESTRATOR_WS = 'ws://localhost:5000';

export const App: React.FC = () => {
  const [nodeStates, setNodeStates] = useState<{
    upload: NodeStatus;
    worker1: NodeStatus;
    worker2: NodeStatus;
    worker3: NodeStatus;
    output: NodeStatus;
  }>({
    upload: 'idle',
    worker1: 'idle',
    worker2: 'idle',
    worker3: 'idle',
    output: 'idle',
  });

  const [connectorStates, setConnectorStates] = useState<{
    'connector-upload-w1': ConnectorState;
    'connector-w1-w2': ConnectorState;
    'connector-w2-w3': ConnectorState;
    'connector-w3-output': ConnectorState;
  }>({
    'connector-upload-w1': 'idle',
    'connector-w1-w2': 'idle',
    'connector-w2-w3': 'idle',
    'connector-w3-output': 'idle',
  });

  const [workers, setWorkers] = useState<WorkerHeartbeat[]>([
    { nodeId: 'worker-5001', name: 'Worker 1 (Extractor)', port: 5001, status: 'idle', memoryMb: 42, uptimeSeconds: 10 },
    { nodeId: 'worker-5002', name: 'Worker 2 (Transformer)', port: 5002, status: 'idle', memoryMb: 58, uptimeSeconds: 10 },
    { nodeId: 'worker-5003', name: 'Worker 3 (Packager)', port: 5003, status: 'idle', memoryMb: 39, uptimeSeconds: 10 },
  ]);

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'init-1',
      timestamp: new Date().toLocaleTimeString(),
      source: 'SYSTEM',
      level: 'info',
      message: 'Distributed Pipeline Visualizer initialized. Standby mode.',
    },
  ]);

  const [completedResult, setCompletedResult] = useState<PackagedResult | null>(null);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [failureInjected, setFailureInjected] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>('demo-payload-10mb.zip');
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState<string | null>('10.00');
  const [selectedFilePayload, setSelectedFilePayload] = useState<{ base64?: string; filePath?: string } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isConnectedWs, setIsConnectedWs] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  // Connect to WebSocket
  useEffect(() => {
    let active = true;

    const connect = () => {
      try {
        const ws = new WebSocket(ORCHESTRATOR_WS);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!active) return;
          setIsConnectedWs(true);
          console.log('[WebSocket] Connected to Orchestrator Hub');
        };

        ws.onmessage = (event) => {
          if (!active) return;
          try {
            const message: TelemetryMessage = JSON.parse(event.data);
            handleIncomingTelemetry(message);
          } catch (err) {
            console.error('Failed to parse telemetry event', err);
          }
        };

        ws.onclose = () => {
          if (!active) return;
          setIsConnectedWs(false);
          setTimeout(connect, 2000);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      active = false;
      wsRef.current?.close();
    };
  }, []);

  const handleIncomingTelemetry = (msg: TelemetryMessage) => {
    switch (msg.type) {
      case 'NODE_STATUS_CHANGE': {
        const { nodeId, status } = msg.data;
        setNodeStates((prev) => ({
          ...prev,
          [nodeId]: status,
        }));
        break;
      }
      case 'CONNECTOR_STATUS_CHANGE': {
        const { connectorId, state } = msg.data;
        setConnectorStates((prev) => ({
          ...prev,
          [connectorId]: state,
        }));
        break;
      }
      case 'CONSOLE_LOG': {
        setLogs((prev) => [...prev.slice(-300), msg.data]);
        break;
      }
      case 'HEARTBEAT_BATCH': {
        if (Array.isArray(msg.data)) {
          setWorkers(msg.data);
        }
        break;
      }
      case 'JOB_COMPLETED': {
        setCompletedResult(msg.data);
        setIsRunning(false);
        setNodeStates((prev) => ({ ...prev, output: 'completed' }));
        break;
      }
      case 'JOB_FAILED': {
        setIsRunning(false);
        break;
      }
      case 'RESET_STATE': {
        resetLocalState();
        break;
      }
    }
  };

  const resetLocalState = () => {
    setNodeStates({
      upload: 'idle',
      worker1: 'idle',
      worker2: 'idle',
      worker3: 'idle',
      output: 'idle',
    });
    setConnectorStates({
      'connector-upload-w1': 'idle',
      'connector-w1-w2': 'idle',
      'connector-w2-w3': 'idle',
      'connector-w3-output': 'idle',
    });
    setCompletedResult(null);
    setIsRunning(false);
  };

  const handleStart = async (customPayload?: { base64?: string; filePath?: string; fileName?: string; sizeBytes?: number }) => {
    if (isRunning) return;

    resetLocalState();
    setIsRunning(true);
    setNodeStates((prev) => ({ ...prev, upload: 'processing' }));

    const fileName = customPayload?.fileName || selectedFileName || 'sample-payload-10mb.zip';
    const sizeMb = customPayload?.sizeBytes
      ? (customPayload.sizeBytes / 1024 / 1024).toFixed(2)
      : selectedFileSizeMb || '10.00';

    setSelectedFileName(fileName);
    setSelectedFileSizeMb(sizeMb);

    try {
      const response = await fetch(`${ORCHESTRATOR_HTTP}/api/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zipBase64: customPayload?.base64 || selectedFilePayload?.base64,
          zipFilePath: customPayload?.filePath || selectedFilePayload?.filePath,
          originalFileName: fileName,
          originalSizeBytes: customPayload?.sizeBytes || (parseFloat(sizeMb) * 1024 * 1024),
          speedMultiplier,
          injectFailure: failureInjected,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to initiate pipeline job on Orchestrator');
      }
    } catch (error: any) {
      setIsRunning(false);
      setLogs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          timestamp: new Date().toLocaleTimeString(),
          source: 'SYSTEM',
          level: 'error',
          message: `Job initialization failed: ${error.message}`,
        },
      ]);
    }
  };

  const handleGenerateSample = async () => {
    try {
      setLogs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          timestamp: new Date().toLocaleTimeString(),
          source: 'SYSTEM',
          level: 'info',
          message: 'Generating authentic 10MB ZIP payload on cluster...',
        },
      ]);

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
        setLogs((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            timestamp: new Date().toLocaleTimeString(),
            source: 'SYSTEM',
            level: 'success',
            message: `Generated sample ZIP: ${data.fileName} (${data.sizeMb} MB) ready for execution.`,
          },
        ]);
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleReset = async () => {
    resetLocalState();
    try {
      await fetch(`${ORCHESTRATOR_HTTP}/api/reset`, { method: 'POST' });
    } catch {
      // ignore
    }
  };

  const handleToggleFailure = (enabled: boolean) => {
    setFailureInjected(enabled);
    setLogs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        timestamp: new Date().toLocaleTimeString(),
        source: 'SYSTEM',
        level: enabled ? 'warn' : 'info',
        message: enabled
          ? '⚠ FAULT INJECTION ARMED: Worker 2 will simulate process timeout / error during next run (turns Red).'
          : 'Fault injection disarmed. Pipeline will execute normally.',
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-darkbg text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <ClusterStatusHeader workers={workers} isConnectedWs={isConnectedWs} />

      {/* Main Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-6 space-y-6">
        {/* Defense Controls Bar */}
        <ControlBar
          onStart={handleStart}
          onGenerateSample={handleGenerateSample}
          onReset={handleReset}
          onToggleFailure={handleToggleFailure}
          speedMultiplier={speedMultiplier}
          onSpeedChange={setSpeedMultiplier}
          isRunning={isRunning}
          failureInjected={failureInjected}
          selectedFileName={selectedFileName}
          selectedFileSizeMb={selectedFileSizeMb}
        />

        {/* Interactive SVG Flowchart Canvas with Blue / Grey / Light Green / Red State Machine */}
        <PipelineCanvas
          nodeStates={nodeStates}
          connectorStates={connectorStates}
          metrics={{
            worker1Memory: workers.find((w) => w.port === 5001)?.memoryMb,
            worker2Memory: workers.find((w) => w.port === 5002)?.memoryMb,
            worker3Memory: workers.find((w) => w.port === 5003)?.memoryMb,
          }}
        />

        {/* Output Card (Appears upon pipeline completion) */}
        {completedResult && (
          <OutputCard result={completedResult} onClose={() => setCompletedResult(null)} />
        )}

        {/* Split Telemetry Console & Defense Architecture Guide */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <TelemetryConsole logs={logs} onClear={() => setLogs([])} />
          </div>

          {/* Defense Quick Reference Guide */}
          <div className="bg-[#090d16] border border-slate-800/80 rounded-xl p-4 shadow-lg flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold font-mono tracking-wider text-blue-400 uppercase mb-2 flex items-center gap-1.5">
                <span>🛡</span> Technical Defense Cheatsheet (PD-101)
              </h3>
              <div className="space-y-2 text-[11px] text-slate-300">
                <div className="p-2 bg-slate-900/60 rounded border border-slate-800/60">
                  <span className="font-bold text-slate-100 block">Q1: Why is this distributed?</span>
                  <span className="text-slate-400">
                    Runs 4 decoupled processes on separate ports (`5000` to `5003`) with isolated memory spaces that communicate across network protocols.
                  </span>
                </div>
                <div className="p-2 bg-slate-900/60 rounded border border-slate-800/60">
                  <span className="font-bold text-slate-100 block">Q2: How do they communicate?</span>
                  <span className="text-slate-400">
                    HTTP REST for sequential payload transitions + WebSocket streaming for real-time telemetry to the UI.
                  </span>
                </div>
                <div className="p-2 bg-slate-900/60 rounded border border-slate-800/60">
                  <span className="font-bold text-slate-100 block">Q3: How is fault tolerance shown?</span>
                  <span className="text-slate-400">
                    Click "Inject Failure": Connector stalls, Node 2 lights up <span className="text-alertred font-bold">Red</span>, and errors stream without crashing the UI.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-800/80 text-[10px] text-slate-500 font-mono text-center">
              Electron Desktop App • 2-Layer Distributed Architecture
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
