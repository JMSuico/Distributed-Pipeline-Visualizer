import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';
import {
  NodeStatus,
  PackagedResult,
  TelemetryPayload,
  TelemetryType,
  TransformedPackage,
} from '../../shared/types.js';
import { FILE_CATEGORIES, OutputMode } from '../../shared/file-categories.js';
import {
  assertSafeJobId,
  compressDirectoryToZipAsync,
  getErrnoCode,
  getErrorMessage,
  resolveJobsBaseDir,
  resolveSafeJobDir,
  sendWorkerTelemetry,
} from '../shared/runtime-helpers.js';

const ZIP64_THRESHOLD_BYTES = 3.5 * 1024 * 1024 * 1024;

interface ProcessRequestBody {
  jobId?: unknown;
  transformedPackage?: TransformedPackage;
  originalSizeBytes?: number;
  startTimeMs?: number;
  speedMultiplier?: number;
  outputMode?: OutputMode;
}

interface ZipFileEntry {
  name: string;
  filePath: string;
}

interface ZipBufferEntry {
  name: string;
  content: Buffer | string;
}

const app = express();
const PORT = Number(process.env.PORT) || 5053;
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
  sendWorkerTelemetry(ORCHESTRATOR_URL, 'WORKER_3', type, data);

/**
 * Recursively computes total file size in bytes for a directory tree.
 */
const getDirectorySizeBytes = (dirPath: string): number => {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(fullPath);
    } else if (entry.isFile()) {
      total += fs.statSync(fullPath).size;
    }
  }
  return total;
};

/**
 * Streams selected archive files and in-memory buffers into a ZIP/ZIP64 bundle using STORE mode.
 */
const writeStoredZipArchive = (
  zipFilePath: string,
  fileEntries: ZipFileEntry[],
  bufferEntries: ZipBufferEntry[],
  forceZip64: boolean,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipFilePath);
    const archive = archiver('zip', {
      zlib: { level: 0 },
      store: true,
      forceZip64,
    });

    let settled = false;
    const fail = (err: unknown): void => {
      if (settled) return;
      settled = true;
      archive.abort();
      output.destroy();
      reject(err instanceof Error ? err : new Error(getErrorMessage(err)));
    };

    output.on('close', () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    });
    output.on('error', fail);
    archive.on('error', fail);
    archive.on('warning', (warn) => {
      if (warn.code !== 'ENOENT') {
        fail(warn);
      }
    });

    archive.pipe(output);

    for (const entry of fileEntries) {
      archive.file(entry.filePath, { name: entry.name });
    }
    for (const extra of bufferEntries) {
      const payload = typeof extra.content === 'string' ? Buffer.from(extra.content, 'utf-8') : extra.content;
      archive.append(payload, { name: extra.name, store: true });
    }

    void archive.finalize().catch(fail);
  });

/**
 * Compresses each categorized directory into its own discrete ZIP archive inside outputDir.
 */
const packageSeparateCategoryZips = async (
  categorizedDir: string,
  outputDir: string,
): Promise<{
  createdCategoryZips: string[];
  catZipEntries: ZipFileEntry[];
  totalCategoryZipBytes: number;
}> => {
  const createdCategoryZips: string[] = [];
  const catZipEntries: ZipFileEntry[] = [];
  let totalCategoryZipBytes = 0;

  if (!fs.existsSync(categorizedDir)) {
    return { createdCategoryZips, catZipEntries, totalCategoryZipBytes };
  }

  for (const folder of fs.readdirSync(categorizedDir)) {
    const folderPath = path.join(categorizedDir, folder);
    if (!fs.statSync(folderPath).isDirectory()) continue;

    const matchingCat = Object.values(FILE_CATEGORIES).find((cat) => cat.folderName === folder);
    const catZipFileName = matchingCat ? matchingCat.zipFileName : `${folder}.zip`;
    const catZipFilePath = path.join(outputDir, catZipFileName);
    const folderSize = getDirectorySizeBytes(folderPath);

    await compressDirectoryToZipAsync(folderPath, catZipFilePath, {
      storeOnly: true,
      forceZip64: folderSize >= ZIP64_THRESHOLD_BYTES,
    });

    createdCategoryZips.push(catZipFileName);
    if (fs.existsSync(catZipFilePath)) {
      totalCategoryZipBytes += fs.statSync(catZipFilePath).size;
      catZipEntries.push({ name: catZipFileName, filePath: catZipFilePath });
    }
  }

  return { createdCategoryZips, catZipEntries, totalCategoryZipBytes };
};

