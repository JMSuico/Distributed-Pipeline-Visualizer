import express from 'express';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import multer from 'multer';
import {
  LogEntry,
  NodeStatus,
  PipelineJobRequest,
  SelectedUploadFileInfo,
  TelemetryMessage,
  TelemetryPayload,
  TelemetryType,
  UploadStreamResponse,
  WorkerHeartbeat,
} from '../../shared/types.js';
import { PipelineRunner } from './pipeline-runner.js';
import {
  MAX_TOTAL_ZIP_SIZE_BYTES,
  analyzeFileNames,
  extractZipFileNames,
  parseZipEndMetadata,
  validateZipUploadLimit,
} from '../../shared/file-categories.js';
import {
  assertSafeFsPath,
  assertSafeJobId,
  copyDirectoryArtifacts,
  getErrnoCode,
  getErrorMessage,
  listArchiveEntriesSafely,
  resolveClusterWorkspaceDir,
  resolveJobsBaseDir,
  resolveSafeChildPath,
  resolveSafeJobOutputDir,
} from '../shared/runtime-helpers.js';

interface WorkerHealthPayload {
  nodeId?: string;
  name?: string;
  status?: NodeStatus;
  memoryMb?: number;
  uptimeSeconds?: number;
}

const getUploadTempDir = (): string => path.join(resolveClusterWorkspaceDir(), 'temp', 'uploads');
const MAX_UPLOAD_FILES = 25;
const UPLOAD_CONTENT_LENGTH_HEADROOM_BYTES = 10 * 1024 * 1024;
const INITIAL_ZIP_TAIL_BYTES = 2 * 1024 * 1024;
const MAX_ZIP_TAIL_BYTES = 32 * 1024 * 1024;
const SMALL_ZIP_THRESHOLD_BYTES = 50 * 1024 * 1024;
const ZIP_EOCD_MARGIN_BYTES = 64 * 1024;

const sanitizeUploadFileName = (rawName: string): string => {
  const base = path.basename(rawName || 'upload.zip');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned.length > 0 && cleaned !== '.' && cleaned !== '..' ? cleaned : 'upload.zip';
};

const cleanupUploadedFiles = (files: Express.Multer.File[]): void => {
  for (const file of files) {
    if (file.path) {
      try {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      } catch {
        // Best-effort cleanup of rejected/partial upload
      }
    }
  }
};

const collectDiskPaths = (zipFilePath?: string, zipFilePaths?: string[]): string[] => {
  const paths: string[] = [];
  if (Array.isArray(zipFilePaths)) {
    for (const candidate of zipFilePaths) {
      if (typeof candidate === 'string' && candidate.trim().length > 0 && !paths.includes(candidate)) {
        paths.push(candidate);
      }
    }
  }
  if (typeof zipFilePath === 'string' && zipFilePath.trim().length > 0 && !paths.includes(zipFilePath)) {
    paths.unshift(zipFilePath);
  }
  return paths;
};

const readZipTailEntries = (safeZipPath: string, fileSize: number): string[] => {
  if (fileSize <= 0) {
    return [];
  }
  const fd = fs.openSync(safeZipPath, 'r');
  try {
    const initialSize = Math.min(fileSize, INITIAL_ZIP_TAIL_BYTES);
    const initialBuffer = Buffer.alloc(initialSize);
    fs.readSync(fd, initialBuffer, 0, initialSize, fileSize - initialSize);

    const endMeta = parseZipEndMetadata(new Uint8Array(initialBuffer));
    const neededFromOffset =
      typeof endMeta?.centralDirOffset === 'number' && endMeta.centralDirOffset >= 0
        ? fileSize - endMeta.centralDirOffset
        : 0;
    const neededFromSize =
      typeof endMeta?.centralDirSize === 'number' && endMeta.centralDirSize > 0
        ? endMeta.centralDirSize + ZIP_EOCD_MARGIN_BYTES
        : 0;
    const targetTailSize = Math.min(
      fileSize,
      MAX_ZIP_TAIL_BYTES,
      Math.max(initialSize, neededFromOffset, neededFromSize),
    );

    if (targetTailSize > initialSize) {
      const fullTailBuffer = Buffer.alloc(targetTailSize);
      fs.readSync(fd, fullTailBuffer, 0, targetTailSize, fileSize - targetTailSize);
      return extractZipFileNames(new Uint8Array(fullTailBuffer));
    }

    return extractZipFileNames(new Uint8Array(initialBuffer));
  } finally {
    fs.closeSync(fd);
  }
};

