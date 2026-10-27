import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import worker1App from '../src/backend/workers/worker1-extract.js';
import worker2App from '../src/backend/workers/worker2-transform.js';
import worker3App from '../src/backend/workers/worker3-package.js';
import AdmZip from 'adm-zip';

describe('Live Microservice Cluster Network Tests', () => {
  let server1: http.Server;
  let server2: http.Server;
  let server3: http.Server;

  beforeAll(async () => {
    // Start workers on test ports
    await new Promise<void>((resolve) => {
      server1 = worker1App.listen(5101, () => resolve());
    });
    await new Promise<void>((resolve) => {
      server2 = worker2App.listen(5102, () => resolve());
    });
    await new Promise<void>((resolve) => {
      server3 = worker3App.listen(5103, () => resolve());
    });
  });

  afterAll(async () => {
    await new Promise((r) => server1.close(r));
    await new Promise((r) => server2.close(r));
    await new Promise((r) => server3.close(r));
  });

  it('Worker 1 responds to /health on port 5101', async () => {
    const res = await fetch('http://localhost:5101/health');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.nodeId).toBe('worker-1');
  });

  it('Worker 2 responds to /health on port 5102', async () => {
    const res = await fetch('http://localhost:5102/health');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.nodeId).toBe('worker-2');
  });

  it('Worker 3 responds to /health on port 5103', async () => {
    const res = await fetch('http://localhost:5103/health');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.nodeId).toBe('worker-3');
  });

  it('Full Sequential Distributed Pipeline: Ingest -> Transform -> Package', async () => {
    const testZip = new AdmZip();
    testZip.addFile('demo_image.png', Buffer.from('PNG_BYTES_SAMPLE'));
    testZip.addFile('dataset.csv', Buffer.from('col1,col2\n10,20\n30,40'));
    const zipBase64 = testZip.toBuffer().toString('base64');
    const jobId = 'e2e-test-' + Date.now();

    // 1. Worker 1 Extract
    const w1Res = await fetch('http://localhost:5101/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, zipBase64, speedMultiplier: 10 }),
    });
    expect(w1Res.status).toBe(200);
    const w1Data = await w1Res.json();
    expect(w1Data.data.totalFiles).toBe(2);

    // 2. Worker 2 Transform
    const w2Res = await fetch('http://localhost:5102/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, extractedPackage: w1Data.data, speedMultiplier: 10 }),
    });
    expect(w2Res.status).toBe(200);
    const w2Data = await w2Res.json();
    expect(w2Data.data.categories.images).toBe(1);
    expect(w2Data.data.categories.dataFiles).toBe(1);

    // 3. Worker 3 Package
    const w3Res = await fetch('http://localhost:5103/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, transformedPackage: w2Data.data, speedMultiplier: 10 }),
    });
    expect(w3Res.status).toBe(200);
    const w3Data = await w3Res.json();
    expect(w3Data.data.outputFileName).toBeDefined();
    expect(w3Data.data.downloadUrl).toBe(`/api/download/${jobId}`);
  });

  it('Fault Tolerance: Injected failure on Worker 2 returns HTTP 500 and halts', async () => {
    const jobId = 'fault-test-' + Date.now();
    const fakeExtracted = {
      jobId,
      files: [{ name: 'f.txt', size: 10, checksum: 'abc', type: 'txt' }],
    };

    const res = await fetch('http://localhost:5102/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, extractedPackage: fakeExtracted, forceFailure: true }),
    });

    expect(res.status).toBe(500);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.error).toContain('FAULT INJECTION');
  });
});
