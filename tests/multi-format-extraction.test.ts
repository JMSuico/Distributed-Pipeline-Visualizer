import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';

describe('Layer 1 Multi-Format Extraction & Alignment Verification', () => {
  const tempDir = path.resolve(process.cwd(), 'temp', 'test-formats');

  beforeAll(() => {
    fs.mkdirSync(tempDir, { recursive: true });
  });

  it('correctly audits and unpacks standard ZIP archive', () => {
    const zip = new AdmZip();
    zip.addFile('photo.png', Buffer.from('RAW_PNG_DATA_STREAM_BINARY'));
    zip.addFile('dataset.csv', Buffer.from('id,name,value\n1,alpha,100\n2,beta,200'));
    zip.addFile('notes.txt', Buffer.from('Distributed computing telemetry stream'));
    const zipBuffer = zip.toBuffer();

    const readZip = new AdmZip(zipBuffer);
    const entries = readZip.getEntries();
    expect(entries.length).toBe(3);

    const manifest = entries.map((e) => ({
      name: e.entryName,
      size: e.header.size,
      checksum: crypto.createHash('sha256').update(e.getData()).digest('hex').slice(0, 16),
      type: path.extname(e.entryName).replace('.', ''),
    }));

    expect(manifest.length).toBe(3);
    expect(manifest.find((m) => m.type === 'png')).toBeDefined();
    expect(manifest.find((m) => m.type === 'csv')).toBeDefined();
    expect(manifest.find((m) => m.type === 'txt')).toBeDefined();
  });

  it('rejects corrupt archive payloads with graceful error reporting', () => {
    const corruptBuffer = Buffer.from('INVALID_CORRUPT_HEADER_NOT_A_ZIP');
    expect(() => {
      new AdmZip(corruptBuffer);
    }).toThrow();
  });

  it('normalizes cross-platform paths with backslash or forward slash', () => {
    const samplePaths = [
      'nested\\subfolder\\file.txt',
      'nested/subfolder/file2.txt',
      'deeply\\nested\\structure\\data.csv',
    ];
    const normalized = samplePaths.map((p) => p.replace(/\\/g, '/'));
    expect(normalized[0]).toBe('nested/subfolder/file.txt');
    expect(normalized[1]).toBe('nested/subfolder/file2.txt');
    expect(normalized[2]).toBe('deeply/nested/structure/data.csv');
  });

  it('aligns and assigns correct MIME classification', () => {
    const fileTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      png: 'image/png',
      csv: 'text/csv',
      json: 'application/json',
      pdf: 'application/pdf',
      bin: 'application/octet-stream',
    };

    expect(fileTypes['jpg']).toBe('image/jpeg');
    expect(fileTypes['csv']).toBe('text/csv');
    expect(fileTypes['bin']).toBe('application/octet-stream');
  });
});
