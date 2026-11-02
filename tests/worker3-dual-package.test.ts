import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import AdmZip from 'adm-zip';
import worker3App from '../src/backend/workers/worker3-package.js';

describe('Worker 3 Dual-Mode Packaging Engine', () => {
  const testJobId = 'test-job-w3-dual';
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', testJobId);
  let server: http.Server;

  beforeAll(async () => {
    fs.mkdirSync(path.join(jobDir, 'categorized', 'MSWORD'), { recursive: true });
    fs.mkdirSync(path.join(jobDir, 'categorized', 'PYTHON FILES'), { recursive: true });
    fs.writeFileSync(path.join(jobDir, 'categorized', 'MSWORD', 'sample.docx'), 'word doc content');
    fs.writeFileSync(path.join(jobDir, 'categorized', 'PYTHON FILES', 'main.py'), 'print(1)');

    await new Promise<void>((resolve) => {
      server = worker3App.listen(5133, () => resolve());
    });
  });

  afterAll(async () => {
    await new Promise((r) => server.close(r));
    fs.rmSync(jobDir, { recursive: true, force: true });
  });

  it('Mode A: packages separate ZIP files for each category', async () => {
    const res = await fetch('http://localhost:5133/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: testJobId,
        outputMode: 'SEPARATE_ZIPS',
        transformedPackage: { processedCount: 2, categories: { msword: 1, python: 1 } },
        speedMultiplier: 10,
      }),
    });
    expect(res.status).toBe(200);

    const outputDir = path.join(jobDir, 'output');
    expect(fs.existsSync(path.join(outputDir, 'MSWORD FILES.zip'))).toBe(true);
    expect(fs.existsSync(path.join(outputDir, 'PYTHON FILES.zip'))).toBe(true);
  });

  it('Mode B: packages a single OUTPUT.zip with internal organized folders', async () => {
    const res = await fetch('http://localhost:5133/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: testJobId,
        outputMode: 'SINGLE_ZIP',
        transformedPackage: { processedCount: 2, categories: { msword: 1, python: 1 } },
        speedMultiplier: 10,
      }),
    });
    expect(res.status).toBe(200);

    const outputDir = path.join(jobDir, 'output');
    const zipPath = path.join(outputDir, 'OUTPUT.zip');
    expect(fs.existsSync(zipPath)).toBe(true);

    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries.some((e) => e.includes('MSWORD/sample.docx') || e.includes('MSWORD\\sample.docx'))).toBe(true);
    expect(entries.some((e) => e.includes('PYTHON FILES/main.py') || e.includes('PYTHON FILES\\main.py'))).toBe(true);
  });
});
