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
import { analyzeFileNames, extractZipFileNames } from '../../shared/file-categories.js';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const PORT = Number(process.env.PORT) || 5050;
const WORKER1_URL = process.env.WORKER1_URL || 'http://localhost:5051';
const WORKER2_URL = process.env.WORKER2_URL || 'http://localhost:5052';
const WORKER3_URL = process.env.WORKER3_URL || 'http://localhost:5053';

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
    checkWorker(WORKER1_URL, 'Worker 1: Extractor', 5051),
    checkWorker(WORKER2_URL, 'Worker 2: Transformer', 5052),
    checkWorker(WORKER3_URL, 'Worker 3: Packager', 5053),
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
    const fileNames: string[] = [];

    // 1. Code files (.cs, .py, .java, .ts, .tsx, .c, .php, .rtx)
    const codeFiles = [
      { name: 'PipelineRouter.cs', content: '// C# Enterprise Pipeline Router\nnamespace Cluster {\n  public class Router { public void Dispatch() {} }\n}' },
      { name: 'data_processor.py', content: '# Python ETL Data Processor\nimport os\ndef process():\n    return [x**2 for x in range(100)]' },
      { name: 'ClusterOrchestrator.java', content: '// Java Parallel Synchronization Node\npublic class ClusterOrchestrator {\n  public static void main(String[] args) {}\n}' },
      { name: 'TelemetryClient.ts', content: 'export interface Heartbeat { port: number; status: string; }' },
      { name: 'DashboardView.tsx', content: 'import React from "react";\nexport const Dashboard = () => <div>Active</div>;' },
      { name: 'native_worker.c', content: '#include <stdio.h>\nint main() { printf("Worker OK\\n"); return 0; }' },
      { name: 'api_gateway.php', content: '<?php echo json_encode(["status" => "online", "port" => 5050]);' },
      { name: 'stream_protocol.rtx', content: 'RTX STREAM SPECIFICATION V1.0 - HIGH THROUGHPUT' },
    ];
    for (const f of codeFiles) {
      zip.addFile(f.name, Buffer.from(f.content, 'utf-8'));
      fileNames.push(f.name);
    }

    // 2. Digital format files (.pdf, .docx, .xlsx, .pub, .txt, .md)
    const docFiles = [
      { name: 'System_Architecture_Whitepaper.pdf', content: '%PDF-1.4 Distributed Pipeline Whitepaper Specifications' },
      { name: 'Q3_Distributed_Metrics.docx', content: 'PK\x03\x04 Document XML Container for Quarterly Engineering Metrics' },
      { name: 'Telemetry_Cost_Model.xlsx', content: 'PK\x03\x04 Spreadsheet Ledger of Microservice Throughput and Latency' },
      { name: 'Cluster_Deployment_Guide.pub', content: 'Enterprise Publisher Document for Server Clustering' },
      { name: 'README.md', content: '# Distributed Pipeline Visualizer\nMulti-layer parallel processing demo.' },
      { name: 'Pipeline_Notes.txt', content: 'All workers isolated on loopback ports 5050 - 5053.' },
    ];
    for (const f of docFiles) {
      zip.addFile(f.name, Buffer.from(f.content, 'utf-8'));
      fileNames.push(f.name);
    }

    // 3. Image format files (.png, .jpg, .jpeg, .webp)
    const imageFiles = [
      { name: 'cluster_topology.png', content: '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR Mock PNG Header' },
      { name: 'latency_histogram.jpg', content: '\xff\xd8\xff\xe0\x00\x10JFIF Mock JPEG Header' },
      { name: 'system_flow.jpeg', content: '\xff\xd8\xff\xdb\x00C Mock JPEG Image Flow' },
      { name: 'bento_preview.webp', content: 'RIFF WEBPVP8 Mock WebP Image File' },
    ];
    for (const f of imageFiles) {
      zip.addFile(f.name, Buffer.from(f.content, 'utf-8'));
      fileNames.push(f.name);
    }

    // 4. Video format files (.mp4, .mov, .webm)
    const videoFiles = [
      { name: 'failover_simulation.mp4', content: '\x00\x00\x00\x18ftypmp42 Mock MP4 Video Container' },
      { name: 'demo_screen_recording.mov', content: '\x00\x00\x00\x14ftypqt  Mock QuickTime MOV Video' },
      { name: 'mesh_piping.webm', content: '\x1a\x45\xdf\xa3 Mock WebM Matroska Video Stream' },
    ];
    for (const f of videoFiles) {
      zip.addFile(f.name, Buffer.from(f.content, 'utf-8'));
      fileNames.push(f.name);
    }

    // 5. Audio / music format files (.mp3, .wav, .m4a)
    const audioFiles = [
      { name: 'alert_notification.mp3', content: 'ID3\x03\x00\x00\x00\x00Mock MP3 Audio Frame' },
      { name: 'chime_success.wav', content: 'RIFF WAVEfmt  Mock WAV Audio Header' },
      { name: 'pod_status_beacon.m4a', content: '\x00\x00\x00\x20ftypM4A Mock AAC/M4A Audio Stream' },
    ];
    for (const f of audioFiles) {
      zip.addFile(f.name, Buffer.from(f.content, 'utf-8'));
      fileNames.push(f.name);
    }

    // 6. Binary & archive files (.bin, .dat, .csv)
    zip.addFile('manifest.txt', Buffer.from(`Sample 10MB ZIP Generated for Distributed Computing Demo\nDate: ${new Date().toISOString()}`, 'utf-8'));
    zip.addFile('records.csv', Buffer.from('id,service,metric,status\n1,node1,99.2,OK\n2,node2,98.5,OK\n3,node3,99.9,OK', 'utf-8'));
    fileNames.push('manifest.txt', 'records.csv');

    // Fill the remainder with partitioned binary files to reach targetBytes
    let accumulatedBytes = 15000;
    let partitionIdx = 1;
    while (accumulatedBytes < targetBytes) {
      const chunkSize = Math.min(1024 * 1024, targetBytes - accumulatedBytes);
      const buffer = crypto.randomBytes(chunkSize);
      const partName = `sample_data_partition_${partitionIdx}.bin`;
      zip.addFile(partName, buffer);
      fileNames.push(partName);
      accumulatedBytes += chunkSize;
      partitionIdx++;
    }

    const sampleFileName = `sample-${sizeMb}mb-${Date.now()}.zip`;
    const sampleFilePath = path.join(tempDir, sampleFileName);
    zip.writeZip(sampleFilePath);

    const stats = fs.statSync(sampleFilePath);
    const analysis = analyzeFileNames(fileNames);

    log(
      'ORCHESTRATOR',
      'success',
      `Sample archive generated: ${fileNames.length} files across ${analysis.distinctCategoriesCount} format categories. Dynamic scaling: L1 (${analysis.l1Clones} Clones) -> L2 (${analysis.l2Clones} Clones) -> L3 (${analysis.l3Clones} Clones).`
    );

    res.json({
      success: true,
      filePath: sampleFilePath,
      fileName: sampleFileName,
      sizeBytes: stats.size,
      sizeMb: (stats.size / 1024 / 1024).toFixed(2),
      filesCount: fileNames.length,
      categoriesCount: analysis.distinctCategoriesCount,
      categories: analysis.categories,
      activeFolders: analysis.activeFolderCount,
      l1Clones: analysis.l1Clones,
      l2Clones: analysis.l2Clones,
      l3Clones: analysis.l3Clones,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/inspect-zip', async (req, res) => {
  try {
    const { zipBase64, zipFilePath } = req.body;
    let entries: string[] = [];

    if (zipFilePath && fs.existsSync(zipFilePath)) {
      const isNonZip = /\.(rar|tar|gz|7z)$/i.test(zipFilePath);
      if (isNonZip && process.platform === 'win32') {
        try {
          const { execSync } = await import('node:child_process');
          const raw = execSync(`tar -tf "${zipFilePath}"`, { encoding: 'utf-8', timeout: 8000 });
          entries = raw
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter((s) => s && !s.endsWith('/'));
        } catch (err) {
          console.warn('Native tar listing failed for non-zip archive:', err);
        }
      }

      if (entries.length === 0) {
        const stat = fs.statSync(zipFilePath);
        if (stat.size <= 50 * 1024 * 1024) {
          try {
            const zip = new AdmZip(zipFilePath);
            entries = zip.getEntries().filter((e) => !e.isDirectory).map((e) => e.entryName);
          } catch {
            // fallback below
          }
        }
        if (entries.length === 0) {
          // Large file (up to 10GB): read only the last 2MB tail via file descriptor
          const fd = fs.openSync(zipFilePath, 'r');
          try {
            const tailSize = Math.min(stat.size, 2 * 1024 * 1024);
            const tailBuffer = Buffer.alloc(tailSize);
            fs.readSync(fd, tailBuffer, 0, tailSize, stat.size - tailSize);
            entries = extractZipFileNames(new Uint8Array(tailBuffer));
          } finally {
            fs.closeSync(fd);
          }
        }
      }
    } else if (zipBase64) {
      const buffer = Buffer.from(zipBase64, 'base64');
      const zip = new AdmZip(buffer);
      entries = zip.getEntries().filter((e) => !e.isDirectory).map((e) => e.entryName);
    } else {
      return res.status(400).json({ success: false, error: 'No valid ZIP buffer or zipFilePath provided' });
    }

    const analysis = analyzeFileNames(entries);

    res.json({
      success: true,
      fileNames: entries,
      analysis,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/jobs', async (req, res) => {
  const {
    zipBase64,
    zipFilePath,
    speedMultiplier = 1,
    injectFailure = false,
    originalFileName = 'upload.zip',
    originalSizeBytes,
    outputMode = 'SEPARATE_ZIPS',
  } = req.body;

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
    outputMode,
  });
});

app.get('/api/download/:jobId', (req, res) => {
  const { jobId } = req.params;
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId, 'output');
  if (!fs.existsSync(jobDir)) {
    return res.status(404).send('Job output not found');
  }

  const files = fs.readdirSync(jobDir);
  const zipFile =
    files.find((f) => f === 'OUTPUT.zip') ||
    files.find((f) => f.startsWith('distributed-result-')) ||
    files.find((f) => f.endsWith('.zip'));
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

app.post('/api/export-destination', async (req, res) => {
  try {
    const { destinationPath, reveal = true } = req.body;
    let jobId = req.body.jobId;
    if (!destinationPath) {
      return res.status(400).json({ success: false, error: 'Missing destinationPath parameter' });
    }

    const jobsBaseDir = path.resolve(process.cwd(), 'temp', 'jobs');
    if (!jobId || jobId === 'latest') {
      if (fs.existsSync(jobsBaseDir)) {
        const jobs = fs.readdirSync(jobsBaseDir).filter((d) => fs.existsSync(path.join(jobsBaseDir, d, 'output')));
        if (jobs.length > 0) {
          jobs.sort(
            (a, b) =>
              fs.statSync(path.join(jobsBaseDir, b, 'output')).mtimeMs -
              fs.statSync(path.join(jobsBaseDir, a, 'output')).mtimeMs
          );
          jobId = jobs[0];
        }
      }
    }

    if (!jobId) {
      return res.status(400).json({ success: false, error: 'No active or recent job found to export' });
    }

    const jobDir = path.resolve(jobsBaseDir, jobId, 'output');
    if (!fs.existsSync(jobDir)) {
      return res.status(404).json({ success: false, error: 'Job output artifact not found' });
    }

    fs.mkdirSync(destinationPath, { recursive: true });
    const files = fs.readdirSync(jobDir);
    const copiedFiles: string[] = [];

    for (const file of files) {
      const src = path.join(jobDir, file);
      const dest = path.join(destinationPath, file);
      fs.copyFileSync(src, dest);
      copiedFiles.push(file);
    }

    broadcast('DESTINATION_EXPORTED', {
      jobId,
      destinationPath,
      copiedFiles,
      timestamp: Date.now(),
    });

    log('ORCHESTRATOR', 'success', `Layer 4 Destination Export completed: ${copiedFiles.length} artifacts written to ${destinationPath}`);

    if (reveal && process.platform === 'win32' && copiedFiles.length > 0) {
      const targetFile = path.join(destinationPath, copiedFiles[0]);
      try {
        const { spawn } = await import('node:child_process');
        spawn('explorer.exe', ['/select,', targetFile], { detached: true, stdio: 'ignore' });
      } catch {
        // non-fatal
      }
    }

    return res.json({ success: true, jobId, destinationPath, copiedFiles });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/reveal-explorer', async (req, res) => {
  try {
    const { filePath } = req.body;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'Target path does not exist' });
    }

    if (process.platform === 'win32') {
      const { spawn } = await import('node:child_process');
      spawn('explorer.exe', [`/select,${filePath}`], { detached: true, stdio: 'ignore' });
    }

    broadcast('EXPLORER_REVEALED', { filePath, timestamp: Date.now() });
    return res.json({ success: true, filePath });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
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
      check(WORKER1_URL, 'worker1', 'Worker 1: Extractor', 5051),
      check(WORKER2_URL, 'worker2', 'Worker 2: Transformer', 5052),
      check(WORKER3_URL, 'worker3', 'Worker 3: Packager', 5053),
    ]);

    broadcast('HEARTBEAT_BATCH', [w1, w2, w3]);
  } catch {
    // ignore
  }
}, 3000);

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  server.listen(PORT, () => {
    console.log(`[Orchestrator Hub] Running on http://localhost:${PORT}`);
    console.log(`[WebSocket Telemetry Hub] Listening on ws://localhost:${PORT}`);
  });
  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Orchestrator Hub] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Orchestrator Hub] Server error:', err);
    }
  });
}

export default app;
