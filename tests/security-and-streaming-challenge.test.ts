import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { afterAll, describe, expect, it } from 'vitest';
import orchestratorApp from '../src/backend/orchestrator/server.js';
import {
  assertSafeFsPath,
  assertSafeJobId,
  compressDirectoryToZip,
  listArchiveEntriesSafely,
  resolveSafeChildPath,
  resolveSafeJobOutputDir,
} from '../src/backend/shared/runtime-helpers.js';

const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'pd101-challenge-sec-'));
const CREATED_JOB_IDS: string[] = [];

const startTestServer = (): Promise<{ server: http.Server; baseUrl: string }> =>
  new Promise((resolve) => {
    const server = orchestratorApp.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });

afterAll(() => {
  for (const jobId of CREATED_JOB_IDS) {
    const jobPath = path.resolve(process.cwd(), 'temp', 'jobs', jobId);
    fs.rmSync(jobPath, { recursive: true, force: true });
  }
  fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
});

describe('PERFORM-CHALLENGE Security, Traversal, Command Injection & Byte-Range Streaming', () => {
  describe('Domain 6: Path Traversal & Null-Byte Guards', () => {
    it.each([
      '../../Windows/System32',
      '..\\..\\etc\\passwd',
      '..',
      '.',
      '',
      'job-id\0.zip',
      'valid/../../escape',
      'job id with spaces',
    ])('rejects adversarial jobId "%s" via assertSafeJobId', (badJobId) => {
      expect(() => assertSafeJobId(badJobId)).toThrow(/Access Denied/i);
    });

    it('accepts valid UUID and alphanumeric jobIds', () => {
      const id = crypto.randomUUID();
      expect(assertSafeJobId(id)).toBe(id);
      expect(assertSafeJobId('job_2026-challenge_01')).toBe('job_2026-challenge_01');
    });

    it('blocks directory traversal and sibling-prefix escapes via resolveSafeChildPath', () => {
      const baseDir = path.join(TEMP_ROOT, 'sandbox');
      fs.mkdirSync(baseDir, { recursive: true });
      const siblingDir = path.join(TEMP_ROOT, 'sandbox-secret');
      fs.mkdirSync(siblingDir, { recursive: true });

      expect(() => resolveSafeChildPath(baseDir, '../sandbox-secret/key.txt')).toThrow(/Access Denied/);
      expect(() => resolveSafeChildPath(baseDir, '../../etc/passwd')).toThrow(/Access Denied/);
      expect(() => resolveSafeChildPath(baseDir, 'bad\0file.txt')).toThrow(/Access Denied/);
      expect(() => resolveSafeChildPath(baseDir, '.')).toThrow(/Access Denied/);

      const safeFile = resolveSafeChildPath(baseDir, 'output/result.zip');
      expect(safeFile).toBe(path.join(baseDir, 'output', 'result.zip'));
    });

    it('rejects null bytes and empty strings in assertSafeFsPath', () => {
      expect(() => assertSafeFsPath('', 'targetPath')).toThrow(/Invalid targetPath/);
      expect(() => assertSafeFsPath('C:\\temp\\bad\0path', 'targetPath')).toThrow(/Invalid targetPath/);
      expect(() => assertSafeFsPath(null, 'targetPath')).toThrow(/Invalid targetPath/);
    });
  });

  describe('Domain 6: Zero Shell Interpolation on Metacharacter Filenames', () => {
    it('compresses and inspects archives containing spaces and shell metacharacters without shell injection', () => {
      const srcDir = path.join(TEMP_ROOT, 'metachar-src');
      fs.mkdirSync(srcDir, { recursive: true });
      const markerFile = path.join(TEMP_ROOT, 'pwned-marker.txt');

      const weirdName = 'report & notes (v1) [final].txt';
      fs.writeFileSync(path.join(srcDir, weirdName), 'clean archive payload', 'utf8');

      const zipOutPath = path.join(TEMP_ROOT, 'bundle & test (1).zip');
      compressDirectoryToZip(srcDir, zipOutPath);
      expect(fs.existsSync(zipOutPath)).toBe(true);
      expect(fs.existsSync(markerFile)).toBe(false);

      if (process.platform === 'win32') {
        const entries = listArchiveEntriesSafely(zipOutPath).map((e) => e.replace(/^[./\\]+/, ''));
        expect(entries).toContain(weirdName);
      }
    });
  });

  describe('Domain 4 & 6: Live Orchestrator Endpoint Security & 206 Byte-Range Streaming', () => {
    it('blocks traversal on /api/download/:jobId & /api/export-destination and streams RFC 7233 206 Partial Content', async () => {
      const jobId = `sec-test-${Date.now()}`;
      CREATED_JOB_IDS.push(jobId);

      const outputDir = path.resolve(process.cwd(), 'temp', 'jobs', jobId, 'output');
      fs.mkdirSync(outputDir, { recursive: true });

      const zip = new AdmZip();
      zip.addFile('sample.txt', Buffer.from('A'.repeat(2048), 'utf8'));
      const zipPath = path.join(outputDir, 'OUTPUT.zip');
      zip.writeZip(zipPath);
      const totalBytes = fs.statSync(zipPath).size;

      const { server, baseUrl } = await startTestServer();
      try {
        // 1. Traversal blocked on /api/download/:jobId
        const badDownload = await fetch(`${baseUrl}/api/download/..%2F..%2Fpackage.json`);
        expect(badDownload.status).toBe(400);

        // 2. Traversal blocked on /api/export-destination
        const badExport = await fetch(`${baseUrl}/api/export-destination`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId: '../../escape', destinationPath: TEMP_ROOT, reveal: false }),
        });
        expect(badExport.status).toBe(400);

        // 3. Invalid empty / null-byte path blocked on /api/reveal-explorer
        const badReveal = await fetch(`${baseUrl}/api/reveal-explorer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filePath: 'bad\0path' }),
        });
        expect(badReveal.status).toBe(400);

        // 4. Standard full download advertises Accept-Ranges + nosniff
        const fullResp = await fetch(`${baseUrl}/api/download/${jobId}`);
        expect(fullResp.status).toBe(200);
        expect(fullResp.headers.get('accept-ranges')).toBe('bytes');
        expect(fullResp.headers.get('x-content-type-options')).toBe('nosniff');
        expect(fullResp.headers.get('x-accel-buffering')).toBe('no');
        const fullBuf = Buffer.from(await fullResp.arrayBuffer());
        expect(fullBuf.length).toBe(totalBytes);

        // 5. Partial Range request returns 206 Partial Content with exact Content-Range slice
        const partialResp = await fetch(`${baseUrl}/api/download/${jobId}`, {
          headers: { Range: 'bytes=0-63' },
        });
        expect(partialResp.status).toBe(206);
        expect(partialResp.headers.get('content-range')).toBe(`bytes 0-63/${totalBytes}`);
        expect(partialResp.headers.get('accept-ranges')).toBe('bytes');
        const partialBuf = Buffer.from(await partialResp.arrayBuffer());
        expect(partialBuf.length).toBe(64);
        expect(partialBuf.equals(fullBuf.subarray(0, 64))).toBe(true);

        // 6. Out-of-bounds range returns 416 Range Not Satisfiable
        const oobResp = await fetch(`${baseUrl}/api/download/${jobId}`, {
          headers: { Range: `bytes=${totalBytes + 10}-${totalBytes + 50}` },
        });
        expect(oobResp.status).toBe(416);

        // 7. resolveSafeJobOutputDir resolves 'latest' and specific safe jobId cleanly
        const resolved = resolveSafeJobOutputDir(path.resolve(process.cwd(), 'temp', 'jobs'), jobId);
        expect(resolved.jobId).toBe(jobId);
        expect(resolved.outputDir).toBe(outputDir);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });
});
