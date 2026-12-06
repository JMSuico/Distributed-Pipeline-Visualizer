import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import worker1App from '../src/backend/workers/worker1-extract.js';
import worker2App from '../src/backend/workers/worker2-transform.js';
import worker3App from '../src/backend/workers/worker3-package.js';
import { extractArchiveSafelyAsync } from '../src/backend/shared/runtime-helpers.js';
import type { ExtractedPackage, TransformedPackage } from '../src/shared/types.js';

const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'pd101-rar-store-'));
const CREATED_JOB_IDS: string[] = [];

interface WorkerProcessResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

const listenEphemeral = (
  handler: http.RequestListener,
): Promise<{ server: http.Server; baseUrl: string }> =>
  new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server: srv, baseUrl: `http://127.0.0.1:${port}` });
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

const countFilesRecursively = (rootDir: string): number => {
  if (!fs.existsSync(rootDir)) {
    return 0;
  }
  let count = 0;
  const queue: string[] = [rootDir];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        queue.push(fullPath);
      } else if (entry.isFile()) {
        count += 1;
      }
    }
  }
  return count;
};

const findRarExecutable = (): string => {
  const candidates = [
    'C:\\Program Files\\WinRAR\\Rar.exe',
    'C:\\Program Files (x86)\\WinRAR\\Rar.exe',
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('WinRAR Rar.exe executable not found on system');
  }
  return found;
};