const inspectArchiveOnDisk = (rawPath: string, allowSmallAdmZip: boolean): string[] => {
  const safeZipPath = assertSafeFsPath(rawPath, 'zipFilePath');
  if (!fs.existsSync(safeZipPath)) {
    return [];
  }

  let entries: string[] = [];
  const isNonZip = /\.(rar|tar|gz|7z)$/i.test(safeZipPath);
  if (isNonZip && process.platform === 'win32') {
    try {
      entries = listArchiveEntriesSafely(safeZipPath);
    } catch (err: unknown) {
      console.warn('Native tar listing failed for non-zip archive:', err);
    }
  }

  if (entries.length === 0) {
    const stat = fs.statSync(safeZipPath);
    if (allowSmallAdmZip && stat.size <= SMALL_ZIP_THRESHOLD_BYTES) {
      try {
        const zip = new AdmZip(safeZipPath);
        entries = zip.getEntries().filter((e) => !e.isDirectory).map((e) => e.entryName);
      } catch {
        // Fallback to tail slice inspection below
      }
    }
    if (entries.length === 0) {
      entries = readZipTailEntries(safeZipPath, stat.size);
    }
  }

  return entries;
};

const inspectMultipleArchivesOnDisk = (paths: string[], allowSmallAdmZip: boolean): string[] => {
  const merged: string[] = [];
  for (const rawPath of paths) {
    for (const entry of inspectArchiveOnDisk(rawPath, allowSmallAdmZip)) {
      merged.push(entry);
    }
  }
  return Array.from(new Set(merged));
};

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = getUploadTempDir();
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeOriginalName = sanitizeUploadFileName(file.originalname);
    cb(null, `${Date.now()}-${crypto.randomUUID()}-${safeOriginalName}`);
  },
});

const uploadArrayMiddleware = multer({
  storage: uploadStorage,
  limits: {
    fileSize: MAX_TOTAL_ZIP_SIZE_BYTES,
    files: MAX_UPLOAD_FILES,
  },
}).array('files', MAX_UPLOAD_FILES);

const guardUploadContentLength = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void => {
  const contentLength = Number(req.headers['content-length']);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_TOTAL_ZIP_SIZE_BYTES + UPLOAD_CONTENT_LENGTH_HEADROOM_BYTES
  ) {
    res.setHeader('Connection', 'close');
    res.status(413).json({
      success: false,
      error: 'File size limit exceeded: Maximum allowed is 10.00 GB.',
    });
    return;
  }
  next();
};

const app = express();
const server = http.createServer(app);
server.requestTimeout = 0;
server.headersTimeout = 0;
server.timeout = 0;
const wss = new WebSocketServer({ server });

const PORT = Number(process.env.PORT) || 5050;
const WORKER1_URL = process.env.WORKER1_URL || 'http://localhost:5051';
const WORKER2_URL = process.env.WORKER2_URL || 'http://localhost:5052';
const WORKER3_URL = process.env.WORKER3_URL || 'http://localhost:5053';

app.use((req, res, next) => {
  req.setTimeout(0);
  res.setTimeout(0);
  next();
});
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

const broadcast = (type: TelemetryType, data: TelemetryPayload): void => {
  const message: TelemetryMessage = {
    type,
    timestamp: Date.now(),
    data,
  };
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
};

const log = (
  source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM',
  level: 'info' | 'warn' | 'error' | 'success',
  message: string,
): void => {
  const entry: LogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toLocaleTimeString(),
    source,
    level,
    message,
  };
  broadcast('CONSOLE_LOG', entry);
};

const runner = new PipelineRunner({ broadcast, log }, { w1: WORKER1_URL, w2: WORKER2_URL, w3: WORKER3_URL });

app.post('/api/telemetry', (req, res) => {
  const { type, data, source = 'SYSTEM' } = req.body as {
    type: TelemetryType;
    data: TelemetryPayload;
    source?: LogEntry['source'];
  };
  broadcast(type, data);
  if (data && !Array.isArray(data) && typeof data.message === 'string') {
    const safeSource = source === 'CLIENT' ? 'SYSTEM' : source;
    log(safeSource, data.status === 'error' ? 'error' : 'info', data.message);
  }
  res.json({ received: true });
});

