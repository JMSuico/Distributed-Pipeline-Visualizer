import express from 'express';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { LogEntry, NodeStatus, TelemetryMessage, WorkerHeartbeat } from '../../shared/types.js';
import { PipelineRunner } from './pipeline-runner.js';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const PORT = Number(process.env.PORT) || 5000;
const WORKER1_URL = process.env.WORKER1_URL || 'http://localhost:5001';
const WORKER2_URL = process.env.WORKER2_URL || 'http://localhost:5002';
const WORKER3_URL = process.env.WORKER3_URL || 'http://localhost:5003';

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

const clients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.send(
    JSON.stringify({
      type: 'CONSOLE_LOG',
      timestamp: Date.now(),
      data: {
        id: crypto.randomUUID(),
        timestamp: new Date().toLocaleTimeString(),
        source: 'ORCHESTRATOR',
        level: 'info',
        message: 'Client connected to Distributed Telemetry Hub.',
      },
    })
  );

  ws.on('close', () => {
    clients.delete(ws);
  });
});

function broadcast(type: string, data: any) {
  const message: TelemetryMessage = {
    type: type as any,
    timestamp: Date.now(),
    data,
  };
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function log(source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM', level: 'info' | 'warn' | 'error' | 'success', message: string) {
  const entry: LogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toLocaleTimeString(),
    source,
    level,
    message,
  };
  broadcast('CONSOLE_LOG', entry);
}

const runner = new PipelineRunner({ broadcast, log }, { w1: WORKER1_URL, w2: WORKER2_URL, w3: WORKER3_URL });

app.post('/api/telemetry', (req, res) => {
  const { type, data, source = 'SYSTEM' } = req.body;
  broadcast(type, data);
  if (data?.message) {
    log(source, data.status === 'error' ? 'error' : 'info', data.message);
  }
  res.json({ received: true });
});

app.get('/api/health', async (req, res) => {
  const checkWorker = async (url: string, name: string, port: number): Promise<WorkerHeartbeat> => {
    try {
      const resp = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
      if (resp.ok) {
        const d = (await resp.json()) as any;
        return {
          nodeId: d.nodeId || `worker-${port}`,
          name: d.name || name,
          port,
          status: d.status || 'idle',
          memoryMb: d.memoryMb || 0,
          uptimeSeconds: d.uptimeSeconds || 0,
        };
      }
    } catch {
      // offline
    }
    return {
      nodeId: `worker-${port}`,
      name,
      port,
      status: 'offline',
      memoryMb: 0,
      uptimeSeconds: 0,
    };
  };

  const [w1, w2, w3] = await Promise.all([
    checkWorker(WORKER1_URL, 'Worker 1: Extractor', 5001),
    checkWorker(WORKER2_URL, 'Worker 2: Transformer', 5002),
    checkWorker(WORKER3_URL, 'Worker 3: Packager', 5003),
  ]);

  const mem = process.memoryUsage();
  const orchestratorStatus: WorkerHeartbeat = {
    nodeId: 'orchestrator',
    name: 'Orchestrator Hub',
    port: PORT,
    status: 'idle',
    memoryMb: Math.round(mem.heapUsed / 1024 / 1024),
    uptimeSeconds: Math.floor(process.uptime()),
  };

  res.json({
    orchestrator: orchestratorStatus,
    workers: [w1, w2, w3],
    allOnline: w1.status !== 'offline' && w2.status !== 'offline' && w3.status !== 'offline',
  });
});

app.post('/api/generate-sample-zip', async (req, res) => {
  try {
    const sizeMb = Number(req.body.sizeMb) || 10;
    const tempDir = path.resolve(process.cwd(), 'temp', 'samples');
    fs.mkdirSync(tempDir, { recursive: true });

    const zip = new AdmZip();
    const targetBytes = sizeMb * 1024 * 1024;
    let accumulatedBytes = 0;
    let fileIndex = 1;

    while (accumulatedBytes < targetBytes) {
      const chunkSize = Math.min(1024 * 1024, targetBytes - accumulatedBytes);
      const buffer = crypto.randomBytes(chunkSize);
      zip.addFile(`sample_data_partition_${fileIndex}.bin`, buffer);
      accumulatedBytes += chunkSize;
      fileIndex++;
    }

    zip.addFile('manifest.txt', Buffer.from(`Sample 10MB ZIP Generated for Distributed Computing Demo\nDate: ${new Date().toISOString()}`, 'utf-8'));
    zip.addFile('records.csv', Buffer.from('id,service,metric,status\n1,node1,99.2,OK\n2,node2,98.5,OK\n3,node3,99.9,OK', 'utf-8'));

    const sampleFileName = `sample-${sizeMb}mb-${Date.now()}.zip`;
    const sampleFilePath = path.join(tempDir, sampleFileName);
    zip.writeZip(sampleFilePath);

    const stats = fs.statSync(sampleFilePath);
    res.json({
      success: true,
      filePath: sampleFilePath,
      fileName: sampleFileName,
      sizeBytes: stats.size,
      sizeMb: (stats.size / 1024 / 1024).toFixed(2),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/jobs', async (req, res) => {
  const { zipBase64, zipFilePath, speedMultiplier = 1, injectFailure = false, originalFileName = 'upload.zip', originalSizeBytes } = req.body;

  const jobId = crypto.randomUUID();
  res.json({ success: true, jobId, message: 'Pipeline initiated' });

  runner.runPipeline({
    jobId,
    zipBase64,
    zipFilePath,
    speedMultiplier,
    injectFailure,
    originalFileName,
    originalSizeBytes,
  });
});

app.get('/api/download/:jobId', (req, res) => {
  const { jobId } = req.params;
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId, 'output');
  if (!fs.existsSync(jobDir)) {
    return res.status(404).send('Job output not found');
  }

  const files = fs.readdirSync(jobDir);
  const zipFile = files.find((f) => f.endsWith('.zip'));
  if (!zipFile) {
    return res.status(404).send('ZIP artifact not found');
  }

  res.download(path.join(jobDir, zipFile), zipFile);
});

app.post('/api/reset', (req, res) => {
  broadcast('RESET_STATE', {});
  log('SYSTEM', 'info', 'System reset to idle standby mode.');
  res.json({ success: true });
});

setInterval(async () => {
  try {
    const check = async (url: string, id: string, name: string, port: number) => {
      try {
        const resp = await fetch(`${url}/health`, { signal: AbortSignal.timeout(800) });
        if (resp.ok) {
          const d = (await resp.json()) as any;
          return { nodeId: id, name, port, status: d.status as NodeStatus, memoryMb: d.memoryMb, uptimeSeconds: d.uptimeSeconds };
        }
      } catch {}
      return { nodeId: id, name, port, status: 'offline' as NodeStatus, memoryMb: 0, uptimeSeconds: 0 };
    };

    const [w1, w2, w3] = await Promise.all([
      check(WORKER1_URL, 'worker1', 'Worker 1: Extractor', 5001),
      check(WORKER2_URL, 'worker2', 'Worker 2: Transformer', 5002),
      check(WORKER3_URL, 'worker3', 'Worker 3: Packager', 5003),
    ]);

    broadcast('HEARTBEAT_BATCH', [w1, w2, w3]);
  } catch {
    // ignore
  }
}, 3000);

server.listen(PORT, () => {
  console.log(`[Orchestrator Hub] Running on http://localhost:${PORT}`);
  console.log(`[WebSocket Telemetry Hub] Listening on ws://localhost:${PORT}`);
});

export default app;