describe('RAR Extraction, >5000 Non-Truncation, Zero-Compression STORE & Real Download Contracts', () => {
  let worker1Server: http.Server;
  let worker1Url: string;
  let worker2Server: http.Server;
  let worker2Url: string;
  let worker3Server: http.Server;
  let worker3Url: string;

  beforeAll(async () => {
    const [w1, w2, w3] = await Promise.all([
      listenEphemeral(worker1App),
      listenEphemeral(worker2App),
      listenEphemeral(worker3App),
    ]);
    worker1Server = w1.server;
    worker1Url = w1.baseUrl;
    worker2Server = w2.server;
    worker2Url = w2.baseUrl;
    worker3Server = w3.server;
    worker3Url = w3.baseUrl;
  });

  afterAll(async () => {
    await Promise.all([
      closeServer(worker1Server),
      closeServer(worker2Server),
      closeServer(worker3Server),
    ]);

    for (const jobId of CREATED_JOB_IDS) {
      const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
      fs.rmSync(jobDir, { recursive: true, force: true });
    }

    fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  });

  it('extracts real multi-folder .rar archives cleanly and returns false on invalid fake.rar', async () => {
    const rarExe = findRarExecutable();
    const rarSourceDir = path.join(TEMP_ROOT, 'rar-source');
    const folderDir = path.join(rarSourceDir, 'folder');
    const docsDir = path.join(rarSourceDir, 'docs');
    fs.mkdirSync(folderDir, { recursive: true });
    fs.mkdirSync(docsDir, { recursive: true });

    const songContent = Buffer.from('ID3-REAL-RAR-MP3-PAYLOAD');
    const docxContent = Buffer.from('PK-REAL-RAR-DOCX-PAYLOAD');
    fs.writeFileSync(path.join(folderDir, 'song.mp3'), songContent);
    fs.writeFileSync(path.join(docsDir, 'notes.docx'), docxContent);

    const realRarPath = path.join(TEMP_ROOT, 'multi-folder.rar');
    execFileSync(rarExe, ['a', '-r', realRarPath, 'folder', 'docs'], {
      cwd: rarSourceDir,
      stdio: 'ignore',
    });

    expect(fs.existsSync(realRarPath)).toBe(true);
    const rarStats = fs.statSync(realRarPath);

    const helperExtractDir = path.join(TEMP_ROOT, 'rar-helper-out');
    fs.mkdirSync(helperExtractDir, { recursive: true });
    const helperSuccess = await extractArchiveSafelyAsync(realRarPath, helperExtractDir, rarStats.size);
    expect(helperSuccess).toBe(true);
    expect(fs.readFileSync(path.join(helperExtractDir, 'folder', 'song.mp3'))).toEqual(songContent);
    expect(fs.readFileSync(path.join(helperExtractDir, 'docs', 'notes.docx'))).toEqual(docxContent);

    const rarJobId = 'test-rar-w1-extract';
    CREATED_JOB_IDS.push(rarJobId);

    const w1Res = await fetch(`${worker1Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: rarJobId,
        zipFilePath: realRarPath,
        originalFileName: 'multi-folder.rar',
        speedMultiplier: 100,
      }),
    });

    expect(w1Res.status).toBe(200);
    const w1Payload = (await w1Res.json()) as WorkerProcessResponse<ExtractedPackage>;
    expect(w1Payload.success).toBe(true);
    expect(w1Payload.data?.totalFiles).toBe(2);

    const w1ExtractDir = path.resolve(process.cwd(), 'temp', 'jobs', rarJobId, 'extracted');
    expect(fs.readFileSync(path.join(w1ExtractDir, 'folder', 'song.mp3'))).toEqual(songContent);
    expect(fs.readFileSync(path.join(w1ExtractDir, 'docs', 'notes.docx'))).toEqual(docxContent);

    const fakeRarPath = path.join(TEMP_ROOT, 'fake.rar');
    const fakeBytes = crypto.randomBytes(256);
    fs.writeFileSync(fakeRarPath, fakeBytes);
    const fakeExtractDir = path.join(TEMP_ROOT, 'fake-rar-out');
    fs.mkdirSync(fakeExtractDir, { recursive: true });

    const fakeResult = await extractArchiveSafelyAsync(fakeRarPath, fakeExtractDir, fakeBytes.length);
    expect(fakeResult).toBe(false);
  }, 30000);

  it('processes 5150 files across 3 folders without 5000-file truncation across Worker 1 and Worker 2', async () => {
    const zip = new AdmZip();
    const totalExpected = 5150;
    const tinyPayload = Buffer.from('tiny');

    for (let i = 0; i < totalExpected; i += 1) {
      if (i % 3 === 0) {
        zip.addFile(`folder_a/doc_${i}.txt`, tinyPayload);
      } else if (i % 3 === 1) {
        zip.addFile(`folder_b/script_${i}.py`, tinyPayload);
      } else {
        zip.addFile(`folder_c/data_${i}.json`, tinyPayload);
      }
    }

    const largeZipPath = path.join(TEMP_ROOT, 'bulk-5150.zip');
    zip.writeZip(largeZipPath);

    const bulkJobId = 'test-bulk-5150-files';
    CREATED_JOB_IDS.push(bulkJobId);

    const w1Res = await fetch(`${worker1Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: bulkJobId,
        zipFilePath: largeZipPath,
        originalFileName: 'bulk-5150.zip',
        speedMultiplier: 100,
      }),
    });

    expect(w1Res.status).toBe(200);
    const w1Payload = (await w1Res.json()) as WorkerProcessResponse<ExtractedPackage>;
    expect(w1Payload.success).toBe(true);
    expect(w1Payload.data?.totalFiles).toBe(totalExpected);
    expect(w1Payload.data?.files.length).toBe(totalExpected);

    const w2Res = await fetch(`${worker2Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: bulkJobId,
        extractedPackage: w1Payload.data,
        speedMultiplier: 100,
      }),
    });

    expect(w2Res.status).toBe(200);
    const w2Payload = (await w2Res.json()) as WorkerProcessResponse<TransformedPackage>;
    expect(w2Payload.success).toBe(true);
    expect(w2Payload.data?.processedCount).toBe(totalExpected);

    const categorizedDir = path.resolve(process.cwd(), 'temp', 'jobs', bulkJobId, 'categorized');
    const categorizedFileCount = countFilesRecursively(categorizedDir);
    expect(categorizedFileCount).toBe(totalExpected);
  }, 90000);

  it('packages Worker 3 SEPARATE_ZIPS and SINGLE_ZIP outputs using zero-compression STORE method (method === 0)', async () => {
    const repeatedText = 'REPEAT_PATTERN_'.repeat(500);

    const sepJobId = 'test-w3-store-separate';
    CREATED_JOB_IDS.push(sepJobId);
    const sepJobDir = path.resolve(process.cwd(), 'temp', 'jobs', sepJobId);
    const sepTextDir = path.join(sepJobDir, 'categorized', 'TEXT DOCUMENTS');
    fs.mkdirSync(sepTextDir, { recursive: true });
    fs.writeFileSync(path.join(sepTextDir, 'repeated.txt'), repeatedText, 'utf-8');

    const sepRes = await fetch(`${worker3Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: sepJobId,
        outputMode: 'SEPARATE_ZIPS',
        transformedPackage: {
          jobId: sepJobId,
          processedCount: 1,
          categories: { images: 0, documents: 1, dataFiles: 0, others: 0 },
          metadataIndex: {
            totalEntities: 1,
            avgFileSizeKb: 8,
            checksumTreeRoot: 'abc123',
            keywordsCount: 10,
          },
          transformedPath: path.join(sepJobDir, 'transformed'),
          transformedAt: Date.now(),
        },
        originalSizeBytes: Buffer.byteLength(repeatedText, 'utf-8'),
        speedMultiplier: 100,
      }),
    });

    expect(sepRes.status).toBe(200);
    const sepTextZipPath = path.join(sepJobDir, 'output', 'TEXT DOCUMENTS.zip');
    expect(fs.existsSync(sepTextZipPath)).toBe(true);

    const sepZip = new AdmZip(fs.readFileSync(sepTextZipPath));
    const sepEntries = sepZip.getEntries();
    expect(sepEntries.length).toBeGreaterThan(0);
    for (const entry of sepEntries) {
      expect(entry.header.method).toBe(0);
    }

    const singleJobId = 'test-w3-store-single';
    CREATED_JOB_IDS.push(singleJobId);
    const singleJobDir = path.resolve(process.cwd(), 'temp', 'jobs', singleJobId);
    const singleTextDir = path.join(singleJobDir, 'categorized', 'TEXT DOCUMENTS');
    fs.mkdirSync(singleTextDir, { recursive: true });
    fs.writeFileSync(path.join(singleTextDir, 'repeated.txt'), repeatedText, 'utf-8');

    const singleRes = await fetch(`${worker3Url}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: singleJobId,
        outputMode: 'SINGLE_ZIP',
        transformedPackage: {
          jobId: singleJobId,
          processedCount: 1,
          categories: { images: 0, documents: 1, dataFiles: 0, others: 0 },
          metadataIndex: {
            totalEntities: 1,
            avgFileSizeKb: 8,
            checksumTreeRoot: 'abc123',
            keywordsCount: 10,
          },
          transformedPath: path.join(singleJobDir, 'transformed'),
          transformedAt: Date.now(),
        },
        originalSizeBytes: Buffer.byteLength(repeatedText, 'utf-8'),
        speedMultiplier: 100,
      }),
    });

    expect(singleRes.status).toBe(200);
    const singleZipPath = path.join(singleJobDir, 'output', 'OUTPUT.zip');
    expect(fs.existsSync(singleZipPath)).toBe(true);

    const singleZip = new AdmZip(fs.readFileSync(singleZipPath));
    const singleEntries = singleZip.getEntries();
    expect(singleEntries.length).toBeGreaterThan(0);
    expect(
      singleEntries.some(
        (entry) => entry.entryName.replace(/\\/g, '/') === 'TEXT DOCUMENTS/repeated.txt',
      ),
    ).toBe(true);
    for (const entry of singleEntries) {
      expect(entry.header.method).toBe(0);
    }
  }, 30000);

  it('does not contain fake 52-byte archive stub in src/frontend/App.tsx', () => {
    const appTsxPath = path.resolve(process.cwd(), 'src', 'frontend', 'App.tsx');
    const appTsxSource = fs.readFileSync(appTsxPath, 'utf-8');
    expect(appTsxSource).not.toContain('PD-101 Distributed Pipeline Verified Archive Package');
  });
});
