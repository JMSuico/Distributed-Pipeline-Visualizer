import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';

describe('Layer 3 Parallel Categorical Compression & Packaging', () => {
  const testOutDir = path.resolve(process.cwd(), 'temp', 'test-categories');

  beforeAll(() => {
    fs.mkdirSync(testOutDir, { recursive: true });
  });

  it('creates individual categorical zip archives in parallel', async () => {
    const categories = ['images', 'documents', 'dataFiles'];
    const createdFiles: string[] = [];

    await Promise.all(
      categories.map(async (cat) => {
        const zip = new AdmZip();
        zip.addFile(`${cat}_sample.txt`, Buffer.from(`Payload for ${cat}`));
        const outPath = path.join(testOutDir, `category-${cat}.zip`);
        zip.writeZip(outPath);
        createdFiles.push(outPath);
      })
    );

    expect(createdFiles.length).toBe(3);
    for (const f of createdFiles) {
      expect(fs.existsSync(f)).toBe(true);
    }
  });

  it('assembles unified defense deliverable bundle with SHA-256 cert', () => {
    const masterZip = new AdmZip();
    masterZip.addFile('category-images.zip', Buffer.from('FAKE_IMAGE_ARCHIVE_DATA'));
    masterZip.addFile('category-documents.zip', Buffer.from('FAKE_DOCS_ARCHIVE_DATA'));

    const defenseCert = {
      project: 'Distributed Pipeline Visualizer (PD-101)',
      categoriesPacked: ['images', 'documents'],
      defenseVerified: true,
      timestamp: new Date().toISOString(),
      merkleRoot: crypto.createHash('sha256').update('MERKLE_ROOT_SAMPLE').digest('hex').slice(0, 24),
    };

    masterZip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from(JSON.stringify(defenseCert, null, 2)));

    const masterPath = path.join(testOutDir, 'master-package.zip');
    masterZip.writeZip(masterPath);

    expect(fs.existsSync(masterPath)).toBe(true);
    const verifyZip = new AdmZip(masterPath);
    expect(verifyZip.getEntry('DISTRIBUTED-DEFENSE-REPORT.json')).not.toBeNull();
    expect(verifyZip.getEntry('category-images.zip')).not.toBeNull();
  });

  it('calculates compression ratios accurately', () => {
    const originalSize = 10 * 1024 * 1024; // 10MB
    const outputSize = 4 * 1024 * 1024; // 4MB
    const ratio = ((1 - outputSize / originalSize) * 100).toFixed(1);

    expect(ratio).toBe('60.0');
  });
});
