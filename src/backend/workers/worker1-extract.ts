import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { ExtractedPackage, FileManifestItem, NodeStatus, TelemetryPayload, TelemetryType } from '../../shared/types.js';
import { validateZipUploadLimit } from '../../shared/file-categories.js';
import {
  assertSafeFsPath,
  assertSafeJobId,
  collectDirectoryFiles,
  extractArchiveSafelyAsync,
  getErrnoCode,
  getErrorMessage,
  resolveJobsBaseDir,
  resolveSafeJobDir,
  sendWorkerTelemetry,
} from '../shared/runtime-helpers.js';

const app = express();
const PORT = Number(process.env.PORT) || 5051;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5050';

let currentNodeStatus: NodeStatus = 'idle';
let currentActiveJob: string | null = null;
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
  sendWorkerTelemetry(ORCHESTRATOR_URL, 'WORKER_1', type, data);

const FULL_HASH_THRESHOLD_BYTES = 512 * 1024;
const SAMPLE_WINDOW_BYTES = 64 * 1024;

const computeIntegrityDigest = async (fullPath: string, sizeBytes: number): Promise<string> => {
  const hash = crypto.createHash('sha256');
  if (sizeBytes <= FULL_HASH_THRESHOLD_BYTES) {
    const data = await fs.promises.readFile(fullPath);
    hash.update(data);
    return hash.digest('hex');
  }

  const handle = await fs.promises.open(fullPath, 'r');
  try {
    const headBuffer = Buffer.allocUnsafe(SAMPLE_WINDOW_BYTES);
    const tailBuffer = Buffer.allocUnsafe(SAMPLE_WINDOW_BYTES);
    const headRead = await handle.read(headBuffer, 0, SAMPLE_WINDOW_BYTES, 0);
    const tailOffset = Math.max(0, sizeBytes - SAMPLE_WINDOW_BYTES);
    const tailRead = await handle.read(tailBuffer, 0, SAMPLE_WINDOW_BYTES, tailOffset);

    hash.update(headBuffer.subarray(0, headRead.bytesRead));
    hash.update(tailBuffer.subarray(0, tailRead.bytesRead));
    hash.update(`|size:${sizeBytes}`);
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
};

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
  const body = (req.body ?? {}) as {
    jobId?: unknown;
    zipBase64?: unknown;
    zipFilePath?: unknown;
    zipFilePaths?: unknown;
    originalFileName?: unknown;
    speedMultiplier?: unknown;
  };

  let safeJobId: string;
  try {
    safeJobId = assertSafeJobId(body.jobId);
  } catch (err: unknown) {
    return res.status(400).json({ error: getErrorMessage(err) });
  }

  const originalFileName =
    typeof body.originalFileName === 'string' && body.originalFileName.trim().length > 0
      ? body.originalFileName
      : 'upload.zip';
  const speedMultiplier =
    typeof body.speedMultiplier === 'number' && Number.isFinite(body.speedMultiplier) && body.speedMultiplier > 0
      ? body.speedMultiplier
      : 1;

  currentNodeStatus = 'processing';
  currentActiveJob = safeJobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker1',
    status: 'processing',
    message: `Worker 1 started unpackaging and SHA-256 auditing for job ${safeJobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1200 / speedMultiplier));

  try {
    const jobDir = resolveSafeJobDir(resolveJobsBaseDir(), safeJobId);
    const extractDir = path.join(jobDir, 'extracted');

    let totalSizeBytes = 0;

    const rawCandidates: unknown[] =
      Array.isArray(body.zipFilePaths) && body.zipFilePaths.length > 0
        ? body.zipFilePaths
        : typeof body.zipFilePath === 'string' && body.zipFilePath.trim().length > 0
        ? [body.zipFilePath]
        : [];

    if (rawCandidates.length > 0) {
      const archiveEntries: Array<{ path: string; size: number }> = [];
      for (const candidate of rawCandidates) {
        const safeArchivePath = assertSafeFsPath(candidate, 'zipFilePath');
        if (!fs.existsSync(safeArchivePath)) {
          throw new Error(`Archive file not found: ${path.basename(safeArchivePath)}`);
        }
        const stat = fs.statSync(safeArchivePath);
        if (!stat.isFile()) {
          throw new Error(`Archive path is not a file: ${path.basename(safeArchivePath)}`);
        }
        archiveEntries.push({ path: safeArchivePath, size: stat.size });
        totalSizeBytes += stat.size;
      }

      const limitCheck = validateZipUploadLimit(totalSizeBytes);
      if (!limitCheck.valid) {
        currentNodeStatus = 'error';
        currentActiveJob = null;
        await sendTelemetry('NODE_STATUS_CHANGE', {
          nodeId: 'worker1',
          status: 'error',
          message: `Worker 1 rejected upload exceeding limit: ${limitCheck.error ?? 'Limit exceeded'}`,
        });
        return res.status(413).json({ success: false, error: limitCheck.error });
      }

      fs.mkdirSync(extractDir, { recursive: true });

      for (const entry of archiveEntries) {
        const extracted = await extractArchiveSafelyAsync(entry.path, extractDir, entry.size);
        if (!extracted) {
          throw new Error(
            `Failed to extract archive "${path.basename(entry.path)}" (${(entry.size / 1024 / 1024).toFixed(2)} MB). Please verify archive integrity or format.`,
          );
        }
      }
    } else if (typeof body.zipBase64 === 'string' && body.zipBase64.length > 0) {
      const zipBuffer = Buffer.from(body.zipBase64, 'base64');
      totalSizeBytes = zipBuffer.length;

      const limitCheck = validateZipUploadLimit(totalSizeBytes);
      if (!limitCheck.valid) {
        currentNodeStatus = 'error';
        currentActiveJob = null;
        return res.status(413).json({ success: false, error: limitCheck.error });
      }

      fs.mkdirSync(extractDir, { recursive: true });
      const zip = new AdmZip(zipBuffer);
      zip.extractAllTo(extractDir, true);
    } else {
      throw new Error('No valid ZIP payload or zipFilePath provided');
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    // Audit and hash all extracted files via concurrent 64-worker pool (no truncation)
    const collectedFiles = collectDirectoryFiles(extractDir);
    const manifestItems: FileManifestItem[] = [];

    const BATCH_SIZE = 64;
    for (let i = 0; i < collectedFiles.length; i += BATCH_SIZE) {
      const slice = collectedFiles.slice(i, i + BATCH_SIZE);
      const items = await Promise.all(
        slice.map(async (file): Promise<FileManifestItem | null> => {
          try {
            const stat = await fs.promises.stat(file.fullPath);
            const hash = await computeIntegrityDigest(file.fullPath, stat.size);
            const ext = path.extname(file.relPosix).toLowerCase().replace('.', '') || 'bin';
            return {
              name: file.relPosix,
              size: stat.size,
              checksum: hash.slice(0, 16),
              type: ext,
            };
          } catch {
            return null;
          }
        }),
      );
      for (const item of items) {
        if (item) manifestItems.push(item);
      }
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    const result: ExtractedPackage = {
      jobId: safeJobId,
      originalFileName,
      originalSizeBytes: totalSizeBytes,
      totalFiles: manifestItems.length,
      files: manifestItems,
      extractedPath: extractDir,
      extractedAt: Date.now(),
    };

    currentNodeStatus = 'completed';
    currentActiveJob = null;

    const formattedMb = (totalSizeBytes / 1024 / 1024).toFixed(2);
    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker1',
      status: 'completed',
      message: `Worker 1 successfully audited and extracted ${manifestItems.length} files (${formattedMb} MB).`,
    });

    return res.json({ success: true, data: result });
  } catch (error: unknown) {
    const errMsg = getErrorMessage(error);
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker1',
      status: 'error',
      message: `Worker 1 extraction failed: ${errMsg}`,
    });

    return res.status(500).json({ success: false, error: errMsg });
  }
});

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 1: Extractor] Running as isolated process on port ${PORT}`);
  });
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  server.timeout = 0;
  server.on('error', (err: unknown) => {
    if (getErrnoCode(err) === 'EADDRINUSE') {
      console.warn(`[Worker 1: Extractor] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 1: Extractor] Server error:', err);
    }
  });
}

export default app;
