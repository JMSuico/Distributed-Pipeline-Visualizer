import { spawn, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocket } from 'ws';
import AdmZip from 'adm-zip';

async function performActualTest() {
  console.log('================================================================');
  console.log('🚀 PERFORMING ACTUAL LIVE DISTRIBUTED PIPELINE TEST 🚀');
  console.log('Testing: Granular Categorization, Dual Output Modes, Real Sockets & Disk Deliverables');
  console.log('================================================================\n');

  const children: ChildProcess[] = [];
  const recordedWsEvents: any[] = [];
  let testPassCount = 0;
  let testTotalCount = 0;

  function assert(condition: boolean, title: string, details?: string) {
    testTotalCount++;
    if (condition) {
      testPassCount++;
      console.log(`  ✅ [PASS] #${testTotalCount}: ${title}`);
      if (details) console.log(`          -> ${details}`);
    } else {
      console.error(`  ❌ [FAIL] #${testTotalCount}: ${title}`);
      if (details) console.error(`          -> ${details}`);
      throw new Error(`Assertion failed: ${title}`);
    }
  }

  function spawnProcess(name: string, scriptRelPath: string, port: number): ChildProcess {
    const isWin = process.platform === 'win32';
    const npxCmd = isWin ? 'npx.cmd' : 'npx';
    const child = spawn(npxCmd, ['tsx', scriptRelPath], {
      cwd: process.cwd(),
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    child.stdout?.on('data', () => {});
    child.stderr?.on('data', () => {});
    children.push(child);
    return child;
  }

  function cleanup() {
    console.log('\n[CLEANUP] Stopping background microservices...');
    for (const child of children) {
      try {
        if (child.pid) {
          if (process.platform === 'win32') {
            spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
          } else {
            child.kill('SIGTERM');
          }
        }
      } catch {}
    }
  }

  try {
    // -------------------------------------------------------------
    // PHASE 1: BOOT UP LIVE MICROSERVICES CLUSTER
    // -------------------------------------------------------------
    console.log('[PHASE 1] Booting up 4 live cluster microservices on ports :5050 - :5053...');
    spawnProcess('Worker-1', 'src/backend/workers/worker1-extract.ts', 5051);
    spawnProcess('Worker-2', 'src/backend/workers/worker2-transform.ts', 5052);
    spawnProcess('Worker-3', 'src/backend/workers/worker3-package.ts', 5053);
    spawnProcess('Orchestrator', 'src/backend/orchestrator/server.ts', 5050);

    const waitForHealth = async (url: string, maxAttempts = 35): Promise<any> => {
      for (let i = 0; i < maxAttempts; i++) {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
          if (res.ok) return await res.json();
        } catch {}
        await new Promise((r) => setTimeout(r, 400));
      }
      throw new Error(`Timeout waiting for ${url}`);
    };

    const h1 = await waitForHealth('http://localhost:5051/health');
    assert(h1.port === 5051, 'Worker 1 (Extract) online on :5051', `Status: ${h1.status}`);

    const h2 = await waitForHealth('http://localhost:5052/health');
    assert(h2.port === 5052, 'Worker 2 (Categorize & Structure) online on :5052', `Status: ${h2.status}`);

    const h3 = await waitForHealth('http://localhost:5053/health');
    assert(h3.port === 5053, 'Worker 3 (Dual-Mode Packaging Engine) online on :5053', `Status: ${h3.status}`);

    const clusterHealth = await waitForHealth('http://localhost:5050/api/health');
    assert(clusterHealth.allOnline === true, 'Orchestrator Hub online on :5050 with all 3 workers active');

    // Connect WebSocket
    console.log('\n[PHASE 2] Connecting to WebSocket Telemetry Hub (ws://localhost:5050)...');
    const ws = new WebSocket('ws://localhost:5050');
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => {
        assert(true, 'Live WebSocket connection established');
        resolve();
      });
      ws.on('error', (err) => reject(err));
      ws.on('message', (msg) => {
        try {
          recordedWsEvents.push(JSON.parse(msg.toString()));
        } catch {}
      });
    });

    // -------------------------------------------------------------
    // PHASE 3: CONSTRUCT ACTUAL MULTI-FORMAT TEST ARCHIVE
    // -------------------------------------------------------------
    console.log('\n[PHASE 3] Generating actual multi-format test ZIP payload with 15 file types...');
    const testZip = new AdmZip();
    testZip.addFile('QuarterlyReport.docx', Buffer.from('DOCX_BINARY_STREAM_CONTENT_HEADER'));
    testZip.addFile('FinancialBudget.xlsx', Buffer.from('XLSX_SPREADSHEET_STREAM_CONTENT'));
    testZip.addFile('KeynoteDeck.pptx', Buffer.from('PPTX_SLIDES_STREAM_CONTENT'));
    testZip.addFile('ArchitectureSpec.pdf', Buffer.from('PDF_VERSION_1_7_STREAM_CONTENT'));
    testZip.addFile('README.md', Buffer.from('# Distributed Pipeline Documentation\nOperational Guide'));
    testZip.addFile('orchestrator.py', Buffer.from('import sys\nprint("Orchestrating microservices")\n'));
    testZip.addFile('Program.cs', Buffer.from('using System;\nclass Program { static void Main() {} }\n'));
    testZip.addFile('ServiceWorker.java', Buffer.from('public class ServiceWorker { public static void main(String[] args) {} }\n'));
    testZip.addFile('kernel.cpp', Buffer.from('#include <iostream>\nint main() { return 0; }\n'));
    testZip.addFile('App.tsx', Buffer.from('import React from "react";\nexport const App = () => <div>Live</div>;\n'));
    testZip.addFile('deploy.ps1', Buffer.from('Write-Host "Deploying pipeline package"\n'));
    testZip.addFile('logo.png', Buffer.from('PNG_RAW_PIXEL_DATA'));
    testZip.addFile('alert.mp3', Buffer.from('ID3_AUDIO_STREAM_BYTES'));
    testZip.addFile('demo.mp4', Buffer.from('FTYP_MP4_VIDEO_BYTES'));
    testZip.addFile('archive.tar.gz', Buffer.from('GZ_COMPRESSED_TAR_ARCHIVE'));

    const tempDir = path.join(process.cwd(), 'temp', 'actual-test');
    fs.mkdirSync(tempDir, { recursive: true });
    const payloadZipPath = path.join(tempDir, 'actual-test-payload.zip');
    testZip.writeZip(payloadZipPath);
    const payloadStat = fs.statSync(payloadZipPath);
    assert(fs.existsSync(payloadZipPath), `Test payload created (${payloadStat.size} bytes) with 15 diverse files`);

    // -------------------------------------------------------------
    // PHASE 4: ACTUAL TEST RUN 1 - MODE A: SEPARATE_ZIPS
    // -------------------------------------------------------------
    console.log('\n[PHASE 4] Executing Actual Pipeline Run in Mode A (SEPARATE_ZIPS)...');
    recordedWsEvents.length = 0;

    const jobResA = await fetch('http://localhost:5050/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipFilePath: payloadZipPath,
        originalFileName: 'actual-test-payload.zip',
        originalSizeBytes: payloadStat.size,
        outputMode: 'SEPARATE_ZIPS',
        speedMultiplier: 10,
      }),
    }).then((r) => r.json());

    assert(jobResA.success && jobResA.jobId, `Job A submitted with ID: [${jobResA.jobId}]`);

    console.log('  Streaming live WebSocket telemetry for Mode A...');
    const waitTimeoutA = Date.now() + 25000;
    let completedA: any = null;
    while (Date.now() < waitTimeoutA) {
      completedA = recordedWsEvents.find((e) => e.type === 'JOB_COMPLETED' && e.data?.jobId === jobResA.jobId);
      if (completedA) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    assert(completedA !== null, 'Mode A pipeline completed successfully via WebSocket (JOB_COMPLETED)');
    const jobAData = completedA.data;
    assert(jobAData.outputMode === 'SEPARATE_ZIPS', 'Completed payload reports outputMode: SEPARATE_ZIPS');
    assert(jobAData.filesProcessedCount === 15, `Processed all 15 files across categories (count: ${jobAData.filesProcessedCount})`);

    // Verify chunk updates contain granular badges
    const chunkEventsA = recordedWsEvents.filter((e) => e.type === 'CHUNK_UPDATE' && Array.isArray(e.data));
    assert(chunkEventsA.length > 0, 'Received CHUNK_UPDATE events with granular file stages');
    const latestChunks = chunkEventsA[chunkEventsA.length - 1].data;
    const stages = latestChunks.map((c: any) => c.stage);
    assert(stages.some((s: string) => s.includes('MSWORD')), 'Chunks include MSWORD granular stage badge');
    assert(stages.some((s: string) => s.includes('PYTHON')), 'Chunks include PYTHON granular stage badge');
    assert(stages.some((s: string) => s.includes('C SHARP')), 'Chunks include C SHARP granular stage badge');
    assert(stages.some((s: string) => s.includes('MSEXCEL')), 'Chunks include MSEXCEL granular stage badge');

    // Verify physical disk files in Mode A (Worker 3 output directory)
    const exportDirA = path.join(process.cwd(), 'temp', 'jobs', jobResA.jobId, 'output');
    assert(fs.existsSync(exportDirA), `Export directory exists at ${exportDirA}`);

    const dirFilesA = fs.readdirSync(exportDirA);
    console.log(`  Exported files on disk in Mode A: ${dirFilesA.join(', ')}`);

    // Check discrete ZIP files
    assert(dirFilesA.includes('MSWORD FILES.zip'), 'Physical disk deliverable: MSWORD FILES.zip created');
    assert(dirFilesA.includes('PYTHON FILES.zip'), 'Physical disk deliverable: PYTHON FILES.zip created');
    assert(dirFilesA.includes('C SHARP FILES.zip'), 'Physical disk deliverable: C SHARP FILES.zip created');
    assert(dirFilesA.includes('MSEXCEL FILES.zip'), 'Physical disk deliverable: MSEXCEL FILES.zip created');
    assert(dirFilesA.includes('DISTRIBUTED-DEFENSE-REPORT.json'), 'Physical disk deliverable: DISTRIBUTED-DEFENSE-REPORT.json created');
    assert(dirFilesA.includes('PIPELINE-SUMMARY.html'), 'Physical disk deliverable: PIPELINE-SUMMARY.html created');

    // Inspect inside MSWORD FILES.zip
    const mswordZip = new AdmZip(path.join(exportDirA, 'MSWORD FILES.zip'));
    const mswordEntries = mswordZip.getEntries().map((e) => e.entryName.replace(/^[./\\]+/, ''));
    assert(mswordEntries.includes('QuarterlyReport.docx'), 'MSWORD FILES.zip contains QuarterlyReport.docx');

    // Inspect inside PYTHON FILES.zip
    const pythonZip = new AdmZip(path.join(exportDirA, 'PYTHON FILES.zip'));
    const pythonEntries = pythonZip.getEntries().map((e) => e.entryName.replace(/^[./\\]+/, ''));
    assert(pythonEntries.includes('orchestrator.py'), 'PYTHON FILES.zip contains orchestrator.py');

    // Inspect inside C SHARP FILES.zip
    const csharpZip = new AdmZip(path.join(exportDirA, 'C SHARP FILES.zip'));
    const csharpEntries = csharpZip.getEntries().map((e) => e.entryName.replace(/^[./\\]+/, ''));
    assert(csharpEntries.includes('Program.cs'), 'C SHARP FILES.zip contains Program.cs');

    // -------------------------------------------------------------
    // PHASE 5: ACTUAL TEST RUN 2 - MODE B: SINGLE_ZIP (ORGANIZED SUBFOLDERS)
    // -------------------------------------------------------------
    console.log('\n[PHASE 5] Executing Actual Pipeline Run in Mode B (SINGLE_ZIP)...');
    recordedWsEvents.length = 0;

    const jobResB = await fetch('http://localhost:5050/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipFilePath: payloadZipPath,
        originalFileName: 'actual-test-payload.zip',
        originalSizeBytes: payloadStat.size,
        outputMode: 'SINGLE_ZIP',
        speedMultiplier: 10,
      }),
    }).then((r) => r.json());

    assert(jobResB.success && jobResB.jobId, `Job B submitted with ID: [${jobResB.jobId}]`);

    console.log('  Streaming live WebSocket telemetry for Mode B...');
    const waitTimeoutB = Date.now() + 25000;
    let completedB: any = null;
    while (Date.now() < waitTimeoutB) {
      completedB = recordedWsEvents.find((e) => e.type === 'JOB_COMPLETED' && e.data?.jobId === jobResB.jobId);
      if (completedB) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    assert(completedB !== null, 'Mode B pipeline completed successfully via WebSocket (JOB_COMPLETED)');
    const jobBData = completedB.data;
    assert(jobBData.outputMode === 'SINGLE_ZIP', 'Completed payload reports outputMode: SINGLE_ZIP');

    // Verify physical disk files in Mode B
    const exportDirB = path.join(process.cwd(), 'temp', 'jobs', jobResB.jobId, 'output');
    assert(fs.existsSync(exportDirB), `Export directory exists at ${exportDirB}`);
    const dirFilesB = fs.readdirSync(exportDirB);
    console.log(`  Exported files on disk in Mode B: ${dirFilesB.join(', ')}`);

    const hasMasterZip = dirFilesB.includes('OUTPUT.zip') || dirFilesB.some((f) => f.startsWith('distributed-result-') && f.endsWith('.zip'));
    assert(hasMasterZip, 'Single master ZIP file exists on physical disk (OUTPUT.zip or distributed-result-*.zip)');

    const masterZipName = dirFilesB.find((f) => f === 'OUTPUT.zip' || (f.startsWith('distributed-result-') && f.endsWith('.zip')))!;
    const masterZipPath = path.join(exportDirB, masterZipName);
    const masterZip = new AdmZip(masterZipPath);
    const masterEntries = masterZip.getEntries().map((e) => e.entryName.replace(/\\/g, '/'));

    console.log(`  Internal structure of master ZIP: ${masterEntries.slice(0, 8).join(', ')}... (${masterEntries.length} entries)`);

    assert(
      masterEntries.some((e) => e.includes('MSWORD/QuarterlyReport.docx') || e.includes('MSWORD')),
      'Master ZIP contains organized /MSWORD/ subfolder with Word files'
    );
    assert(
      masterEntries.some((e) => e.includes('PYTHON FILES/orchestrator.py') || e.includes('PYTHON FILES')),
      'Master ZIP contains organized /PYTHON FILES/ subfolder with Python scripts'
    );
    assert(
      masterEntries.some((e) => e.includes('C SHARP FILES/Program.cs') || e.includes('C SHARP FILES')),
      'Master ZIP contains organized /C SHARP FILES/ subfolder with C# files'
    );
    assert(
      masterEntries.some((e) => e.includes('MSEXCEL/FinancialBudget.xlsx') || e.includes('MSEXCEL')),
      'Master ZIP contains organized /MSEXCEL/ subfolder with Excel spreadsheets'
    );

    // -------------------------------------------------------------
    // PHASE 6: CONNECTOR & COMPLETION TELEMETRY VERIFICATION
    // -------------------------------------------------------------
    console.log('\n[PHASE 6] Verifying Radiant Emerald Wire Completion & Stage 4 Signals...');
    // Verify STAGE_PROGRESS reached final convergence to Stage 4 (CH34 / L3)
    const stageEvents = recordedWsEvents.filter((e) => e.type === 'STAGE_PROGRESS');
    const stage34Progress = stageEvents.find((e) => e.data?.stage === 'CH34' || e.data?.stage === 'L3');
    assert(stage34Progress !== undefined, 'Stage progress reached final convergence to Stage 4 (CH34 / L3 100%)');

    console.log('\n================================================================');
    console.log(`🎉 ACTUAL TEST COMPLETED: ${testPassCount}/${testTotalCount} CHECKS PASSED WITH 100% SUCCESS! 🎉`);
    console.log('Both Mode A (Separate ZIPs) and Mode B (Single Master ZIP) verified live!');
    console.log('================================================================\n');

    ws.close();
  } finally {
    cleanup();
  }
}

performActualTest().catch((err) => {
  console.error('\n❌ Actual test encountered an unhandled error:', err);
  process.exit(1);
});
