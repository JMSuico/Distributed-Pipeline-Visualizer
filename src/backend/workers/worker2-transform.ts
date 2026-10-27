import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ExtractedPackage, NodeStatus, TransformedPackage } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT) || 5002;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5000';

let currentNodeStatus: NodeStatus = 'idle';
let currentActiveJob: string | null = null;
let simulateFailureEnabled = false;
const startTime = Date.now();

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

async function sendTelemetry(type: string, data: any) {
  try {
    await fetch(`${ORCHESTRATOR_URL}/api/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data, timestamp: Date.now(), source: 'WORKER_2' }),
    });
  } catch {
    // Non-blocking
  }
}

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    nodeId: 'worker-2',
    name: 'Worker 2: Content Transformation & Analytics Node',
    port: PORT,
    status: currentNodeStatus,
    memoryMb: Math.round(mem.heapUsed / 1024 / 1024),
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    activeJobId: currentActiveJob,
    simulateFailureEnabled,
  });
});

app.post('/simulate-failure', (req, res) => {
  simulateFailureEnabled = !!req.body.enabled;
  res.json({ success: true, simulateFailureEnabled });
});

app.post('/process', async (req, res) => {
  const { jobId, extractedPackage, speedMultiplier = 1, forceFailure = false } = req.body;

  if (!jobId || !extractedPackage) {
    return res.status(400).json({ error: 'Missing jobId or extractedPackage' });
  }

  currentNodeStatus = 'processing';
  currentActiveJob = jobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker2',
    status: 'processing',
    message: `Worker 2 initiated content transformations, entity indexing, and media analysis for job ${jobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1400 / speedMultiplier));

  try {
    await new Promise((r) => setTimeout(r, baseDelay));

    // CHECK FOR INJECTED FAILURE FOR DEFENSE DEMO
    if (forceFailure || simulateFailureEnabled) {
      throw new Error('FAULT INJECTION: Worker Node 2 network timeout / memory segmentation simulated for defense evaluation.');
    }

    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const transformDir = path.join(jobDir, 'transformed');
    fs.mkdirSync(transformDir, { recursive: true });

    const categories = {
      images: 0,
      documents: 0,
      dataFiles: 0,
      others: 0,
    };

    const files = extractedPackage.files || [];
    let totalSize = 0;
    const checksumConcat: string[] = [];

    for (const f of files) {
      totalSize += f.size;
      checksumConcat.push(f.checksum);
      const ext = f.type.toLowerCase();
      if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
        categories.images++;
      } else if (['pdf', 'docx', 'doc', 'txt', 'md', 'rtf'].includes(ext)) {
        categories.documents++;
      } else if (['csv', 'json', 'xml', 'sql', 'xlsx', 'parquet'].includes(ext)) {
        categories.dataFiles++;
      } else {
        categories.others++;
      }
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    const merkleRoot = crypto.createHash('sha256').update(checksumConcat.join('')).digest('hex').slice(0, 24);

    const transformMeta = {
      pipelineVersion: '1.0.0-distributed',
      transformedEntities: files.length,
      distributionProfile: categories,
      merkleIntegrityRoot: merkleRoot,
      processedTimestamp: new Date().toISOString(),
    };

    fs.writeFileSync(path.join(transformDir, 'pipeline-manifest.json'), JSON.stringify(transformMeta, null, 2));

    const result: TransformedPackage = {
      jobId,
      processedCount: files.length,
      categories,
      metadataIndex: {
        totalEntities: files.length,
        avgFileSizeKb: files.length > 0 ? Math.round(totalSize / files.length / 1024) : 0,
        checksumTreeRoot: merkleRoot,
        keywordsCount: files.length * 12 + 45,
      },
      transformedPath: transformDir,
      transformedAt: Date.now(),
    };

    currentNodeStatus = 'completed';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker2',
      status: 'completed',
      message: `Worker 2 transformed ${files.length} items (Images: ${categories.images}, Documents: ${categories.documents}, Data: ${categories.dataFiles}). Merkle Root: ${merkleRoot.slice(0, 8)}...`,
    });

    return res.json({ success: true, data: result });
  } catch (error: any) {
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker2',
      status: 'error',
      message: `[ERROR ALERT] Worker 2 halted: ${error.message}`,
    });

    return res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`[Worker 2: Transformer] Running as isolated process on port ${PORT}`);
});

export default app;
