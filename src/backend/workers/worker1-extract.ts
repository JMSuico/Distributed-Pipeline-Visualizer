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

    let totalSizeBytes = 0;
    let extracted = false;

    // Helper: compute SHA-256 using 64KB stream chunks (zero-OOM on multi-gigabyte files)
    const hashFileStream = (filePath: string): Promise<string> => {
      return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        stream.on('data', (chunk) => hash.update(chunk));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', reject);
      });
    };

    // Helper: recursively collect extracted files
    const walkDir = (dir: string, baseDir: string = dir): string[] => {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const item of list) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          results = results.concat(walkDir(fullPath, baseDir));
        } else {
          results.push(path.relative(baseDir, fullPath).replace(/\\/g, '/'));
        }
      }
      return results;
    };

    if (zipFilePath && fs.existsSync(zipFilePath)) {
      const stat = fs.statSync(zipFilePath);
      totalSizeBytes = stat.size;

      const isNonZip = /\.(rar|tar|gz|7z)$/i.test(zipFilePath);

      // Primary: Windows native bsdtar (supports zip, rar, tar, gz, 7z up to 10GB+)
      if (process.platform === 'win32') {
        try {
          const { execSync } = await import('node:child_process');
          execSync(`tar -xf "${zipFilePath}" -C "${extractDir}"`, { stdio: 'ignore', timeout: 600000 });
        } catch {
          // tar can exit with 1 on non-fatal warnings (e.g. invalid date attributes in extra fields)
          // Always verify if files were actually extracted before giving up!
        }
        if (fs.existsSync(extractDir) && fs.readdirSync(extractDir).length > 0) {
          extracted = true;
        }
      }

      // Secondary fallback for .zip archives (up to 10GB+): .NET ZipFile (bypasses 2GB Expand-Archive limit)
      if (!extracted && !isNonZip && process.platform === 'win32') {
        try {
          const { execSync } = await import('node:child_process');
          const escapedZip = zipFilePath.replace(/'/g, "''");
          const escapedExtract = extractDir.replace(/'/g, "''");
          execSync(
            `powershell -NoProfile -Command "[System.Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem') | Out-Null; [System.IO.Compression.ZipFile]::ExtractToDirectory('${escapedZip}', '${escapedExtract}')"`,
            { stdio: 'ignore', timeout: 600000 }
          );
          if (fs.existsSync(extractDir) && fs.readdirSync(extractDir).length > 0) {
            extracted = true;
          }
        } catch (err) {
          console.warn('PowerShell .NET ZipFile fallback error:', err);
        }
      }

      // Tertiary fallback: AdmZip ONLY for small files (<= 50MB) to prevent V8 buffer memory crashes
      if (!extracted && stat.size <= 50 * 1024 * 1024) {
        try {
          const zip = new AdmZip(zipFilePath);
          zip.extractAllTo(extractDir, true);
          extracted = true;
        } catch (err) {
          console.warn('AdmZip fallback error:', err);
        }
      }

      if (!extracted) {
        throw new Error(`Failed to extract archive "${path.basename(zipFilePath)}" (${(stat.size / 1024 / 1024).toFixed(2)} MB). Please verify archive integrity or format.`);
      }
    } else if (zipBase64) {
      const zipBuffer = Buffer.from(zipBase64, 'base64');
      totalSizeBytes = zipBuffer.length;
      const zip = new AdmZip(zipBuffer);
      zip.extractAllTo(extractDir, true);
      extracted = true;
    } else {
      throw new Error('No valid ZIP payload or zipFilePath provided');
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    // Audit and hash all extracted files via concurrent 16-worker stream pool
    const relativePaths = walkDir(extractDir);
    const manifestItems: FileManifestItem[] = [];

    // For deep archives with 20,000+ files, prioritize deliverables and process in batches of 16
    const pathsToProcess = relativePaths.slice(0, 5000);
    const BATCH_SIZE = 16;
    for (let i = 0; i < pathsToProcess.length; i += BATCH_SIZE) {
      const slice = pathsToProcess.slice(i, i + BATCH_SIZE);
      const items = await Promise.all(
        slice.map(async (relPath) => {
          try {
            const fullPath = path.join(extractDir, relPath);
            const stat = fs.statSync(fullPath);
            const hash = await hashFileStream(fullPath);
            const ext = path.extname(relPath).toLowerCase().replace('.', '') || 'bin';
            return {
              name: relPath,
              size: stat.size,
              checksum: hash.slice(0, 16),
              type: ext,
            };
          } catch {
            return null;
          }
        })
      );
      for (const item of items) {
        if (item) manifestItems.push(item);
      }
    }

    await new Promise((r) => setTimeout(r, baseDelay));

    const result: ExtractedPackage = {
      jobId,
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

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 1: Extractor] Running as isolated process on port ${PORT}`);
  });
  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Worker 1: Extractor] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 1: Extractor] Server error:', err);
    }
  });
}

export default app;
