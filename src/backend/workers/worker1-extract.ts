import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { ExtractedPackage, FileManifestItem, NodeStatus } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT) || 5051;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5050';

let currentNodeStatus: NodeStatus = 'idle';
let currentActiveJob: string | null = null;
const startTime = Date.now();

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

async function sendTelemetry(type: string, data: any) {
  try {
    await fetch(`${ORCHESTRATOR_URL}/api/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data, timestamp: Date.now(), source: 'WORKER_1' }),
    });
  } catch {
    // Non-blocking if orchestrator is starting up
  }
}

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    nodeId: 'worker-1',
    name: 'Worker 1: Ingestion & Extraction Node',
    port: PORT,
    status: currentNodeStatus,
    memoryMb: Math.round(mem.heapUsed / 1024 / 1024),
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    activeJobId: currentActiveJob,
  });
});

app.post('/process', async (req, res) => {
  const { jobId, zipBase64, zipFilePath, originalFileName = 'upload.zip', speedMultiplier = 1 } = req.body;

  if (!jobId) {
    return res.status(400).json({ error: 'Missing jobId parameter' });
  }

  currentNodeStatus = 'processing';
  currentActiveJob = jobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker1',
    status: 'processing',
    message: `Worker 1 started unpackaging and SHA-256 auditing for job ${jobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1200 / speedMultiplier));

  try {
    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const extractDir = path.join(jobDir, 'extracted');
    fs.mkdirSync(extractDir, { recursive: true });

    let zipBuffer: Buffer;
    if (zipBase64) {
      zipBuffer = Buffer.from(zipBase64, 'base64');
    } else if (zipFilePath && fs.existsSync(zipFilePath)) {
      zipBuffer = fs.readFileSync(zipFilePath);
    } else {
      throw new Error('No valid ZIP payload or zipFilePath provided');
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();
    zip.extractAllTo(extractDir, true);

    const manifestItems: FileManifestItem[] = [];
    let totalSizeBytes = 0;

    for (const entry of zipEntries) {
      if (!entry.isDirectory) {
        const entryData = entry.getData();
        const hash = crypto.createHash('sha256').update(entryData).digest('hex');
        const ext = path.extname(entry.entryName).toLowerCase().replace('.', '') || 'bin';

        totalSizeBytes += entry.header.size;
        manifestItems.push({
          name: entry.entryName,
          size: entry.header.size,
          checksum: hash.slice(0, 16),
          type: ext,
        });
      }
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    const result: ExtractedPackage = {
      jobId,
      originalFileName,
      originalSizeBytes: zipBuffer.length,
      totalFiles: manifestItems.length,
      files: manifestItems,
      extractedPath: extractDir,
      extractedAt: Date.now(),
    };

    currentNodeStatus = 'completed';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker1',
      status: 'completed',
      message: `Worker 1 successfully audited and extracted ${manifestItems.length} files (${(zipBuffer.length / 1024 / 1024).toFixed(2)} MB).`,
    });

    return res.json({ success: true, data: result });
  } catch (error: any) {
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker1',
      status: 'error',
      message: `Worker 1 extraction failed: ${error.message}`,
    });

    return res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`[Worker 1: Extractor] Running as isolated process on port ${PORT}`);
});

export default app;
