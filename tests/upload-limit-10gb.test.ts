import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import {
  MAX_TOTAL_ZIP_SIZE_BYTES,
  MAX_TOTAL_ZIP_SIZE_LABEL,
  formatFileSize,
  validateZipUploadLimit,
  extractZipFileNames,
  analyzeFileNames,
} from '../src/shared/file-categories.js';

describe('10GB ZIP Ingestion Limit & Zero-Memory Tail Inspection', () => {
  it('enforces strict 10GB boundary limit', () => {
    expect(MAX_TOTAL_ZIP_SIZE_BYTES).toBe(10 * 1024 * 1024 * 1024);
    expect(MAX_TOTAL_ZIP_SIZE_LABEL).toBe('10.00 GB');

    // Exactly 10GB
    const exactLimit = 10 * 1024 * 1024 * 1024;
    const exactRes = validateZipUploadLimit(exactLimit);
    expect(exactRes.valid).toBe(true);
    expect(exactRes.error).toBeUndefined();

    // 9.99 GB
    const subLimit = 9.99 * 1024 * 1024 * 1024;
    const subRes = validateZipUploadLimit(subLimit);
    expect(subRes.valid).toBe(true);

    // 10.01 GB (exceeds)
    const overLimit = exactLimit + 1024 * 1024 * 10; // +10MB
    const overRes = validateZipUploadLimit(overLimit);
    expect(overRes.valid).toBe(false);
    expect(overRes.error).toContain('File size limit exceeded');
    expect(overRes.error).toContain('10.00 GB');

    // 0 or negative
    expect(validateZipUploadLimit(0).valid).toBe(false);
  });

  it('aggregates multi-file selections correctly against the 10GB limit', () => {
    // 3 archives: 3GB + 4GB + 2.5GB = 9.5GB (Within limit)
    const file1Bytes = 3 * 1024 * 1024 * 1024;
    const file2Bytes = 4 * 1024 * 1024 * 1024;
    const file3Bytes = 2.5 * 1024 * 1024 * 1024;
    const totalWithin = file1Bytes + file2Bytes + file3Bytes;

    const resWithin = validateZipUploadLimit(totalWithin);
    expect(resWithin.valid).toBe(true);
    expect(resWithin.formattedTotal).toBe('9.50 GB');

    // Add another 1GB: 10.5GB (Exceeds limit)
    const file4Bytes = 1 * 1024 * 1024 * 1024;
    const totalOver = totalWithin + file4Bytes;

    const resOver = validateZipUploadLimit(totalOver);
    expect(resOver.valid).toBe(false);
    expect(resOver.formattedTotal).toBe('10.50 GB');
  });

  it('formats file sizes accurately across B, KB, MB, and GB', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(15.75 * 1024 * 1024)).toBe('15.75 MB');
    expect(formatFileSize(9.85 * 1024 * 1024 * 1024)).toBe('9.85 GB');
    expect(formatFileSize(10 * 1024 * 1024 * 1024)).toBe('10.00 GB');
  });

  it('extracts central directory entries from tail slice without loading entire archive', () => {
    const zip = new AdmZip();
    zip.addFile('main.py', Buffer.from('print("hello world")'));
    zip.addFile('documentation.pdf', Buffer.from('%PDF-1.4 test document'));
    zip.addFile('diagram.png', Buffer.from('\x89PNG test image'));
    zip.addFile('audio_track.mp3', Buffer.from('ID3 test audio'));
    zip.addFile('video_clip.mp4', Buffer.from('ftypmp42 test video'));

    // Add 2MB padding to simulate distance from header
    zip.addFile('large_payload.bin', crypto.randomBytes(2 * 1024 * 1024));

    const zipBuffer = zip.toBuffer();
    expect(zipBuffer.length).toBeGreaterThan(2 * 1024 * 1024);

    // Slice ONLY the last 128KB (tail) where the Central Directory resides
    const tailSlice = zipBuffer.subarray(zipBuffer.length - 128 * 1024);
    const fileNames = extractZipFileNames(new Uint8Array(tailSlice));

    expect(fileNames.length).toBeGreaterThan(0);
    expect(fileNames).toContain('main.py');
    expect(fileNames).toContain('documentation.pdf');
    expect(fileNames).toContain('diagram.png');

    const analysis = analyzeFileNames(fileNames);
    expect(analysis.distinctCategoriesCount).toBeGreaterThanOrEqual(3);
    expect(analysis.l1Clones).toBeGreaterThanOrEqual(3);
    expect(analysis.l2Clones).toBeGreaterThanOrEqual(4);
    expect(analysis.l3Clones).toBeGreaterThanOrEqual(5);
  });
});
