import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import orchestratorApp from '../src/backend/orchestrator/server.js';
import worker1App from '../src/backend/workers/worker1-extract.js';
import worker3App from '../src/backend/workers/worker3-package.js';
import { postJsonLongRunning } from '../src/backend/orchestrator/pipeline-runner.js';
import {
  compressDirectoryToZipAsync,
  extractArchiveSafelyAsync,
  listArchiveEntriesSafely,
} from '../src/backend/shared/runtime-helpers.js';
import { MAX_TOTAL_ZIP_SIZE_BYTES } from '../src/shared/file-categories.js';
import type { UploadStreamResponse } from '../src/shared/types.js';

const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'pd101-streaming-10gb-'));
const CREATED_JOB_IDS: string[] = [];
const CREATED_UPLOAD_PATHS: string[] = [];

const listenEphemeral = (
  handler: http.RequestListener,
): Promise<{ server: http.Server; baseUrl: string; port: number }> =>
  new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server: srv, baseUrl: `http://127.0.0.1:${port}`, port });
    });
  });

const closeServer = (srv?: http.Server): Promise<void> =>
  new Promise((resolve) => {
    if (!srv) {
      resolve();
      return;
    }
    srv.close(() => resolve());
  });

describe('10GB Streaming Pipeline Contracts (Upload, Multi-Archive Worker 1, Streaming Worker 3, Async Helpers)', () => {
  let orchestratorServer: http.Server;
  let orchestratorUrl: string;
  let orchestratorPort: number;

  let worker1Server: http.Server;
  let worker1Url: string;

  let worker3Server: http.Server;
  let worker3Url: string;

  beforeAll(async () => {
    const [orch, w1, w3] = await Promise.all([
      listenEphemeral(orchestratorApp),
      listenEphemeral(worker1App),
      listenEphemeral(worker3App),
    ]);
    orchestratorServer = orch.server;
    orchestratorUrl = orch.baseUrl;
    orchestratorPort = orch.port;
    worker1Server = w1.server;
    worker1Url = w1.baseUrl;
    worker3Server = w3.server;
    worker3Url = w3.baseUrl;
  });

  afterAll(async () => {
    await Promise.all([
      closeServer(orchestratorServer),
      closeServer(worker1Server),
      closeServer(worker3Server),
    ]);

    for (const jobId of CREATED_JOB_IDS) {
      const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
      fs.rmSync(jobDir, { recursive: true, force: true });
    }

    for (const uploadedPath of CREATED_UPLOAD_PATHS) {
      fs.rmSync(uploadedPath, { force: true });
    }

    fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  });

  it('POST /api/upload streams multipart archives to disk and returns UploadStreamResponse', async () => {
    const zip1 = new AdmZip();
    zip1.addFile('doc1.pdf', Buffer.from('%PDF-1.4 part1'));
    const part1Buf = zip1.toBuffer();

    const zip2 = new AdmZip();
    zip2.addFile('script.py', Buffer.from('print("part2")'));
    const part2Buf = zip2.toBuffer();

    const form = new FormData();
    form.append('files', new Blob([new Uint8Array(part1Buf)], { type: 'application/zip' }), 'part1.zip');
    form.append('files', new Blob([new Uint8Array(part2Buf)], { type: 'application/zip' }), 'part2.zip');

    const res = await fetch(`${orchestratorUrl}/api/upload`, {
      method: 'POST',
      body: form,
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as UploadStreamResponse;
    expect(body.success).toBe(true);
    expect(body.filePaths).toHaveLength(2);
    expect(body.totalBytes).toBe(part1Buf.length + part2Buf.length);
    expect(typeof body.primaryFilePath).toBe('string');
    expect(body.primaryFilePath.length).toBeGreaterThan(0);
    expect(body.analysis?.totalFiles).toBeGreaterThanOrEqual(2);

    for (const filePath of body.filePaths) {
      CREATED_UPLOAD_PATHS.push(filePath);
      expect(fs.existsSync(filePath)).toBe(true);
    }
  });

  it('POST /api/upload rejects Content-Length exceeding 10GB + 10MB overhead with HTTP 413', async () => {
    const declaredOversizedBytes = MAX_TOTAL_ZIP_SIZE_BYTES + 20 * 1024 * 1024;

    const statusCode = await new Promise<number>((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: orchestratorPort,
          path: '/api/upload',
          method: 'POST',
          headers: {
            'Content-Type': 'multipart/form-data; boundary=----Test10GBBoundary',
            'Content-Length': String(declaredOversizedBytes),
          },
        },
        (res) => {
          const code = res.statusCode ?? 0;
          res.resume();
          req.destroy();
          resolve(code);
        },
      );

      req.setTimeout(3000, () => {
        req.destroy(new Error('Timed out waiting for early 413 response'));
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.flushHeaders();
    });

    expect(statusCode).toBe(413);
  });

  it('POST /api/jobs rejects originalSizeBytes > MAX_TOTAL_ZIP_SIZE_BYTES with HTTP 413', async () => {
    const res = await fetch(`${orchestratorUrl}/api/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalFileName: 'oversized-10gb.zip',
        originalSizeBytes: MAX_TOTAL_ZIP_SIZE_BYTES + 1,
        outputMode: 'SEPARATE_ZIPS',
      }),
    });

    expect(res.status).toBe(413);
    const data = (await res.json()) as { success?: boolean; error?: string };
    expect(data.success).toBe(false);
    expect(typeof data.error).toBe('string');
  });

  it('Worker 1 extracts multi-archive zipFilePaths into extracted/ and rejects >10GB with HTTP 413', async () => {
    const archiveA = new AdmZip();
    archiveA.addFile('alpha.py', Buffer.from('print("alpha")'));
    const archiveAPath = path.join(TEMP_ROOT, 'archiveA.zip');
    archiveA.writeZip(archiveAPath);

    const archiveB = new AdmZip();
    archiveB.addFile('beta.txt', Buffer.from('beta text payload'));
    const archiveBPath = path.join(TEMP_ROOT, 'archiveB.zip');
    archiveB.writeZip(archiveBPath);

    const multiJobId = 'test-w1-multi-10gb';
    CREATED_JOB_IDS.push(multiJobId);

    const resOk = await fetch(`${worker1Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: multiJobId,
        zipFilePaths: [archiveAPath, archiveBPath],
        originalFileName: 'multi-part.zip',
        speedMultiplier: 10,
      }),
    });

    expect(resOk.status).toBe(200);
    const okPayload = (await resOk.json()) as { success: boolean; data: { totalFiles: number } };
    expect(okPayload.success).toBe(true);
    expect(okPayload.data.totalFiles).toBe(2);

    const extractDir = path.resolve(process.cwd(), 'temp', 'jobs', multiJobId, 'extracted');
    expect(fs.existsSync(path.join(extractDir, 'alpha.py'))).toBe(true);
    expect(fs.existsSync(path.join(extractDir, 'beta.txt'))).toBe(true);

    const sparseOverPath = path.join(TEMP_ROOT, 'sparse-over-10gb.zip');
    const fd = fs.openSync(sparseOverPath, 'w');
    try {
      fs.ftruncateSync(fd, MAX_TOTAL_ZIP_SIZE_BYTES + 1);
    } finally {
      fs.closeSync(fd);
    }

    const overJobId = 'test-w1-over-10gb';
    CREATED_JOB_IDS.push(overJobId);

    const resOver = await fetch(`${worker1Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: overJobId,
        zipFilePaths: [sparseOverPath],
        originalFileName: 'sparse-over-10gb.zip',
        speedMultiplier: 10,
      }),
    });

    expect(resOver.status).toBe(413);
    const overPayload = (await resOver.json()) as { success?: boolean };
    expect(overPayload.success).toBe(false);
  });

  it('Worker 3 SEPARATE_ZIPS includes category ZIPs > 31 MB in master bundle via streaming archiver', async () => {
    const jobId = 'test-w3-31mb-stream';
    CREATED_JOB_IDS.push(jobId);

    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const imagesDir = path.join(jobDir, 'categorized', 'IMAGE FILES');
    fs.mkdirSync(imagesDir, { recursive: true });

    const payloadBytes = 31 * 1024 * 1024;
    fs.writeFileSync(path.join(imagesDir, 'big.bin'), crypto.randomBytes(payloadBytes));

    const res = await fetch(`${worker3Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId,
        outputMode: 'SEPARATE_ZIPS',
        transformedPackage: { processedCount: 1, categories: { images: 1 } },
        originalSizeBytes: payloadBytes,
        speedMultiplier: 10,
      }),
    });

    expect(res.status).toBe(200);
    const payload = (await res.json()) as { success: boolean; data: { outputFileName: string } };
    expect(payload.success).toBe(true);

    const masterZipPath = path.join(jobDir, 'output', `distributed-result-${jobId.slice(0, 8)}.zip`);
    expect(fs.existsSync(masterZipPath)).toBe(true);
    expect(fs.statSync(masterZipPath).size).toBeGreaterThan(30 * 1024 * 1024);

    const entries = listArchiveEntriesSafely(masterZipPath).map((entry) => entry.replace(/^[./\\]+/, ''));
    expect(entries).toContain('IMAGE FILES.zip');
    expect(entries).toContain('DISTRIBUTED-DEFENSE-REPORT.json');
    expect(entries).toContain('PIPELINE-SUMMARY.html');
  }, 20000);

  it('Worker 3 SINGLE_ZIP writes OUTPUT.zip with categorized folders and reports in a streaming pass', async () => {
    const jobId = 'test-w3-single-stream';
    CREATED_JOB_IDS.push(jobId);

    const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    const pyDir = path.join(jobDir, 'categorized', 'PYTHON FILES');
    fs.mkdirSync(pyDir, { recursive: true });
    fs.writeFileSync(path.join(pyDir, 'main.py'), 'print("streaming")\n', 'utf-8');

    const res = await fetch(`${worker3Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId,
        outputMode: 'SINGLE_ZIP',
        transformedPackage: { processedCount: 1, categories: { python: 1 } },
        originalSizeBytes: 1024,
        speedMultiplier: 10,
      }),
    });

    expect(res.status).toBe(200);
    const payload = (await res.json()) as { success: boolean; data: { outputFileName: string } };
    expect(payload.success).toBe(true);
    expect(payload.data.outputFileName).toBe('OUTPUT.zip');

    const outputZipPath = path.join(jobDir, 'output', 'OUTPUT.zip');
    expect(fs.existsSync(outputZipPath)).toBe(true);

    const entries = listArchiveEntriesSafely(outputZipPath).map((entry) =>
      entry.replace(/^[./\\]+/, '').replace(/\\/g, '/'),
    );
    expect(entries).toContain('PYTHON FILES/main.py');
    expect(entries).toContain('DISTRIBUTED-DEFENSE-REPORT.json');
    expect(entries).toContain('PIPELINE-SUMMARY.html');
  });

  it('compressDirectoryToZipAsync and extractArchiveSafelyAsync perform full async round-trip', async () => {
    const srcDir = path.join(TEMP_ROOT, 'async-roundtrip-src');
    const nestedDir = path.join(srcDir, 'nested');
    fs.mkdirSync(nestedDir, { recursive: true });
    fs.writeFileSync(path.join(nestedDir, 'hello.txt'), 'hello 10gb streaming', 'utf-8');
    fs.writeFileSync(path.join(srcDir, 'config.json'), '{"stream":true}', 'utf-8');

    const zipOutPath = path.join(TEMP_ROOT, 'async-roundtrip.zip');
    await compressDirectoryToZipAsync(srcDir, zipOutPath, {
      storeOnly: true,
      extraFiles: [{ name: 'EXTRA-REPORT.json', content: '{"extra":1}' }],
    });

    expect(fs.existsSync(zipOutPath)).toBe(true);
    const zipStat = fs.statSync(zipOutPath);
    expect(zipStat.size).toBeGreaterThan(0);

    const extractOutDir = path.join(TEMP_ROOT, 'async-roundtrip-extracted');
    fs.mkdirSync(extractOutDir, { recursive: true });
    const extracted = await extractArchiveSafelyAsync(zipOutPath, extractOutDir, zipStat.size);
    expect(extracted).toBe(true);

    expect(fs.readFileSync(path.join(extractOutDir, 'nested', 'hello.txt'), 'utf-8')).toBe('hello 10gb streaming');
    expect(fs.readFileSync(path.join(extractOutDir, 'config.json'), 'utf-8')).toBe('{"stream":true}');
    expect(fs.readFileSync(path.join(extractOutDir, 'EXTRA-REPORT.json'), 'utf-8')).toBe('{"extra":1}');
  });

  it('postJsonLongRunning posts JSON cleanly without undici 300s headersTimeout', async () => {
    const echoServer = await listenEphemeral((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, received: Buffer.concat(chunks).toString('utf-8') }));
      });
    });

    try {
      const response = await postJsonLongRunning(`${echoServer.baseUrl}/process`, { ping: '10gb' });
      expect(response.ok).toBe(true);
      const data = (await response.json()) as { ok: boolean; received: string };
      expect(data.ok).toBe(true);
      expect(data.received).toContain('"ping":"10gb"');
    } finally {
      await closeServer(echoServer.server);
    }
  });
});
