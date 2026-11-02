import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import worker2App from '../src/backend/workers/worker2-transform.js';

describe('Worker 2 Granular Folder Structuring', () => {
  const testJobId = 'test-job-granular-w2';
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', testJobId);
  let server: http.Server;

  beforeAll(async () => {
    fs.mkdirSync(path.join(jobDir, 'extracted'), { recursive: true });
    fs.writeFileSync(path.join(jobDir, 'extracted', 'doc1.docx'), 'dummy word content');
    fs.writeFileSync(path.join(jobDir, 'extracted', 'script.py'), 'print("hello")');
    fs.writeFileSync(path.join(jobDir, 'extracted', 'App.cs'), '// C# code');

    await new Promise<void>((resolve) => {
      server = worker2App.listen(5122, () => resolve());
    });
  });

  afterAll(async () => {
    await new Promise((r) => server.close(r));
    fs.rmSync(jobDir, { recursive: true, force: true });
  });

  it('creates granular subfolders for MSWORD, PYTHON FILES, and C SHARP FILES', async () => {
    const payload = {
      jobId: testJobId,
      extractedPackage: {
        files: [
          { name: 'doc1.docx', size: 18, checksum: 'hash1', type: 'docx' },
          { name: 'script.py', size: 16, checksum: 'hash2', type: 'py' },
          { name: 'App.cs', size: 11, checksum: 'hash3', type: 'cs' },
        ],
        totalFiles: 3,
        totalBytes: 45,
      },
      speedMultiplier: 10,
    };

    const res = await fetch('http://localhost:5122/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(res.status).toBe(200);

    const categorizedDir = path.join(jobDir, 'categorized');
    expect(fs.existsSync(path.join(categorizedDir, 'MSWORD', 'doc1.docx'))).toBe(true);
    expect(fs.existsSync(path.join(categorizedDir, 'PYTHON FILES', 'script.py'))).toBe(true);
    expect(fs.existsSync(path.join(categorizedDir, 'C SHARP FILES', 'App.cs'))).toBe(true);
  });
});
