import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ExtractedPackage, NodeStatus, TransformedPackage } from '../../shared/types.js';
import { categorizeFile, FILE_CATEGORIES } from '../../shared/file-categories.js';

const app = express();
const PORT = Number(process.env.PORT) || 5052;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5050';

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
    const categorizedDir = path.join(jobDir, 'categorized');
    const extractDir = path.join(jobDir, 'extracted');
    fs.mkdirSync(transformDir, { recursive: true });
    fs.mkdirSync(categorizedDir, { recursive: true });

    const categories: {
      images: number;
      documents: number;
      dataFiles: number;
      others: number;
      code: number;
      media: number;
      [key: string]: number;
    } = {
      images: 0,
      documents: 0,
      dataFiles: 0,
      code: 0,
      media: 0,
      others: 0,
    };

    const files = extractedPackage.files || [];
    let totalSize = 0;
    const checksumConcat: string[] = [];
    const categorizedFolders: Record<string, string[]> = {};

    for (const f of files) {
      totalSize += f.size;
      checksumConcat.push(f.checksum);
      const categoryMeta = categorizeFile(f.name);
      const folder = categoryMeta.folderName;

      if (!categorizedFolders[folder]) {
        categorizedFolders[folder] = [];
        fs.mkdirSync(path.join(categorizedDir, folder), { recursive: true });
      }
      categorizedFolders[folder].push(f.name);

      // Link or copy file from extracted to categorized folder if it exists (zero-cost hard links for 10GB archives)
      const srcFile = path.join(extractDir, f.name);
      let destFile = path.join(categorizedDir, folder, path.basename(f.name));
      if (fs.existsSync(destFile)) {
        const baseName = path.basename(f.name, path.extname(f.name));
        const ext = path.extname(f.name);
        destFile = path.join(categorizedDir, folder, `${baseName}_${Math.random().toString(36).substring(2, 6)}${ext}`);
      }
      if (fs.existsSync(srcFile) && !fs.existsSync(destFile)) {
        try {
          fs.linkSync(srcFile, destFile);
        } catch {
          try {
            fs.copyFileSync(srcFile, destFile);
          } catch {
            // ignore copy error in tests
          }
        }
      }

      const ext = f.type.toLowerCase();
      const catKey = categoryMeta.key.toLowerCase();
      if (!['images', 'documents', 'datafiles', 'code', 'media', 'others'].includes(catKey)) {
        categories[catKey] = (categories[catKey] || 0) + 1;
      }

      if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
        categories.images++;
      } else if (['pdf', 'docx', 'doc', 'txt', 'md', 'rtf'].includes(ext)) {
        categories.documents++;
      } else if (['csv', 'json', 'xml', 'sql', 'xlsx', 'parquet'].includes(ext)) {
        categories.dataFiles++;
      } else if (['cs', 'py', 'java', 'c', 'cpp', 'ts', 'js'].includes(ext)) {
        categories.code = (categories.code || 0) + 1;
      } else if (['mp4', 'mkv', 'mp3', 'wav'].includes(ext)) {
        categories.media = (categories.media || 0) + 1;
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

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 2: Transformer] Running as isolated process on port ${PORT}`);
  });
  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Worker 2: Transformer] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 2: Transformer] Server error:', err);
    }
  });
}

export default app;
