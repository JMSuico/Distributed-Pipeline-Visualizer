import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { NodeStatus, PackagedResult } from '../../shared/types.js';

const app = express();
const PORT = Number(process.env.PORT) || 5003;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:5000';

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
  const { jobId, transformedPackage, originalSizeBytes = 10485760, startTimeMs = Date.now(), speedMultiplier = 1 } = req.body;

  if (!jobId || !transformedPackage) {
    return res.status(400).json({ error: 'Missing jobId or transformedPackage' });
  }

  currentNodeStatus = 'processing';
  currentActiveJob = jobId;

  await sendTelemetry('NODE_STATUS_CHANGE', {
    nodeId: 'worker3',
    status: 'processing',
    message: `Worker 3 compiling final optimized distribution bundle and defense report for job ${jobId}`,
  });

  const baseDelay = Math.max(200, Math.floor(1200 / speedMultiplier));

  try {
    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const outputDir = path.join(jobDir, 'output');
    fs.mkdirSync(outputDir, { recursive: true });

    await new Promise((r) => setTimeout(r, baseDelay));

    const zip = new AdmZip();
    const extractDir = path.join(jobDir, 'extracted');
    if (fs.existsSync(extractDir)) {
      zip.addLocalFolder(extractDir, 'extracted_files');
    }

    const report = {
      project: 'Distributed Pipeline Visualizer (PD-101)',
      jobId,
      architecture: '2-Layer Distributed Microservice Pipeline (Orchestrator + 3 Worker Nodes)',
      executionTimeline: {
        startedAt: new Date(startTimeMs).toISOString(),
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - startTimeMs,
      },
      distributionAudit: {
        worker1Port: 5001,
        worker2Port: 5002,
        worker3Port: 5003,
        orchestratorPort: 5000,
        stagesExecuted: ['Ingestion & Extraction', 'Content Transformation & Analytics', 'Packaging & Aggregation'],
      },
      contentMetrics: transformedPackage,
    };

    zip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from(JSON.stringify(report, null, 2), 'utf-8'));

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

    const outputFileName = `distributed-result-${jobId.slice(0, 8)}.zip`;
    const outputFilePath = path.join(outputDir, outputFileName);
    zip.writeZip(outputFilePath);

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

app.listen(PORT, () => {
  console.log(`[Worker 3: Packager] Running as isolated process on port ${PORT}`);
});

export default app;
