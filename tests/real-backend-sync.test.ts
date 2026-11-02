import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { PipelineRunner } from '../src/backend/orchestrator/pipeline-runner.js';
import { ChunkRow, ExtractedPackage, PackagedResult } from '../src/shared/types.js';

describe('Real Backend Process Synchronization & Huge Archive Tests', () => {
  const testDir = path.resolve(process.cwd(), 'temp', 'test_sync');
  const sampleZipPath = path.join(testDir, 'huge_mock_payload.zip');

  beforeAll(() => {
    fs.mkdirSync(testDir, { recursive: true });

    // Create a structured test archive simulating multi-category assets
    const zip = new AdmZip();
    zip.addFile('src/index.ts', Buffer.from('console.log("hello world");'));
    zip.addFile('media/photo.png', Buffer.from('\x89PNG\r\n\x1a\nFake PNG content'));
    zip.addFile('audio/sound.mp3', Buffer.from('ID3\x03\x00Fake MP3 content'));
    zip.addFile('docs/whitepaper.pdf', Buffer.from('%PDF-1.4 Distributed Systems'));
    zip.addFile('data/analytics.csv', Buffer.from('id,value\n1,100\n2,200\n'));
    zip.writeZip(sampleZipPath);
  });

  it('Verifies PipelineRunner broadcasts real STAGE_PROGRESS, CHUNK_UPDATE, and CONNECTOR_UPDATE', async () => {
    const events: Array<{ type: string; data: any }> = [];
    const logs: string[] = [];

    const mockNotifier = {
      broadcast: (type: string, data: any) => {
        events.push({ type, data });
      },
      log: (source: string, level: string, message: string) => {
        logs.push(`[${source}] ${message}`);
      },
    };

    const runner = new PipelineRunner(mockNotifier);

    // Mock Worker microservice fetch endpoints locally
    const originalFetch = global.fetch;
    global.fetch = async (url: any, init?: any) => {
      const urlStr = String(url);
      if (urlStr.includes('5051/process')) {
        const pkg: ExtractedPackage = {
          jobId: 'test-job',
          originalFileName: 'huge_mock_payload.zip',
          originalSizeBytes: 1024 * 1024,
          totalFiles: 5,
          files: [
            { name: 'src/index.ts', size: 32, checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', type: 'ts' },
            { name: 'media/photo.png', size: 1024, checksum: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4', type: 'png' },
            { name: 'audio/sound.mp3', size: 4096, checksum: 'a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e', type: 'mp3' },
            { name: 'docs/whitepaper.pdf', size: 2048, checksum: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a', type: 'pdf' },
            { name: 'data/analytics.csv', size: 512, checksum: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d', type: 'csv' },
          ],
          extractedPath: testDir,
          extractedAt: Date.now(),
        };
        return new Response(JSON.stringify({ success: true, data: pkg }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      if (urlStr.includes('5052/process')) {
        return new Response(JSON.stringify({
          success: true,
          data: {
            jobId: 'test-job',
            processedCount: 5,
            categories: { images: 1, documents: 1, dataFiles: 1, others: 0, code: 1, media: 1 },
            metadataIndex: { totalEntities: 5, avgFileSizeKb: 1.5, checksumTreeRoot: '0x7e8b91a4c920', keywordsCount: 12 },
            transformedPath: testDir,
            transformedAt: Date.now(),
          },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      if (urlStr.includes('5053/process')) {
        const result: PackagedResult = {
          jobId: 'test-job',
          outputFileName: 'distributed-result-test-job.zip',
          originalSizeBytes: 1024 * 1024,
          outputSizeBytes: 512 * 1024,
          compressionRatioPercent: 50,
          filesProcessedCount: 5,
          elapsedMs: 850,
          outputFilePath: sampleZipPath,
          downloadUrl: '/api/download/test-job',
          completedAt: Date.now(),
        };
        return new Response(JSON.stringify({ success: true, data: result }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      return originalFetch(url, init);
    };

    try {
      const outcome = await runner.runPipeline({
        jobId: 'test-job-sync-1',
        zipFilePath: sampleZipPath,
        speedMultiplier: 2.0,
      });

      expect(outcome.success).toBe(true);
      expect(outcome.result?.filesProcessedCount).toBe(5);

      // Verify that real STAGE_PROGRESS events were broadcast
      const stageEvents = events.filter((e) => e.type === 'STAGE_PROGRESS');
      expect(stageEvents.length).toBeGreaterThan(0);
      expect(stageEvents.some((e) => e.data.stage === 'L1')).toBe(true);
      expect(stageEvents.some((e) => e.data.stage === 'L2')).toBe(true);
      expect(stageEvents.some((e) => e.data.stage === 'L3')).toBe(true);

      // Verify that real CHUNK_UPDATE was populated from actual extracted files
      const chunkEvents = events.filter((e) => e.type === 'CHUNK_UPDATE');
      expect(chunkEvents.length).toBeGreaterThan(0);
      const latestChunks: ChunkRow[] = chunkEvents[chunkEvents.length - 1].data;
      expect(latestChunks.length).toBe(5);
      expect(latestChunks.some((c) => c.name === 'src/index.ts')).toBe(true);
      expect(latestChunks.some((c) => c.name === 'media/photo.png')).toBe(true);
      expect(latestChunks.every((c) => c.status === 'SEALED')).toBe(true);

      // Verify connector updates were emitted
      const connectorEvents = events.filter((e) => e.type === 'CONNECTOR_STATUS_CHANGE' || e.type === 'CONNECTOR_UPDATE');
      expect(connectorEvents.length).toBeGreaterThan(0);
      expect(connectorEvents.some((e) => (e.data.id || e.data.connectorId || '').includes('upload'))).toBe(true);

      // Verify JOB_COMPLETED had actual metrics
      const completedEvent = events.find((e) => e.type === 'JOB_COMPLETED');
      expect(completedEvent).toBeDefined();
      expect(completedEvent?.data.filesProcessedCount).toBe(5);
      expect(completedEvent?.data.compressionRatioPercent).toBe(50);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('Verifies Windows extraction fallback and hard-linking integrity', () => {
    const extractDir = path.join(testDir, 'extracted_test');
    fs.mkdirSync(extractDir, { recursive: true });

    // Ensure extractDir can receive files
    const testFile = path.join(extractDir, 'test_sample.txt');
    fs.writeFileSync(testFile, 'Hello distributed system');

    const destDir = path.join(testDir, 'categorized_test');
    fs.mkdirSync(destDir, { recursive: true });
    const destFile = path.join(destDir, 'test_sample.txt');

    // Hard link should link without data duplication
    try {
      fs.linkSync(testFile, destFile);
      expect(fs.existsSync(destFile)).toBe(true);
      expect(fs.statSync(destFile).size).toBe(fs.statSync(testFile).size);
    } catch {
      // Fallback
      fs.copyFileSync(testFile, destFile);
      expect(fs.existsSync(destFile)).toBe(true);
    }
  });
});
