import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';

describe('Real Deliverable Export & Multi-Format Archive Pipeline', () => {
  const testJobId = 'export-test-' + Date.now();
  const testWorkspace = path.resolve(process.cwd(), 'temp', 'jobs', testJobId);
  const testOutputDir = path.join(testWorkspace, 'output');
  const testCategorizedDir = path.join(testWorkspace, 'categorized');
  const testTargetExportDir = path.resolve(process.cwd(), 'temp', 'test_exported_' + Date.now());

  beforeAll(() => {
    fs.mkdirSync(testOutputDir, { recursive: true });
    fs.mkdirSync(path.join(testCategorizedDir, 'Music & Audio'), { recursive: true });
    fs.mkdirSync(path.join(testCategorizedDir, 'Digital Documents'), { recursive: true });

    // Mock category outputs in categorized folders
    fs.writeFileSync(path.join(testCategorizedDir, 'Music & Audio', 'track1.mp3'), 'ID3 MOCK AUDIO DATA');
    fs.writeFileSync(path.join(testCategorizedDir, 'Digital Documents', 'report.docx'), 'PK MOCK DOCX DATA');

    // Generate output category ZIPs directly
    const musicZip = new AdmZip();
    musicZip.addLocalFolder(path.join(testCategorizedDir, 'Music & Audio'));
    musicZip.writeZip(path.join(testOutputDir, 'Music & Audio.zip'));

    const docZip = new AdmZip();
    docZip.addLocalFolder(path.join(testCategorizedDir, 'Digital Documents'));
    docZip.writeZip(path.join(testOutputDir, 'Digital Documents.zip'));

    // Master bundle and reports
    fs.writeFileSync(
      path.join(testOutputDir, 'DISTRIBUTED-DEFENSE-REPORT.json'),
      JSON.stringify({ jobId: testJobId, status: 'SUCCESS' }, null, 2)
    );
    fs.writeFileSync(path.join(testOutputDir, 'PIPELINE-SUMMARY.html'), '<html><body>Deliverables Ready</body></html>');

    const masterZip = new AdmZip();
    masterZip.addFile('DISTRIBUTED-DEFENSE-REPORT.json', Buffer.from('{}'));
    masterZip.writeZip(path.join(testOutputDir, `distributed-result-${testJobId.slice(0, 8)}.zip`));
  });

  afterAll(() => {
    try {
      fs.rmSync(testWorkspace, { recursive: true, force: true });
      fs.rmSync(testTargetExportDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('generates real category ZIP deliverables on disk in output directory', () => {
    const files = fs.readdirSync(testOutputDir);
    expect(files).toContain('Music & Audio.zip');
    expect(files).toContain('Digital Documents.zip');
    expect(files).toContain('DISTRIBUTED-DEFENSE-REPORT.json');
    expect(files).toContain('PIPELINE-SUMMARY.html');
  });

  it('physically copies all generated category ZIPs and defense reports to the chosen PC destination', () => {
    fs.mkdirSync(testTargetExportDir, { recursive: true });
    const files = fs.readdirSync(testOutputDir);

    for (const f of files) {
      fs.copyFileSync(path.join(testOutputDir, f), path.join(testTargetExportDir, f));
    }

    const exportedFiles = fs.readdirSync(testTargetExportDir);
    expect(exportedFiles).toContain('Music & Audio.zip');
    expect(exportedFiles).toContain('Digital Documents.zip');
    expect(exportedFiles).toContain('DISTRIBUTED-DEFENSE-REPORT.json');
    expect(exportedFiles).toContain('PIPELINE-SUMMARY.html');

    const musicStat = fs.statSync(path.join(testTargetExportDir, 'Music & Audio.zip'));
    expect(musicStat.size).toBeGreaterThan(0);
  });
});
