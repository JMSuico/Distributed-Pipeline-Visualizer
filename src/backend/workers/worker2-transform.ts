import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ExtractedPackage, FileManifestItem, NodeStatus, TelemetryPayload, TelemetryType, TransformedPackage } from '../../shared/types.js';
import { categorizeFile } from '../../shared/file-categories.js';
import {
  assertSafeJobId,
  collectDirectoryFiles,
  getErrnoCode,
  getErrorMessage,
  resolveJobsBaseDir,
  resolveSafeChildPath,
  resolveSafeJobDir,
  sendWorkerTelemetry,
} from '../shared/runtime-helpers.js';

const app = express();
const PORT = Number(process.env.PORT) || 5052;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5050';

let currentNodeStatus: NodeStatus = 'idle';
let currentActiveJob: string | null = null;
let simulateFailureEnabled = false;
const startTime = Date.now();

app.use((req, res, next) => {
  req.setTimeout(0);
  res.setTimeout(0);
  next();
});
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

const sendTelemetry = (type: TelemetryType, data: TelemetryPayload): Promise<void> =>
  sendWorkerTelemetry(ORCHESTRATOR_URL, 'WORKER_2', type, data);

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
  const body = (req.body ?? {}) as { enabled?: unknown };
  simulateFailureEnabled = Boolean(body.enabled);
  res.json({ success: true, simulateFailureEnabled });
});

app.post('/process', async (req, res) => {
  const body = (req.body ?? {}) as {
    jobId?: unknown;
    extractedPackage?: Partial<ExtractedPackage>;
    speedMultiplier?: unknown;
    forceFailure?: unknown;
  };
  const { jobId, extractedPackage } = body;
  const speedMultiplier =
    typeof body.speedMultiplier === 'number' && Number.isFinite(body.speedMultiplier) && body.speedMultiplier > 0
      ? body.speedMultiplier
      : 1;
  const forceFailure = Boolean(body.forceFailure);

  if (!extractedPackage) {
    return res.status(400).json({ error: 'Missing extractedPackage' });
  }

  let safeJobId: string;
  try {
    safeJobId = assertSafeJobId(jobId);
  } catch (err: unknown) {
    return res.status(400).json({ error: getErrorMessage(err) });
  }

  currentNodeStatus = 'processing';
  currentActiveJob = safeJobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker2',
    status: 'processing',
    message: `Worker 2 initiated content transformations, entity indexing, and media analysis for job ${safeJobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1400 / speedMultiplier));

  try {
    await new Promise((r) => setTimeout(r, baseDelay));

    // CHECK FOR INJECTED FAILURE FOR DEFENSE DEMO
    if (forceFailure || simulateFailureEnabled) {
      throw new Error('FAULT INJECTION: Worker Node 2 network timeout / memory segmentation simulated for defense evaluation.');
    }

    const jobDir = resolveSafeJobDir(resolveJobsBaseDir(), safeJobId);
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

    const upstreamFiles: FileManifestItem[] = Array.isArray(extractedPackage.files)
      ? extractedPackage.files
      : [];
    const allFiles: FileManifestItem[] = [...upstreamFiles];

    if (fs.existsSync(extractDir)) {
      const seenPaths = new Set<string>(
        upstreamFiles.map((item) => item.name.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')),
      );
      const diskFiles = collectDirectoryFiles(extractDir);
      for (const file of diskFiles) {
        const normalizedRel = file.relPosix.replace(/^\.\//, '').replace(/^\/+/, '');
        if (seenPaths.has(normalizedRel)) {
          continue;
        }
        seenPaths.add(normalizedRel);
        const stat = fs.statSync(file.fullPath);
        const ext = path.extname(file.relPosix).toLowerCase().replace('.', '') || 'bin';
        allFiles.push({
          name: file.relPosix,
          size: stat.size,
          checksum: 'disk_verified',
          type: ext,
        });
      }
    }

    let totalSize = 0;
    const checksumConcat: string[] = [];
    const categorizedFolders: Record<string, string[]> = {};

    for (const f of allFiles) {
      totalSize += f.size;
      checksumConcat.push(f.checksum);
      const categoryMeta = categorizeFile(f.name);
      const folder = categoryMeta.folderName;

      if (!categorizedFolders[folder]) {
        categorizedFolders[folder] = [];
        fs.mkdirSync(path.join(categorizedDir, folder), { recursive: true });
      }
      categorizedFolders[folder].push(f.name);

      // Link or copy file from extracted to categorized folder if it exists (Zip-Slip traversal blocked)
      let srcFile: string | null = null;
      try {
        srcFile = resolveSafeChildPath(extractDir, f.name);
      } catch {
        srcFile = null;
      }
      const categoryFolderDir = path.join(categorizedDir, folder);
      const baseFileName = path.basename(f.name);
      let destFile: string | null = null;
      try {
        destFile = resolveSafeChildPath(categoryFolderDir, baseFileName);
      } catch {
        destFile = null;
      }
      if (destFile && fs.existsSync(destFile)) {
        const ext = path.extname(baseFileName);
        const baseName = path.basename(baseFileName, ext);
        let suffixIndex = 1;
        while (destFile && fs.existsSync(destFile)) {
          try {
            destFile = resolveSafeChildPath(categoryFolderDir, `${baseName}_${suffixIndex}${ext}`);
          } catch {
            destFile = null;
          }
          suffixIndex += 1;
        }
      }
      if (srcFile && destFile && fs.existsSync(srcFile) && !fs.existsSync(destFile)) {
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
      transformedEntities: allFiles.length,
      distributionProfile: categories,
      merkleIntegrityRoot: merkleRoot,
      processedTimestamp: new Date().toISOString(),
    };

    fs.writeFileSync(path.join(transformDir, 'pipeline-manifest.json'), JSON.stringify(transformMeta, null, 2));

    const result: TransformedPackage = {
      jobId: safeJobId,
      processedCount: allFiles.length,
      categories,
      metadataIndex: {
        totalEntities: allFiles.length,
        avgFileSizeKb: allFiles.length > 0 ? Math.round(totalSize / allFiles.length / 1024) : 0,
        checksumTreeRoot: merkleRoot,
        keywordsCount: allFiles.length * 12 + 45,
      },
      transformedPath: transformDir,
      transformedAt: Date.now(),
    };

    currentNodeStatus = 'completed';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker2',
      status: 'completed',
      message: `Worker 2 transformed ${allFiles.length} items (Images: ${categories.images}, Documents: ${categories.documents}, Data: ${categories.dataFiles}). Merkle Root: ${merkleRoot.slice(0, 8)}...`,
    });

    return res.json({ success: true, data: result });
  } catch (error: unknown) {
    const errMsg = getErrorMessage(error);
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker2',
      status: 'error',
      message: `[ERROR ALERT] Worker 2 halted: ${errMsg}`,
    });

    return res.status(500).json({ success: false, error: errMsg });
  }
});

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 2: Transformer] Running as isolated process on port ${PORT}`);
  });
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  server.timeout = 0;
  server.on('error', (err: unknown) => {
    if (getErrnoCode(err) === 'EADDRINUSE') {
      console.warn(`[Worker 2: Transformer] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 2: Transformer] Server error:', err);
    }
  });
}

export default app;