app.get('/api/health', async (req, res) => {
  const checkWorker = async (url: string, name: string, port: number): Promise<WorkerHeartbeat> => {
    try {
      const resp = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
      if (resp.ok) {
        const d = (await resp.json()) as WorkerHealthPayload;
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

app.get('/api/default-export-path', (_req, res) => {
  const defaultExportPath = path.join(os.homedir(), 'Downloads', 'CategorizedPipelineExports');
  res.json({ success: true, path: defaultExportPath });
});

app.post('/api/generate-sample-zip', async (req, res) => {
  try {
    const sizeMb = Number(req.body.sizeMb) || 10;
    const tempDir = path.join(resolveClusterWorkspaceDir(), 'temp', 'samples');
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
  } catch (error: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(error) });
  }
});

app.post('/api/upload', guardUploadContentLength, (req, res) => {
  req.setTimeout(0);
  res.setTimeout(0);

  uploadArrayMiddleware(req, res, (err: unknown) => {
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];

    if (err) {
      cleanupUploadedFiles(uploadedFiles);
      if (err instanceof multer.MulterError) {
        res.setHeader('Connection', 'close');
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'File size limit exceeded: Maximum allowed is 10.00 GB.'
            : err.message;
        return res.status(413).json({ success: false, error: message });
      }
      return res.status(500).json({ success: false, error: getErrorMessage(err) });
    }

    if (uploadedFiles.length === 0) {
      return res.status(400).json({ success: false, error: 'No files uploaded.' });
    }

    try {
      const files: SelectedUploadFileInfo[] = uploadedFiles.map((f) => ({
        filePath: f.path,
        fileName: f.originalname,
        sizeBytes: f.size,
      }));
      const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);
      const limitCheck = validateZipUploadLimit(totalBytes);
      if (!limitCheck.valid) {
        cleanupUploadedFiles(uploadedFiles);
        res.setHeader('Connection', 'close');
        return res.status(413).json({
          success: false,
          error: limitCheck.error || 'File size limit exceeded: Maximum allowed is 10.00 GB.',
        });
      }

      const filePaths = files.map((f) => f.filePath);
      const primaryFilePath = filePaths[0];
      const entries = inspectMultipleArchivesOnDisk(filePaths, false);
      const analysis = analyzeFileNames(entries);

      const responsePayload: UploadStreamResponse = {
        success: true,
        files,
        filePaths,
        primaryFilePath,
        totalBytes,
        analysis,
      };
      return res.status(200).json(responsePayload);
    } catch (inspectErr: unknown) {
      cleanupUploadedFiles(uploadedFiles);
      return res.status(500).json({ success: false, error: getErrorMessage(inspectErr) });
    }
  });
});

app.post('/api/inspect-zip', async (req, res) => {
  try {
    const { zipBase64, zipFilePath, zipFilePaths } = (req.body || {}) as {
      zipBase64?: string;
      zipFilePath?: string;
      zipFilePaths?: string[];
    };
    const diskPaths = collectDiskPaths(zipFilePath, zipFilePaths);
    let entries: string[] = [];

    if (diskPaths.length > 0) {
      entries = inspectMultipleArchivesOnDisk(diskPaths, true);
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
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: getErrorMessage(err) });
  }
});

app.post('/api/jobs', async (req, res) => {
  try {
    const {
      zipBase64,
      zipFilePath,
      zipFilePaths,
      speedMultiplier = 1,
      injectFailure = false,
      originalFileName = 'upload.zip',
      originalSizeBytes,
      outputMode = 'SEPARATE_ZIPS',
    } = (req.body || {}) as PipelineJobRequest;

    const diskPaths = collectDiskPaths(zipFilePath, zipFilePaths);
    let validatedTotalBytes =
      typeof originalSizeBytes === 'number' && Number.isFinite(originalSizeBytes)
        ? originalSizeBytes
        : undefined;

    if (diskPaths.length > 0) {
      let diskTotalBytes = 0;
      for (const rawPath of diskPaths) {
        const safePath = assertSafeFsPath(rawPath, 'zipFilePath');
        if (fs.existsSync(safePath)) {
          diskTotalBytes += fs.statSync(safePath).size;
        }
      }
      validatedTotalBytes =
        validatedTotalBytes === undefined
          ? diskTotalBytes
          : Math.max(validatedTotalBytes, diskTotalBytes);
    }

    if (validatedTotalBytes !== undefined && validatedTotalBytes > MAX_TOTAL_ZIP_SIZE_BYTES) {
      const limitCheck = validateZipUploadLimit(validatedTotalBytes);
      return res.status(413).json({
        success: false,
        error: limitCheck.error || 'File size limit exceeded: Maximum allowed is 10.00 GB.',
      });
    }

    const jobId = crypto.randomUUID();
    res.json({ success: true, jobId, message: 'Pipeline initiated' });

    const effectiveZipFilePath = zipFilePath || (diskPaths.length > 0 ? diskPaths[0] : undefined);
    const effectiveZipFilePaths = diskPaths.length > 0 ? diskPaths : undefined;

    runner.runPipeline({
      jobId,
      zipBase64,
      zipFilePath: effectiveZipFilePath,
      zipFilePaths: effectiveZipFilePaths,
      speedMultiplier,
      injectFailure,
      originalFileName,
      originalSizeBytes: validatedTotalBytes ?? originalSizeBytes,
      outputMode,
    });
  } catch (err: unknown) {
    res.status(400).json({ success: false, error: getErrorMessage(err) });
  }
});

