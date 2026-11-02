import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import app from '../src/backend/orchestrator/server.js';

describe('Orchestrator Dual Output Mode API Integration', () => {
  let server: http.Server;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(5155, () => resolve());
    });
  });

  afterAll(async () => {
    await new Promise((r) => server.close(r));
  });

  it('accepts outputMode parameter in POST /api/jobs and returns jobId', async () => {
    const res = await fetch('http://localhost:5155/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        outputMode: 'SINGLE_ZIP',
        originalFileName: 'test.zip',
        originalSizeBytes: 1024,
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.jobId).toBeDefined();
  });
});
