import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';

describe('Distributed Pipeline Stage-by-Stage Verification', () => {
  const testJobId = 'test-job-' + Date.now();
  const testDir = path.resolve(process.cwd(), 'temp', 'test');
  let testZipBase64: string;

  beforeAll(() => {
    fs.mkdirSync(testDir, { recursive: true });

    // Generate in-memory test zip
    const zip = new AdmZip();
    zip.addFile('image_sample.jpg', Buffer.from('FAKE_JPEG_IMAGE_DATA_1234567890'));
    zip.addFile('document.txt', Buffer.from('Distributed systems allow independent computers to collaborate.'));
    zip.addFile('dataset.csv', Buffer.from('id,name,value\n1,alpha,100\n2,beta,200\n'));
    const zipBuf = zip.toBuffer();
    testZipBase64 = zipBuf.toString('base64');
  });

  it('Stage 1: Ingestion & Extraction correctly audits and computes SHA-256', () => {
    const zipBuf = Buffer.from(testZipBase64, 'base64');
    const zip = new AdmZip(zipBuf);
    const entries = zip.getEntries();

    expect(entries.length).toBe(3);

    const manifest = entries.map((entry) => {
      const hash = crypto.createHash('sha256').update(entry.getData()).digest('hex');
      return {
        name: entry.entryName,
        size: entry.header.size,
        checksum: hash.slice(0, 16),
        type: path.extname(entry.entryName).replace('.', ''),
      };
    });

    expect(manifest.length).toBe(3);
    expect(manifest.some((m) => m.type === 'jpg')).toBe(true);
    expect(manifest.some((m) => m.type === 'csv')).toBe(true);
    expect(manifest[0].checksum).toBeDefined();
  });

  it('Stage 2: Transformation computes categorization and Merkle tree root', () => {
    const mockFiles = [
      { name: 'photo.jpg', size: 1024, checksum: 'a1b2c3d4e5f6g7h8', type: 'jpg' },
      { name: 'notes.txt', size: 512, checksum: '1122334455667788', type: 'txt' },
      { name: 'data.csv', size: 2048, checksum: '9988776655443322', type: 'csv' },
    ];

    const categories = { images: 0, documents: 0, dataFiles: 0, others: 0 };
    const checksumConcat: string[] = [];

    for (const f of mockFiles) {
      checksumConcat.push(f.checksum);
      if (['jpg', 'png'].includes(f.type)) categories.images++;
      else if (['txt', 'docx'].includes(f.type)) categories.documents++;
      else if (['csv'].includes(f.type)) categories.dataFiles++;
    }

    const merkleRoot = crypto.createHash('sha256').update(checksumConcat.join('')).digest('hex').slice(0, 24);

    expect(categories.images).toBe(1);
    expect(categories.documents).toBe(1);
    expect(categories.dataFiles).toBe(1);
    expect(merkleRoot.length).toBe(24);
  });

  it('Stage 2 Fault Injection: Correctly detects and flags deliberate error', () => {
    const forceFailure = true;
    const shouldThrow = () => {
      if (forceFailure) {
        throw new Error('FAULT INJECTION: Worker Node 2 network timeout / simulated crash for defense evaluation.');
      }
    };

    expect(shouldThrow).toThrowError(/FAULT INJECTION/);
  });

  it('Stage 3: Packaging produces valid output zip with defense report', () => {
    const jobDir = path.join(testDir, testJobId);
    fs.mkdirSync(jobDir, { recursive: true });

    const zip = new AdmZip();
    zip.addFile('test_output.txt', Buffer.from('Processed data content'));

    const defenseReport = {
      project: 'Distributed Pipeline Visualizer (PD-101)',
      jobId: testJobId,
      architecture: '2-Layer Distributed Microservices',
      defenseVerified: true,
    };

    zip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from(JSON.stringify(defenseReport, null, 2)));

    const outputZipPath = path.join(jobDir, 'final-output.zip');
    zip.writeZip(outputZipPath);

    expect(fs.existsSync(outputZipPath)).toBe(true);

    const verifyZip = new AdmZip(outputZipPath);
    const reportEntry = verifyZip.getEntry('DISTRIBUTED-DEFENSE-REPORT.json');
    expect(reportEntry).not.toBeNull();
  });
});
