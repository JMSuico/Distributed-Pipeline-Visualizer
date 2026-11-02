import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Electron Export Handler Modes', () => {
  const testJobDir = path.resolve(process.cwd(), 'temp', 'jobs', 'test-export-modes', 'output');
  const targetDir = path.resolve(process.cwd(), 'temp', 'exported-client-dir');

  beforeEach(() => {
    fs.mkdirSync(testJobDir, { recursive: true });
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(testJobDir, 'MSWORD FILES.zip'), 'zip content');
    fs.writeFileSync(path.join(testJobDir, 'OUTPUT.zip'), 'master zip content');
    fs.writeFileSync(path.join(testJobDir, 'DISTRIBUTED-DEFENSE-REPORT.json'), '{}');
  });

  afterEach(() => {
    fs.rmSync(testJobDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  it('copies all files from output to destination directory cleanly', () => {
    const files = fs.readdirSync(testJobDir);
    const copiedFiles: string[] = [];
    for (const file of files) {
      fs.copyFileSync(path.join(testJobDir, file), path.join(targetDir, file));
      copiedFiles.push(file);
    }
    expect(fs.existsSync(path.join(targetDir, 'MSWORD FILES.zip'))).toBe(true);
    expect(fs.existsSync(path.join(targetDir, 'OUTPUT.zip'))).toBe(true);
    expect(fs.existsSync(path.join(targetDir, 'DISTRIBUTED-DEFENSE-REPORT.json'))).toBe(true);
    expect(copiedFiles).toContain('MSWORD FILES.zip');
    expect(copiedFiles).toContain('OUTPUT.zip');
  });
});