/**
 * Builds the JSON audit report string for the completed pipeline job.
 */
const buildDefenseReportJson = (params: {
  jobId: string;
  startTimeMs: number;
  createdCategoryZips: string[];
  transformedPackage: TransformedPackage;
}): string => {
  const report = {
    project: 'Distributed Pipeline Visualizer (PD-101)',
    jobId: params.jobId,
    architecture: '4-Layer Distributed Microservice Pipeline with Categorical Clones',
    executionTimeline: {
      startedAt: new Date(params.startTimeMs).toISOString(),
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - params.startTimeMs,
    },
    distributionAudit: {
      worker1Port: 5051,
      worker2Port: 5052,
      worker3Port: 5053,
      orchestratorPort: 5050,
      stagesExecuted: [
        'Ingestion & Extraction',
        'Format Alignment & Caching',
        'Categorized Folder Structuring',
        'Categorical Parallel Compression',
      ],
    },
    categoricalOutputs: params.createdCategoryZips,
    contentMetrics: params.transformedPackage,
  };
  return JSON.stringify(report, null, 2);
};

/**
 * Builds the HTML pipeline completion summary document.
 */
const buildSummaryHtml = (jobId: string, startTimeMs: number, processedCount: number): string => `<!DOCTYPE html>
<html>
<head><title>Distributed Pipeline Completion Summary</title>
<style>
body { font-family: system-ui, sans-serif; background: #0b0f19; color: #f1f5f9; padding: 30px; }
.card { background: #131c2e; border: 1px solid #1e293b; border-radius: 8px; padding: 24px; max-width: 600px; margin: 0 auto; }
h1 { color: #38bdf8; font-size: 20px; }
.badge { display: inline-block; background: #22c55e; color: #000; font-weight: bold; padding: 4px 10px; border-radius: 999px; }
</style>
</head>
<body>
<div class="card">
  <h1>Distributed Pipeline Visualizer - Job Completed</h1>
  <p><span class="badge">SUCCESS</span> Pipeline Job ID: <code>${jobId}</code></p>
  <p>Duration: <strong>${((Date.now() - startTimeMs) / 1000).toFixed(2)}s</strong></p>
  <p>Processed Entities: <strong>${processedCount}</strong></p>
  <hr style="border-color: #1e293b"/>
  <p style="color: #94a3b8; font-size: 13px;">Demonstrated: Process isolation, REST payload exchange, WebSocket telemetry, Distributed fault management.</p>
</div>
</body>
</html>`;

/**
 * Writes report artifacts to outputDir and returns them as archive extraFiles entries.
 */
const writeAndCollectReportArtifacts = (params: {
  outputDir: string;
  jobId: string;
  startTimeMs: number;
  createdCategoryZips: string[];
  transformedPackage: TransformedPackage;
}): ZipBufferEntry[] => {
  const reportJson = buildDefenseReportJson({
    jobId: params.jobId,
    startTimeMs: params.startTimeMs,
    createdCategoryZips: params.createdCategoryZips,
    transformedPackage: params.transformedPackage,
  });
  const summaryHtml = buildSummaryHtml(
    params.jobId,
    params.startTimeMs,
    params.transformedPackage.processedCount,
  );

  fs.writeFileSync(path.join(params.outputDir, 'DISTRIBUTED-DEFENSE-REPORT.json'), reportJson, 'utf-8');
  fs.writeFileSync(path.join(params.outputDir, 'PIPELINE-SUMMARY.html'), summaryHtml, 'utf-8');

  return [
    { name: 'DISTRIBUTED-DEFENSE-REPORT.json', content: reportJson },
    { name: 'PIPELINE-SUMMARY.html', content: summaryHtml },
  ];
};

app.get('/health', (_req, res) => {
  const mem = process.memoryUsage();
  res.json({
    nodeId: 'worker-3',
    name: 'Worker 3: Packaging & Output Aggregator Node',
    port: PORT,
    status: currentNodeStatus,
    memoryMb: Math.round(mem.heapUsed / 1024 / 1024),
    uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    activeJobId: currentActiveJob,
  });
});

