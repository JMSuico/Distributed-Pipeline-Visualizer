import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import orchestratorApp from '../src/backend/orchestrator/server.js';
import * as helpers from '../src/backend/shared/runtime-helpers.js';

const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'pd101-portability-'));

afterAll(() => {
  fs.rmSync(TEMP_ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe('Cross-Device Portability, Bundled WASM/7za Extractors & NSIS Installer Config', () => {
  it('contains zero hardcoded machine-specific usernames or C:\\Users\\provu paths in src/ and electron/', () => {
    const roots = [path.resolve(process.cwd(), 'src'), path.resolve(process.cwd(), 'electron')];
    const offending: string[] = [];

    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|js|css|html)$/i.test(entry.name)) {
          const text = fs.readFileSync(full, 'utf-8');
          if (/provu|C:\\\\Users\\\\provu|C:\/Users\/provu/i.test(text)) {
            offending.push(path.relative(process.cwd(), full));
          }
        }
      }
    };

    for (const r of roots) walk(r);
    expect(offending).toEqual([]);
  });

  it('resolves cluster workspace cleanly from PD101_CLUSTER_WORKSPACE env override', () => {
    const resolver = (helpers as Record<string, unknown>).resolveClusterWorkspaceDir as
      | (() => string)
      | undefined;
    const jobsResolver = (helpers as Record<string, unknown>).resolveJobsBaseDir as
      | (() => string)
      | undefined;

    expect(typeof resolver).toBe('function');
    expect(typeof jobsResolver).toBe('function');

    const prev = process.env.PD101_CLUSTER_WORKSPACE;
    const customWorkspace = path.join(TEMP_ROOT, 'custom-user-data', 'cluster-workspace');
    process.env.PD101_CLUSTER_WORKSPACE = customWorkspace;
    try {
      expect(resolver?.()).toBe(path.resolve(customWorkspace));
      expect(jobsResolver?.()).toBe(path.join(path.resolve(customWorkspace), 'temp', 'jobs'));
    } finally {
      if (prev === undefined) {
        delete process.env.PD101_CLUSTER_WORKSPACE;
      } else {
        process.env.PD101_CLUSTER_WORKSPACE = prev;
      }
    }
  });

  it('bundles a standalone 7za binary and extracts .rar cleanly via pure WASM UnRAR without WinRAR CLI', async () => {
    const sevenZipFinder = (helpers as Record<string, unknown>).findBundledSevenZipPath as
      | (() => string | null)
      | undefined;
    const wasmRarExtractor = (helpers as Record<string, unknown>).extractRarViaWasmAsync as
      | ((archivePath: string, extractDir: string) => Promise<boolean>)
      | undefined;

    expect(typeof sevenZipFinder).toBe('function');
    expect(typeof wasmRarExtractor).toBe('function');

    const binPath = sevenZipFinder?.();
    expect(binPath).toBeTruthy();
    expect(fs.existsSync(String(binPath))).toBe(true);

    const rarExe = 'C:\\Program Files\\WinRAR\\Rar.exe';
    if (fs.existsSync(rarExe)) {
      const sampleSrc = path.join(TEMP_ROOT, 'wasm-rar-src');
      fs.mkdirSync(path.join(sampleSrc, 'nested'), { recursive: true });
      fs.writeFileSync(path.join(sampleSrc, 'nested', 'portable.txt'), 'portable-across-pcs', 'utf-8');

      const sampleRar = path.join(TEMP_ROOT, 'wasm-test.rar');
      execFileSync(rarExe, ['a', '-ep1', '-r', sampleRar, path.join(sampleSrc, '*')], {
        stdio: 'ignore',
      });

      const wasmOut = path.join(TEMP_ROOT, 'wasm-rar-out');
      fs.mkdirSync(wasmOut, { recursive: true });
      const ok = await wasmRarExtractor?.(sampleRar, wasmOut);
      expect(ok).toBe(true);
      expect(fs.readFileSync(path.join(wasmOut, 'nested', 'portable.txt'), 'utf-8')).toBe('portable-across-pcs');
    }
  });

  it('exposes GET /api/default-export-path using dynamic OS home Downloads directory', async () => {
    const server = await new Promise<http.Server>((resolve) => {
      const srv = orchestratorApp.listen(0, '127.0.0.1', () => resolve(srv));
    });
    try {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const resp = await fetch(`http://127.0.0.1:${port}/api/default-export-path`);
      expect(resp.status).toBe(200);
      const body = (await resp.json()) as { success: boolean; path: string };
      expect(body.success).toBe(true);
      expect(body.path).toBe(path.join(os.homedir(), 'Downloads', 'CategorizedPipelineExports'));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('configures package.json NSIS installer & uninstaller for standalone other-PC deployment', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8')) as {
      build?: {
        win?: { target?: string[] };
        nsis?: {
          oneClick?: boolean;
          perMachine?: boolean;
          allowToChangeInstallationDirectory?: boolean;
          createDesktopShortcut?: boolean;
          createStartMenuShortcut?: boolean;
          deleteAppDataOnUninstall?: boolean;
        };
      };
    };

    expect(pkg.build?.win?.target).toEqual(expect.arrayContaining(['nsis', 'portable']));
    expect(pkg.build?.nsis?.oneClick).toBe(false);
    expect(pkg.build?.nsis?.perMachine).toBe(false);
    expect(pkg.build?.nsis?.allowToChangeInstallationDirectory).toBe(true);
    expect(pkg.build?.nsis?.createDesktopShortcut).toBe(true);
    expect(pkg.build?.nsis?.createStartMenuShortcut).toBe(true);
    expect(pkg.build?.nsis?.deleteAppDataOnUninstall).toBe(true);
  });
});
