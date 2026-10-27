import { spawn, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocket } from 'ws';
import AdmZip from 'adm-zip';

async function runHardChallenge() {
  console.log('================================================================');
  console.log('⚡ HARD CHALLENGE: FULL SYSTEM VERIFICATION & RUNTIME AUDIT ⚡');
  console.log('================================================================\n');

  const children: ChildProcess[] = [];
  const recordedWsEvents: any[] = [];
  let testPassCount = 0;
  let testTotalCount = 0;

  function assert(condition: boolean, title: string, details?: string) {
    testTotalCount++;
    if (condition) {
      testPassCount++;
      console.log(`  [PASS] #${testTotalCount}: ${title}`);
      if (details) console.log(`         -> ${details}`);
    } else {
      console.error(`  [FAIL] #${testTotalCount}: ${title}`);
      if (details) console.error(`         -> ${details}`);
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

    child.stdout?.on('data', (d) => {
      // console.log(`[${name}] ${d.toString().trim()}`);
    });

    child.stderr?.on('data', (d) => {
      // console.error(`[${name}:err] ${d.toString().trim()}`);
    });

    children.push(child);
    return child;
  }

  function cleanup() {
    console.log('\n[CLEANUP] Terminating spawned worker processes...');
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
    // 1. SPAWN ALL 4 INDEPENDENT MICROSERVICES AS SEPARATE OS PROCESSES
    console.log('[STEP 1] Spawning 4 isolated Node.js child processes on Ports 5050, 5051, 5052, 5053...');
    spawnProcess('Worker-1', 'src/backend/workers/worker1-extract.ts', 5051);
    spawnProcess('Worker-2', 'src/backend/workers/worker2-transform.ts', 5052);
    spawnProcess('Worker-3', 'src/backend/workers/worker3-package.ts', 5053);
    spawnProcess('Orchestrator', 'src/backend/orchestrator/server.ts', 5050);

    // Poll until all 4 ports respond to HTTP GET /health
    console.log('  Waiting for cluster microservices to bind network ports...');
    const waitForHealth = async (url: string, maxAttempts = 30): Promise<any> => {
      for (let i = 0; i < maxAttempts; i++) {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
          if (res.ok) return await res.json();
        } catch {}
        await new Promise((r) => setTimeout(r, 400));
      }
      throw new Error(`Timeout waiting for ${url} to report healthy`);
    };

    const h1 = await waitForHealth('http://localhost:5051/health');
    assert(h1.port === 5051 && h1.nodeId === 'worker-1', 'Worker 1 (Extractor) online on Port 5051', `Memory: ${h1.memoryMb}MB`);

    const h2 = await waitForHealth('http://localhost:5052/health');
    assert(h2.port === 5052 && h2.nodeId === 'worker-2', 'Worker 2 (Transformer) online on Port 5052', `Memory: ${h2.memoryMb}MB`);

    const h3 = await waitForHealth('http://localhost:5053/health');
    assert(h3.port === 5053 && h3.nodeId === 'worker-3', 'Worker 3 (Packager) online on Port 5053', `Memory: ${h3.memoryMb}MB`);

    const clusterHealth = await waitForHealth('http://localhost:5050/api/health');
    assert(clusterHealth.allOnline === true, 'Orchestrator confirms all 3 workers are online and responsive');
    assert(clusterHealth.workers.length === 3, 'Cluster reports 3 active independent worker processes');

    // 2. VERIFY WEBSOCKET BROADCASTING & REAL-TIME STREAMING
    console.log('\n[STEP 2] Connecting to WebSocket Telemetry Hub (ws://localhost:5050)...');
    const ws = new WebSocket('ws://localhost:5050');
    
    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => {
        assert(true, 'WebSocket client connected to ws://localhost:5050');
        resolve();
      });
      ws.on('error', (err) => reject(err));
      ws.on('message', (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          recordedWsEvents.push(parsed);
        } catch {}
      });
    });

    // 3. TEST SAMPLE 10MB ZIP GENERATION
    console.log('\n[STEP 3] Testing 10MB ZIP File Generator (/api/generate-sample-zip)...');
    const genRes = await fetch('http://localhost:5050/api/generate-sample-zip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sizeMb: 10 }),
    }).then((r) => r.json());

    assert(genRes.success === true, 'Sample ZIP generator returned HTTP success');
    assert(fs.existsSync(genRes.filePath), `File physically created at ${genRes.filePath}`);
    const stat = fs.statSync(genRes.filePath);
    const actualMb = stat.size / 1024 / 1024;
    assert(actualMb >= 9.9 && actualMb <= 10.5, `Generated ZIP size verified: ${actualMb.toFixed(2)} MB`);

    const testZip = new AdmZip(genRes.filePath);
    const entries = testZip.getEntries();
    assert(entries.length > 5, `ZIP archive contains ${entries.length} valid internal partitioned files`);

    // 4. TEST END-TO-END DISTRIBUTED PIPELINE EXECUTION (NORMAL RUN)
    console.log('\n[STEP 4] Testing End-to-End Pipeline Execution (Normal Run)...');
    recordedWsEvents.length = 0; // Clear events

    const jobRes = await fetch('http://localhost:5050/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipFilePath: genRes.filePath,
        originalFileName: genRes.fileName,
        originalSizeBytes: stat.size,
        speedMultiplier: 5,
        injectFailure: false,
      }),
    }).then((r) => r.json());

    assert(jobRes.success === true && jobRes.jobId, `Job submitted successfully: Job ID [${jobRes.jobId}]`);

    console.log('  Waiting for pipeline workers to complete stages...');
    let completedEvent: any = null;
    const timeoutAt = Date.now() + 20000;

    while (Date.now() < timeoutAt) {
      completedEvent = recordedWsEvents.find((e) => e.type === 'JOB_COMPLETED');
      if (completedEvent) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    assert(completedEvent !== null, 'Received JOB_COMPLETED WebSocket event from Orchestrator');
    assert(completedEvent.data.outputFileName.endsWith('.zip'), `Output package generated: ${completedEvent.data.outputFileName}`);
    assert(completedEvent.data.filesProcessedCount > 0, `Worker 2 & 3 processed ${completedEvent.data.filesProcessedCount} entities`);
    assert(completedEvent.data.elapsedMs > 0, `Total distributed execution time: ${(completedEvent.data.elapsedMs / 1000).toFixed(2)}s`);

    // Verify connector events were broadcast
    const connectorEvents = recordedWsEvents.filter((e) => e.type === 'CONNECTOR_STATUS_CHANGE');
    assert(connectorEvents.some((e) => e.data.connectorId === 'connector-upload-w1' && e.data.state === 'active'), 'Connector 1 (Upload -> W1) emitted ACTIVE (Blue line)');
    assert(connectorEvents.some((e) => e.data.connectorId === 'connector-w1-w2' && e.data.state === 'active'), 'Connector 2 (W1 -> W2) emitted ACTIVE (Blue line)');
    assert(connectorEvents.some((e) => e.data.connectorId === 'connector-w2-w3' && e.data.state === 'active'), 'Connector 3 (W2 -> W3) emitted ACTIVE (Blue line)');
    assert(connectorEvents.some((e) => e.data.connectorId === 'connector-w3-output' && e.data.state === 'active'), 'Connector 4 (W3 -> Output) emitted ACTIVE (Blue line)');

    // Verify node status transitions
    const nodeEvents = recordedWsEvents.filter((e) => e.type === 'NODE_STATUS_CHANGE');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker1' && e.data.status === 'processing'), 'Worker 1 emitted PROCESSING (Light Green)');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker1' && e.data.status === 'completed'), 'Worker 1 emitted COMPLETED');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker2' && e.data.status === 'processing'), 'Worker 2 emitted PROCESSING (Light Green)');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker2' && e.data.status === 'completed'), 'Worker 2 emitted COMPLETED');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker3' && e.data.status === 'processing'), 'Worker 3 emitted PROCESSING (Light Green)');
    assert(nodeEvents.some((e) => e.data.nodeId === 'worker3' && e.data.status === 'completed'), 'Worker 3 emitted COMPLETED');

    // 5. TEST DOWNLOAD ENDPOINT & VERIFY ARTIFACT CONTENTS
    console.log('\n[STEP 5] Testing Artifact Download Endpoint (/api/download/:jobId)...');
    const dlRes = await fetch(`http://localhost:5050/api/download/${jobRes.jobId}`);
    assert(dlRes.status === 200, 'HTTP GET /api/download/:jobId returned 200 OK');
    const dlBuffer = Buffer.from(await dlRes.arrayBuffer());
    assert(dlBuffer.length > 0, `Downloaded file non-empty: ${(dlBuffer.length / 1024 / 1024).toFixed(2)} MB`);

    const resultZip = new AdmZip(dlBuffer);
    const reportEntry = resultZip.getEntry('DISTRIBUTED-DEFENSE-REPORT.json');
    const htmlEntry = resultZip.getEntry('PIPELINE-SUMMARY.html');
    assert(reportEntry !== null, 'Output ZIP contains DISTRIBUTED-DEFENSE-REPORT.json');
    assert(htmlEntry !== null, 'Output ZIP contains PIPELINE-SUMMARY.html');

    // 6. TEST FAULT TOLERANCE & RED ERROR STATE INJECTION
    console.log('\n[STEP 6] Testing Fault Tolerance & Red Error State Injection (Simulated Failure)...');
    recordedWsEvents.length = 0;

    const failJobRes = await fetch('http://localhost:5050/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipFilePath: genRes.filePath,
        originalFileName: genRes.fileName,
        speedMultiplier: 5,
        injectFailure: true, // TRIGGER FAULT
      }),
    }).then((r) => r.json());

    assert(failJobRes.success === true, 'Fault injection job initiated');

    let failedEvent: any = null;
    const failTimeoutAt = Date.now() + 10000;
    while (Date.now() < failTimeoutAt) {
      failedEvent = recordedWsEvents.find((e) => e.type === 'JOB_FAILED');
      if (failedEvent) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    assert(failedEvent !== null, 'Received JOB_FAILED event over WebSocket');
    assert(failedEvent.data.error.includes('FAULT INJECTION'), `Accurate fault reason received: ${failedEvent.data.error}`);

    // Verify Worker 2 and Connector 2 turned RED
    const errNodeEvent = recordedWsEvents.find((e) => e.type === 'NODE_STATUS_CHANGE' && e.data.nodeId === 'worker2' && e.data.status === 'error');
    assert(errNodeEvent !== undefined, 'Worker 2 emitted error status (lights up RED)');

    const errConnEvent = recordedWsEvents.find((e) => e.type === 'CONNECTOR_STATUS_CHANGE' && e.data.connectorId === 'connector-w1-w2' && e.data.state === 'error');
    assert(errConnEvent !== undefined, 'Connector 2 emitted error state (turns RED)');

    // 7. VERIFY FRONTEND ASSETS AND CSS KEYFRAMES
    console.log('\n[STEP 7] Validating Frontend Production Distribution Assets...');
    const distHtml = path.resolve(process.cwd(), 'dist', 'index.html');
    assert(fs.existsSync(distHtml), 'dist/index.html exists and is generated');

    const distAssets = fs.readdirSync(path.resolve(process.cwd(), 'dist', 'assets'));
    const cssFile = distAssets.find((f) => f.endsWith('.css'));
    const jsFile = distAssets.find((f) => f.endsWith('.js'));
    assert(cssFile !== undefined, `Compiled CSS found: ${cssFile}`);
    assert(jsFile !== undefined, `Compiled JavaScript bundle found: ${jsFile}`);

    const cssContent = fs.readFileSync(path.join(process.cwd(), 'dist', 'assets', cssFile!), 'utf-8');
    assert(cssContent.includes('anim-flow-blue') || cssContent.includes('flowDash'), 'CSS contains anim-flow-blue / flowDash keyframe animation');
    assert(cssContent.includes('pulseGlowGreen') || cssContent.includes('node-processing'), 'CSS contains pulseGlowGreen keyframe for Light Green active state');
    assert(cssContent.includes('pulseGlowRed') || cssContent.includes('node-error'), 'CSS contains pulseGlowRed keyframe for Red failure state');

    // 8. VERIFY ELECTRON MAIN PROCESS SCRIPTS
    console.log('\n[STEP 8] Validating Electron Desktop Runtime Scripts...');
    const electronMain = path.resolve(process.cwd(), 'dist-electron', 'main.js');
    const electronPreload = path.resolve(process.cwd(), 'dist-electron', 'preload.js');
    assert(fs.existsSync(electronMain), 'dist-electron/main.js compiled and ready');
    assert(fs.existsSync(electronPreload), 'dist-electron/preload.js compiled and ready');

    ws.close();
    cleanup();

    console.log('\n================================================================');
    console.log(`🏆 ALL ${testPassCount}/${testTotalCount} HARD CHALLENGE CHECKS PASSED WITH 100% SUCCESS! 🏆`);
    console.log('Both Frontend UI and Backend Distributed Cluster are fully functional.');
    console.log('================================================================\n');
    process.exit(0);
  } catch (err) {
    cleanup();
    console.error('\n❌ HARD CHALLENGE AUDIT FAILED:', err);
    process.exit(1);
  }
}

runHardChallenge();