app.post('/process', async (req, res) => {
  const {
    jobId,
    transformedPackage,
    originalSizeBytes = 10485760,
    startTimeMs = Date.now(),
    speedMultiplier = 1,
    outputMode = 'SEPARATE_ZIPS',
  } = req.body as ProcessRequestBody;

  if (!transformedPackage) {
    return res.status(400).json({ error: 'Missing transformedPackage' });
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
    nodeId: 'worker3',
    status: 'processing',
    message: `Worker 3 compiling final distribution artifacts (${outputMode === 'SINGLE_ZIP' ? 'Single OUTPUT.zip with subfolders' : 'Discrete Categorized ZIPs'}) for job ${safeJobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1200 / speedMultiplier));

  try {
    const jobDir = resolveSafeJobDir(resolveJobsBaseDir(), safeJobId);
    const outputDir = path.join(jobDir, 'output');
    const categorizedDir = path.join(jobDir, 'categorized');
    fs.mkdirSync(outputDir, { recursive: true });

    await new Promise<void>((resolve) => setTimeout(resolve, baseDelay));

    const shouldForceZip64 = originalSizeBytes >= ZIP64_THRESHOLD_BYTES;
    let createdCategoryZips: string[];
    let outputFileName: string;
    let outputFilePath: string;

    if (outputMode === 'SEPARATE_ZIPS') {
      const packaged = await packageSeparateCategoryZips(categorizedDir, outputDir);
      createdCategoryZips = packaged.createdCategoryZips;

      const reportExtras = writeAndCollectReportArtifacts({
        outputDir,
        jobId: safeJobId,
        startTimeMs,
        createdCategoryZips,
        transformedPackage,
      });

      outputFileName = `distributed-result-${safeJobId.slice(0, 8)}.zip`;
      outputFilePath = path.join(outputDir, outputFileName);

      await writeStoredZipArchive(
        outputFilePath,
        packaged.catZipEntries,
        reportExtras,
        packaged.totalCategoryZipBytes >= ZIP64_THRESHOLD_BYTES || shouldForceZip64,
      );
    } else {
      outputFileName = 'OUTPUT.zip';
      outputFilePath = path.join(outputDir, outputFileName);
      createdCategoryZips = ['OUTPUT.zip'];

      const reportExtras = writeAndCollectReportArtifacts({
        outputDir,
        jobId: safeJobId,
        startTimeMs,
        createdCategoryZips,
        transformedPackage,
      });

      if (fs.existsSync(categorizedDir)) {
        await compressDirectoryToZipAsync(categorizedDir, outputFilePath, {
          storeOnly: true,
          extraFiles: reportExtras,
          forceZip64: shouldForceZip64,
        });
      } else {
        await writeStoredZipArchive(outputFilePath, [], reportExtras, shouldForceZip64);
      }
    }

    const stats = fs.statSync(outputFilePath);
    const outputSizeBytes = stats.size;
    const compressionRatioPercent =
      originalSizeBytes > 0 ? Math.round((1 - outputSizeBytes / originalSizeBytes) * 100) : 0;
    const elapsedMs = Date.now() - startTimeMs;

    const result: PackagedResult = {
      jobId: safeJobId,
      outputFileName,
      originalSizeBytes,
      outputSizeBytes,
      compressionRatioPercent,
      filesProcessedCount: transformedPackage.processedCount,
      elapsedMs,
      outputFilePath,
      downloadUrl: `/api/download/${safeJobId}`,
      completedAt: Date.now(),
      outputMode,
      categoricalOutputs: createdCategoryZips,
    };

    currentNodeStatus = 'completed';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker3',
      status: 'completed',
      message: `Worker 3 finalized bundle: ${outputFileName} (${(outputSizeBytes / 1024 / 1024).toFixed(2)} MB in ${(elapsedMs / 1000).toFixed(2)}s).`,
    });

    return res.json({ success: true, data: result });
  } catch (error: unknown) {
    const errMsg = getErrorMessage(error);
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker3',
      status: 'error',
      message: `Worker 3 packaging error: ${errMsg}`,
    });

    return res.status(500).json({ success: false, error: errMsg });
  }
});

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 3: Packager] Running as isolated process on port ${PORT}`);
  });
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  server.timeout = 0;
  server.on('error', (err: unknown) => {
    if (getErrnoCode(err) === 'EADDRINUSE') {
      console.warn(`[Worker 3: Packager] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 3: Packager] Server error:', err);
    }
  });
}

export default app;
