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
  parseZipEndMetadata,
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

  it('rejects exact 10 GB + 1 byte boundary and accepts exact 10 GB', () => {
    const exactOk = validateZipUploadLimit(MAX_TOTAL_ZIP_SIZE_BYTES);
    expect(exactOk.valid).toBe(true);
    expect(exactOk.error).toBeUndefined();

    const overByOne = validateZipUploadLimit(MAX_TOTAL_ZIP_SIZE_BYTES + 1);
    expect(overByOne.valid).toBe(false);
    expect(overByOne.error).toContain('File size limit exceeded');
  });

  it('parses ZIP64 EOCD metadata (>4GB offsets) and ignores decoy PK\\x01\\x02 signatures before Central Directory', () => {
    const buildCentralDirHeader = (fileName: string): Buffer => {
      const nameBytes = Buffer.from(fileName, 'utf-8');
      const header = Buffer.alloc(46 + nameBytes.length, 0);
      header.writeUInt32LE(0x02014b50, 0);
      header.writeUInt16LE(45, 4);
      header.writeUInt16LE(45, 6);
      header.writeUInt32LE(0xffffffff, 20);
      header.writeUInt32LE(0xffffffff, 24);
      header.writeUInt16LE(nameBytes.length, 28);
      header.writeUInt32LE(0xffffffff, 42);
      nameBytes.copy(header, 46);
      return header;
    };

    const decoyNoise = Buffer.alloc(512, 0xaa);
    const decoyHeader = buildCentralDirHeader('decoy_corrupt_entry.bin');
    decoyHeader.copy(decoyNoise, 64);

    const cdEntry1 = buildCentralDirHeader('dataset_large.parquet');
    const cdEntry2 = buildCentralDirHeader('weights_8gb.bin');
    const cdBuffer = Buffer.concat([cdEntry1, cdEntry2]);

    const centralDirOffset64 = 8_589_934_592;
    const centralDirSize64 = cdBuffer.length;
    const zip64EocdOffset64 = centralDirOffset64 + centralDirSize64;

    const zip64Eocd = Buffer.alloc(56, 0);
    zip64Eocd.writeUInt32LE(0x06064b50, 0);
    zip64Eocd.writeBigUInt64LE(44n, 4);
    zip64Eocd.writeUInt16LE(45, 12);
    zip64Eocd.writeUInt16LE(45, 14);
    zip64Eocd.writeUInt32LE(0, 16);
    zip64Eocd.writeUInt32LE(0, 20);
    zip64Eocd.writeBigUInt64LE(2n, 24);
    zip64Eocd.writeBigUInt64LE(2n, 32);
    zip64Eocd.writeBigUInt64LE(BigInt(centralDirSize64), 40);
    zip64Eocd.writeBigUInt64LE(BigInt(centralDirOffset64), 48);

    const zip64Locator = Buffer.alloc(20, 0);
    zip64Locator.writeUInt32LE(0x07064b50, 0);
    zip64Locator.writeUInt32LE(0, 4);
    zip64Locator.writeBigUInt64LE(BigInt(zip64EocdOffset64), 8);
    zip64Locator.writeUInt32LE(1, 16);

    const standardEocd = Buffer.alloc(22, 0);
    standardEocd.writeUInt32LE(0x06054b50, 0);
    standardEocd.writeUInt16LE(0xffff, 4);
    standardEocd.writeUInt16LE(0xffff, 6);
    standardEocd.writeUInt16LE(0xffff, 8);
    standardEocd.writeUInt16LE(0xffff, 10);
    standardEocd.writeUInt32LE(0xffffffff, 12);
    standardEocd.writeUInt32LE(0xffffffff, 16);
    standardEocd.writeUInt16LE(0, 20);

    const syntheticTail = new Uint8Array(
      Buffer.concat([decoyNoise, cdBuffer, zip64Eocd, zip64Locator, standardEocd]),
    );

    const meta = parseZipEndMetadata(syntheticTail);
    expect(meta.isZip64).toBe(true);
    expect(meta.centralDirOffset).toBe(8_589_934_592);
    expect(meta.totalEntries).toBe(2);

    const extractedNames = extractZipFileNames(syntheticTail);
    expect(extractedNames).toEqual(['dataset_large.parquet', 'weights_8gb.bin']);
    expect(extractedNames).not.toContain('decoy_corrupt_entry.bin');
  });
});
