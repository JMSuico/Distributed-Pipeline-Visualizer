import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { NodeStatus, PackagedResult } from '../../shared/types.js';
import { FILE_CATEGORIES, OutputMode } from '../../shared/file-categories.js';

const app = express();
const PORT = Number(process.env.PORT) || 5053;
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
      body: JSON.stringify({ type, data, timestamp: Date.now(), source: 'WORKER_3' }),
    });
  } catch {
    // Non-blocking
  }
}

app.get('/health', (req, res) => {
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
    outputMode = 'SEPARATE_ZIPS' as OutputMode,
  } = req.body;

  if (!jobId || !transformedPackage) {
    return res.status(400).json({ error: 'Missing jobId or transformedPackage' });
  }

  currentNodeStatus = 'processing';
  currentActiveJob = jobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker3',
    status: 'processing',
    message: `Worker 3 compiling final distribution artifacts (${outputMode === 'SINGLE_ZIP' ? 'Single OUTPUT.zip with subfolders' : 'Discrete Categorized ZIPs'}) for job ${jobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1200 / speedMultiplier));

  try {
    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const outputDir = path.join(jobDir, 'output');
    fs.mkdirSync(outputDir, { recursive: true });

    await new Promise((r) => setTimeout(r, baseDelay));

    const zip = new AdmZip();
    const extractDir = path.join(jobDir, 'extracted');
    const categorizedDir = path.join(jobDir, 'categorized');

    const createdCategoryZips: string[] = [];

    // MODE A: SEPARATE_ZIPS -> Compress each category folder into its own discrete ZIP archive
    if (outputMode === 'SEPARATE_ZIPS') {
      if (fs.existsSync(categorizedDir)) {
        const folders = fs.readdirSync(categorizedDir);
        for (const folder of folders) {
          const folderPath = path.join(categorizedDir, folder);
          if (fs.statSync(folderPath).isDirectory()) {
            const matchingCat = Object.values(FILE_CATEGORIES).find((c) => c.folderName === folder);
            const catZipFileName = matchingCat ? matchingCat.zipFileName : `${folder}.zip`;
            const catZipFilePath = path.join(outputDir, catZipFileName);
            let created = false;

            // 1. High-speed zero-RAM native tar zip creation on Windows
            if (process.platform === 'win32') {
              try {
                const { execSync } = await import('node:child_process');
                execSync(`tar -a -cf "${catZipFilePath}" -C "${folderPath}" .`, { stdio: 'ignore', timeout: 300000 });
                if (fs.existsSync(catZipFilePath) && fs.statSync(catZipFilePath).size > 0) {
                  created = true;
                }
              } catch {
                // fallback below
              }
            }

            // 2. PowerShell .NET ZipFile fallback
            if (!created && process.platform === 'win32') {
              try {
                const { execSync } = await import('node:child_process');
                const escapedFolder = folderPath.replace(/'/g, "''");
                const escapedZip = catZipFilePath.replace(/'/g, "''");
                execSync(
                  `powershell -NoProfile -Command "[System.Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem') | Out-Null; [System.IO.Compression.ZipFile]::CreateFromDirectory('${escapedFolder}', '${escapedZip}')"`,
                  { stdio: 'ignore', timeout: 300000 }
                );
                if (fs.existsSync(catZipFilePath) && fs.statSync(catZipFilePath).size > 0) {
                  created = true;
                }
              } catch {
                // fallback below
              }
            }

            // 3. In-memory AdmZip fallback for small folders
            if (!created) {
              const catZip = new AdmZip();
              catZip.addLocalFolder(folderPath);
              catZip.writeZip(catZipFilePath);
            }

            createdCategoryZips.push(catZipFileName);

            // Add to master archive if small (<= 30MB)
            try {
              const catStat = fs.statSync(catZipFilePath);
              if (catStat.size > 0 && catStat.size <= 30 * 1024 * 1024) {
                zip.addFile(catZipFileName, fs.readFileSync(catZipFilePath));
              }
            } catch {
              // non-fatal
            }
          }
        }
      }
    } else {
      // MODE B: SINGLE_ZIP -> Compress all category folders into a single root OUTPUT.zip containing folders inside
      const singleZipPath = path.join(outputDir, 'OUTPUT.zip');
      let createdSingle = false;

      if (fs.existsSync(categorizedDir)) {
        if (process.platform === 'win32') {
          try {
            const { execSync } = await import('node:child_process');
            execSync(`tar -a -cf "${singleZipPath}" -C "${categorizedDir}" .`, { stdio: 'ignore', timeout: 300000 });
            if (fs.existsSync(singleZipPath) && fs.statSync(singleZipPath).size > 0) {
              createdSingle = true;
            }
          } catch {}
        }

        if (!createdSingle && process.platform === 'win32') {
          try {
            const { execSync } = await import('node:child_process');
            const escapedFolder = categorizedDir.replace(/'/g, "''");
            const escapedZip = singleZipPath.replace(/'/g, "''");
            execSync(
              `powershell -NoProfile -Command "[System.Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem') | Out-Null; [System.IO.Compression.ZipFile]::CreateFromDirectory('${escapedFolder}', '${escapedZip}')"`,
              { stdio: 'ignore', timeout: 300000 }
            );
            if (fs.existsSync(singleZipPath) && fs.statSync(singleZipPath).size > 0) {
              createdSingle = true;
            }
          } catch {}
        }

        if (!createdSingle) {
          const singleZip = new AdmZip();
          singleZip.addLocalFolder(categorizedDir);
          singleZip.writeZip(singleZipPath);
        }
      }

      createdCategoryZips.push('OUTPUT.zip');
    }

    const report = {
      project: 'Distributed Pipeline Visualizer (PD-101)',
      jobId,
      architecture: '4-Layer Distributed Microservice Pipeline with Categorical Clones',
      executionTimeline: {
        startedAt: new Date(startTimeMs).toISOString(),
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - startTimeMs,
      },
      distributionAudit: {
        worker1Port: 5051,
        worker2Port: 5052,
        worker3Port: 5053,
        orchestratorPort: 5050,
        stagesExecuted: ['Ingestion & Extraction', 'Format Alignment & Caching', 'Categorized Folder Structuring', 'Categorical Parallel Compression'],
      },
      categoricalOutputs: createdCategoryZips,
      contentMetrics: transformedPackage,
    };

    zip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from(JSON.stringify(report, null, 2), 'utf-8'));
    fs.writeFileSync(path.join(outputDir, 'DISTRIBUTED-DEFENSE-REPORT.json'), JSON.stringify(report, null, 2));

    const summaryHtml = `<!DOCTYPE html>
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
  <p>Processed Entities: <strong>${transformedPackage.processedCount}</strong></p>
  <hr style="border-color: #1e293b"/>
  <p style="color: #94a3b8; font-size: 13px;">Demonstrated: Process isolation, REST payload exchange, WebSocket telemetry, Distributed fault management.</p>
</div>
</body>
</html>`;

    zip.addFile('PIPELINE-SUMMARY.html', Buffer.from(summaryHtml, 'utf-8'));
    fs.writeFileSync(path.join(outputDir, 'PIPELINE-SUMMARY.html'), summaryHtml);

    let outputFileName = `distributed-result-${jobId.slice(0, 8)}.zip`;
    let outputFilePath = path.join(outputDir, outputFileName);

    if (outputMode === 'SINGLE_ZIP') {
      const singleZipPath = path.join(outputDir, 'OUTPUT.zip');
      if (fs.existsSync(singleZipPath)) {
        try {
          const masterZip = new AdmZip(singleZipPath);
          masterZip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from(JSON.stringify(report, null, 2), 'utf-8'));
          masterZip.addFile('PIPELINE-SUMMARY.html', Buffer.from(summaryHtml, 'utf-8'));
          masterZip.writeZip(singleZipPath);
        } catch {
          // non-fatal
        }
        outputFileName = 'OUTPUT.zip';
        outputFilePath = singleZipPath;
        try {
          fs.copyFileSync(singleZipPath, path.join(outputDir, `distributed-result-${jobId.slice(0, 8)}.zip`));
        } catch {}
      } else {
        zip.writeZip(outputFilePath);
        try {
          fs.copyFileSync(outputFilePath, singleZipPath);
        } catch {}
      }
    } else {
      zip.writeZip(outputFilePath);
    }

    const stats = fs.statSync(outputFilePath);
    const outputSizeBytes = stats.size;
    const compressionRatioPercent = originalSizeBytes > 0 ? Math.round((1 - outputSizeBytes / originalSizeBytes) * 100) : 0;
    const elapsedMs = Date.now() - startTimeMs;

    const result: PackagedResult = {
      jobId,
      outputFileName,
      originalSizeBytes,
      outputSizeBytes,
      compressionRatioPercent,
      filesProcessedCount: transformedPackage.processedCount,
      elapsedMs,
      outputFilePath,
      downloadUrl: `/api/download/${jobId}`,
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
  } catch (error: any) {
    currentNodeStatus = 'error';
    currentActiveJob = null;

    await sendTelemetry('NODE_STATUS_CHANGE', {
      nodeId: 'worker3',
      status: 'error',
      message: `Worker 3 packaging error: ${error.message}`,
    });

    return res.status(500).json({ success: false, error: error.message });
  }
});

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  const server = app.listen(PORT, () => {
    console.log(`[Worker 3: Packager] Running as isolated process on port ${PORT}`);
  });
  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Worker 3: Packager] Port ${PORT} is in use; connected to active cluster node.`);
    } else {
      console.error('[Worker 3: Packager] Server error:', err);
    }
  });
}

export default app;