app.get('/api/download/:jobId', (req, res) => {
  let jobDir: string;
  try {
    const safeJobId = assertSafeJobId(req.params.jobId);
    const jobsBaseDir = resolveJobsBaseDir();
    jobDir = resolveSafeChildPath(jobsBaseDir, path.join(safeJobId, 'output'));
  } catch (err: unknown) {
    return res.status(400).send(getErrorMessage(err));
  }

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

  const targetFilePath = resolveSafeChildPath(jobDir, zipFile);
  const stat = fs.statSync(targetFilePath);
  const totalSize = stat.size;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Accel-Buffering', 'no');

  const rangeHeader = req.headers.range;
  if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
    const [rawStart, rawEnd] = rangeHeader.replace(/^bytes=/, '').split('-');
    const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
    const end = rawEnd ? Number.parseInt(rawEnd, 10) : totalSize - 1;
    if (
      Number.isNaN(start) ||
      Number.isNaN(end) ||
      start < 0 ||
      end >= totalSize ||
      start > end
    ) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      return res.status(416).end();
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(chunkSize),
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${path.basename(zipFile)}"`,
      'X-Content-Type-Options': 'nosniff',
      'X-Accel-Buffering': 'no',
    });
    return fs.createReadStream(targetFilePath, { start, end }).pipe(res);
  }

  return res.download(targetFilePath, zipFile);
});

app.post('/api/reset', (req, res) => {
  broadcast('RESET_STATE', {});
  log('SYSTEM', 'info', 'System reset to idle standby mode.');
  res.json({ success: true });
});

app.post('/api/export-destination', async (req, res) => {
  try {
    const { destinationPath, reveal = true } = req.body;
    const safeDestination = assertSafeFsPath(destinationPath, 'destinationPath');
    const jobsBaseDir = resolveJobsBaseDir();

    let safeJobId: string;
    let jobDir: string;
    try {
      const resolved = resolveSafeJobOutputDir(jobsBaseDir, req.body.jobId);
      safeJobId = resolved.jobId;
      jobDir = resolved.outputDir;
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      const status = msg.includes('Access Denied') ? 400 : 400;
      return res.status(status).json({ success: false, error: msg });
    }

    if (!fs.existsSync(jobDir)) {
      return res.status(404).json({ success: false, error: 'Job output artifact not found' });
    }

    const copiedFiles = copyDirectoryArtifacts(jobDir, safeDestination);

    broadcast('DESTINATION_EXPORTED', {
      jobId: safeJobId,
      destinationPath: safeDestination,
      copiedFiles,
      timestamp: Date.now(),
    });

    log('ORCHESTRATOR', 'success', `Layer 4 Destination Export completed: ${copiedFiles.length} artifacts written to ${safeDestination}`);

    if (reveal && process.platform === 'win32' && copiedFiles.length > 0) {
      const targetFile = resolveSafeChildPath(safeDestination, copiedFiles[0]);
      try {
        const { spawn } = await import('node:child_process');
        spawn('explorer.exe', ['/select,', targetFile], { detached: true, stdio: 'ignore' });
      } catch {
        // non-fatal
      }
    }

    return res.json({ success: true, jobId: safeJobId, destinationPath: safeDestination, copiedFiles });
  } catch (error: unknown) {
    return res.status(500).json({ success: false, error: getErrorMessage(error) });
  }
});

app.post('/api/reveal-explorer', async (req, res) => {
  try {
    const safePath = assertSafeFsPath(req.body?.filePath, 'filePath');
    if (!fs.existsSync(safePath)) {
      return res.status(404).json({ success: false, error: 'Target path does not exist' });
    }
    const canonicalPath = fs.realpathSync(safePath);

    if (process.platform === 'win32') {
      const { spawn } = await import('node:child_process');
      spawn('explorer.exe', ['/select,', canonicalPath], { detached: true, stdio: 'ignore' });
    }

    broadcast('EXPLORER_REVEALED', { filePath: canonicalPath, timestamp: Date.now() });
    return res.json({ success: true, filePath: canonicalPath });
  } catch (error: unknown) {
    const msg = getErrorMessage(error);
    const statusCode = msg.startsWith('Invalid ') ? 400 : 500;
    return res.status(statusCode).json({ success: false, error: msg });
  }
});

setInterval(async () => {
  try {
    const check = async (url: string, id: string, name: string, port: number) => {
      try {
        const resp = await fetch(`${url}/health`, { signal: AbortSignal.timeout(800) });
        if (resp.ok) {
          const d = (await resp.json()) as WorkerHealthPayload;
          return { nodeId: id, name, port, status: d.status || 'idle', memoryMb: d.memoryMb || 0, uptimeSeconds: d.uptimeSeconds || 0 };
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
  server.on('error', (err: unknown) => {
    if (getErrnoCode(err) === 'EADDRINUSE') {
      console.warn(`[Orchestrator Hub] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Orchestrator Hub] Server error:', err);
    }
  });
}

export default app;
