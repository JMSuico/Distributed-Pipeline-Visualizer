import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import AdmZip from 'adm-zip';
import archiver from 'archiver';
import { createExtractorFromFile } from 'node-unrar-js';
import type { LogEntry, TelemetryPayload, TelemetryType } from '../../shared/types.js';

export const resolveClusterWorkspaceDir = (): string =>
  path.resolve(process.env.PD101_CLUSTER_WORKSPACE || process.cwd());

export const resolveJobsBaseDir = (): string =>
  path.join(resolveClusterWorkspaceDir(), 'temp', 'jobs');

const SAFE_JOB_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;

export const getErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return String(err);
};

export const getErrnoCode = (err: unknown): string | undefined => {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
};

export const assertSafeFsPath = (rawPath: unknown, label = 'path'): string => {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0 || rawPath.includes('\0')) {
    throw new Error(`Invalid ${label}: empty or contains null byte`);
  }
  return path.resolve(rawPath);
};

export const assertSafeJobId = (rawJobId: unknown): string => {
  if (typeof rawJobId !== 'string' || !SAFE_JOB_ID_REGEX.test(rawJobId) || rawJobId === '.' || rawJobId === '..') {
    throw new Error('Access Denied: Invalid jobId (Path Traversal Blocked)');
  }
  return rawJobId;
};

export const resolveSafeChildPath = (baseDir: string, untrustedRelative: string): string => {
  if (typeof untrustedRelative !== 'string' || untrustedRelative.includes('\0')) {
    throw new Error('Access Denied: Invalid path parameter');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, untrustedRelative);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Access Denied: Path Traversal Detected');
  }

  if (fs.existsSync(resolvedBase) && fs.existsSync(resolvedTarget)) {
    const realBase = fs.realpathSync(resolvedBase);
    const realTarget = fs.realpathSync(resolvedTarget);
    const realRel = path.relative(realBase, realTarget);
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
      throw new Error('Access Denied: Symlink Escape Detected');
    }
  }
  return resolvedTarget;
};

export const resolveSafeJobDir = (jobsBaseDir: string, rawJobId: string): string => {
  const safeId = assertSafeJobId(rawJobId);
  return resolveSafeChildPath(jobsBaseDir, safeId);
};

export const resolveSafeJobOutputDir = (
  jobsBaseDir: string,
  requestedJobId?: unknown,
): { readonly jobId: string; readonly outputDir: string } => {
  const resolvedBase = path.resolve(jobsBaseDir);
  let targetJobId: string | null = null;

  if (!requestedJobId || requestedJobId === 'latest') {
    if (fs.existsSync(resolvedBase)) {
      const candidates = fs
        .readdirSync(resolvedBase)
        .filter(
          (entry) =>
            SAFE_JOB_ID_REGEX.test(entry) &&
            fs.existsSync(path.join(resolvedBase, entry, 'output')),
        );
      if (candidates.length > 0) {
        candidates.sort(
          (a, b) =>
            fs.statSync(path.join(resolvedBase, b, 'output')).mtimeMs -
            fs.statSync(path.join(resolvedBase, a, 'output')).mtimeMs,
        );
        targetJobId = candidates[0];
      }
    }
  } else {
    targetJobId = assertSafeJobId(requestedJobId);
  }

  if (!targetJobId) {
    throw new Error('No active or recent job found to export');
  }

  const outputDir = resolveSafeChildPath(resolvedBase, path.join(targetJobId, 'output'));
  return { jobId: targetJobId, outputDir };
};

export const copyDirectoryArtifacts = (sourceDir: string, destinationDir: string): string[] => {
  const safeDest = assertSafeFsPath(destinationDir, 'destinationDir');
  fs.mkdirSync(safeDest, { recursive: true });
  const files = fs.readdirSync(sourceDir);
  const copiedFiles: string[] = [];

  for (const file of files) {
    const src = resolveSafeChildPath(sourceDir, file);
    const dest = resolveSafeChildPath(safeDest, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
      copiedFiles.push(file);
    }
  }
  return copiedFiles;
};

export const sendWorkerTelemetry = async (
  orchestratorUrl: string,
  source: LogEntry['source'],
  type: TelemetryType,
  data: TelemetryPayload,
): Promise<void> => {
  try {
    await fetch(`${orchestratorUrl}/api/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data, timestamp: Date.now(), source }),
    });
  } catch {
    // Non-blocking when orchestrator is starting up or running isolated tests
  }
};

const PS_EXTRACT_ZIP_SCRIPT =
  "[System.Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem') | Out-Null; [System.IO.Compression.ZipFile]::ExtractToDirectory($env:PD101_ARCHIVE_SRC, $env:PD101_ARCHIVE_DEST)";

const UNRAR_CANDIDATES = [
  'C:\\Program Files\\WinRAR\\UnRAR.exe',
  'C:\\Program Files (x86)\\WinRAR\\UnRAR.exe',
  'UnRAR.exe',
];

const SEVEN_ZIP_CANDIDATES = [
  'C:\\Program Files\\7-Zip\\7z.exe',
  'C:\\Program Files (x86)\\7-Zip\\7z.exe',
];

const getBackendAssetDirCandidates = (): string[] => {
  const dirs: string[] = [
    path.resolve(process.cwd(), 'dist-backend'),
    path.resolve(process.cwd(), 'node_modules', 'node-unrar-js', 'dist', 'js'),
    path.resolve(process.cwd(), 'node_modules', '7zip-bin'),
  ];
  if (typeof __dirname === 'string') {
    dirs.unshift(__dirname);
  }
  const procWithResources = process as NodeJS.Process & { resourcesPath?: string };
  if (typeof procWithResources.resourcesPath === 'string' && procWithResources.resourcesPath.length > 0) {
    dirs.unshift(path.join(procWithResources.resourcesPath, 'app.asar.unpacked', 'dist-backend'));
    dirs.unshift(path.join(procWithResources.resourcesPath, 'dist-backend'));
  }
  const execDir = path.dirname(process.execPath);
  dirs.push(path.join(execDir, 'resources', 'app.asar.unpacked', 'dist-backend'));
  dirs.push(path.join(execDir, 'dist-backend'));
  return dirs;
};

export const findBundledSevenZipPath = (): string | null => {
  const archSubdir = process.arch === 'arm64' || process.arch === 'ia32' ? process.arch : 'x64';
  const binaryName = process.platform === 'win32' ? '7za.exe' : '7za';
  const osSubdir = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'mac' : 'linux';

  const candidates: string[] = [];
  for (const dir of getBackendAssetDirCandidates()) {
    candidates.push(path.join(dir, 'bin', '7zip', osSubdir, archSubdir, binaryName));
    candidates.push(path.join(dir, osSubdir, archSubdir, binaryName));
  }
  candidates.push(path.resolve(process.cwd(), 'node_modules', '7zip-bin', osSubdir, archSubdir, binaryName));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
};

const loadUnrarWasmBinary = (): ArrayBuffer | undefined => {
  const candidates: string[] = [];
  for (const dir of getBackendAssetDirCandidates()) {
    candidates.push(path.join(dir, 'unrar.wasm'));
  }
  candidates.push(path.resolve(process.cwd(), 'node_modules', 'node-unrar-js', 'dist', 'js', 'unrar.wasm'));

  for (const wasmPath of candidates) {
    if (fs.existsSync(wasmPath)) {
      const buf = fs.readFileSync(wasmPath);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
  }
  return undefined;
};

export const extractRarViaWasmAsync = async (
  archivePath: string,
  extractDir: string,
): Promise<boolean> => {
  const safeArchive = assertSafeFsPath(archivePath, 'archivePath');
  const safeExtractDir = assertSafeFsPath(extractDir, 'extractDir');
  fs.mkdirSync(safeExtractDir, { recursive: true });
  const beforeCount = collectDirectoryFiles(safeExtractDir).length;

  try {
    const wasmBinary = loadUnrarWasmBinary();
    const extractor = await createExtractorFromFile({
      wasmBinary,
      filepath: safeArchive,
      targetPath: safeExtractDir,
    });
    const extracted = extractor.extract();
    for (const _entry of extracted.files) {
      // Iterate extractor generator cleanly to flush extracted entries onto disk
    }
    return hasNewEntries(safeExtractDir, beforeCount);
  } catch {
    return false;
  }
};

export const findWindowsExecutable = (candidates: string[]): string | null => {
  if (process.platform !== 'win32') {
    return null;
  }
  for (const candidate of candidates) {
    if (path.isAbsolute(candidate)) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
      continue;
    }
    try {
      const found = execFileSync('where', [candidate], {
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2000,
      })
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0 && fs.existsSync(line));
      if (found) {
        return found;
      }
    } catch {
      // Executable not available on PATH
    }
  }
  return null;
};

const parseArchiveEntryLines = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.endsWith('/') && !line.endsWith('\\'));

const listSevenZipEntries = (sevenZipExe: string, safePath: string): string[] => {
  const raw = execFileSync(sevenZipExe, ['l', '-slt', safePath], {
    encoding: 'utf-8',
    timeout: 8000,
  });
  const entries: string[] = [];
  const resolvedArchive = path.resolve(safePath);
  for (const block of raw.split(/\r?\n\r?\n/)) {
    let entryPath = '';
    let isFolder = false;
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('Path = ')) {
        entryPath = line.slice(7).trim();
      } else if (line.startsWith('Folder = +') || line.startsWith('Attributes = D')) {
        isFolder = true;
      }
    }
    if (entryPath.length > 0 && !isFolder && path.resolve(entryPath) !== resolvedArchive) {
      entries.push(entryPath.split('\\').join('/'));
    }
  }
  return entries;
};

const runPowerShellZipOp = (scriptBody: string, srcPath: string, destPath: string, timeoutMs: number): void => {
  execFileSync('powershell', ['-NoProfile', '-Command', scriptBody], {
    stdio: 'ignore',
    timeout: timeoutMs,
    env: {
      ...process.env,
      PD101_ARCHIVE_SRC: srcPath,
      PD101_ARCHIVE_DEST: destPath,
    },
  });
};

export const listArchiveEntriesSafely = (archivePath: string): string[] => {
  const safePath = assertSafeFsPath(archivePath, 'archivePath');
  if (/\.rar$/i.test(safePath)) {
    const unrarExe = findWindowsExecutable(UNRAR_CANDIDATES);
    if (unrarExe) {
      try {
        const raw = execFileSync(unrarExe, ['lb', safePath], {
          encoding: 'utf-8',
          timeout: 8000,
        });
        return parseArchiveEntryLines(raw);
      } catch {
        // Fallback to tar or 7z below
      }
    }
  }

  try {
    const raw = execFileSync('tar', ['-tf', safePath], {
      encoding: 'utf-8',
      timeout: 8000,
    });
    return parseArchiveEntryLines(raw);
  } catch (tarErr: unknown) {
    const sevenZipExe = findWindowsExecutable(SEVEN_ZIP_CANDIDATES) || findBundledSevenZipPath();
    if (sevenZipExe) {
      return listSevenZipEntries(sevenZipExe, safePath);
    }
    throw tarErr;
  }
};

export const extractArchiveSafely = (
  zipFilePath: string,
  extractDir: string,
  statSize: number,
): boolean => {
  const safeZip = assertSafeFsPath(zipFilePath, 'zipFilePath');
  const safeExtractDir = assertSafeFsPath(extractDir, 'extractDir');
  const isNonZip = /\.(rar|tar|gz|7z)$/i.test(safeZip);
  let extracted = false;

  if (process.platform === 'win32') {
    try {
      execFileSync('tar', ['-xf', safeZip, '-C', safeExtractDir], {
        stdio: 'ignore',
        timeout: 600000,
      });
    } catch {
      // tar may exit non-zero on metadata warnings even when files extract
    }
    if (fs.existsSync(safeExtractDir) && fs.readdirSync(safeExtractDir).length > 0) {
      extracted = true;
    }
  }

  if (!extracted && !isNonZip && process.platform === 'win32') {
    try {
      runPowerShellZipOp(PS_EXTRACT_ZIP_SCRIPT, safeZip, safeExtractDir, 600000);
      if (fs.existsSync(safeExtractDir) && fs.readdirSync(safeExtractDir).length > 0) {
        extracted = true;
      }
    } catch {
      // fallback below
    }
  }

  if (!extracted && statSize <= 50 * 1024 * 1024) {
    const zip = new AdmZip(safeZip);
    zip.extractAllTo(safeExtractDir, true);
    extracted = true;
  }

  return extracted;
};

export const compressDirectoryToZip = (sourceDir: string, zipFilePath: string): void => {
  const safeSource = assertSafeFsPath(sourceDir, 'sourceDir');
  const safeZip = assertSafeFsPath(zipFilePath, 'zipFilePath');
  let created = false;

  if (process.platform === 'win32') {
    try {
      execFileSync('tar', ['-a', '-cf', safeZip, '-C', safeSource, '.'], {
        stdio: 'ignore',
        timeout: 300000,
      });
      if (fs.existsSync(safeZip) && fs.statSync(safeZip).size > 0) {
        created = true;
      }
    } catch {
      // fallback below
    }
  }

  if (!created && process.platform === 'win32') {
    try {
      runPowerShellZipOp(
        "[System.Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem') | Out-Null; [System.IO.Compression.ZipFile]::CreateFromDirectory($env:PD101_ARCHIVE_SRC, $env:PD101_ARCHIVE_DEST)",
        safeSource,
        safeZip,
        300000,
      );
      if (fs.existsSync(safeZip) && fs.statSync(safeZip).size > 0) {
        created = true;
      }
    } catch {
      // fallback below
    }
  }

  if (!created) {
    const fallbackZip = new AdmZip();
    fallbackZip.addLocalFolder(safeSource);
    fallbackZip.writeZip(safeZip);
  }
};

export const spawnCommandAsync = (
  command: string,
  args: string[],
  envOverrides?: NodeJS.ProcessEnv,
): Promise<{ code: number | null }> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'ignore',
      windowsHide: true,
      env: envOverrides ? { ...process.env, ...envOverrides } : process.env,
    });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => resolve({ code }));
  });

export const collectDirectoryFiles = (rootDir: string): Array<{ fullPath: string; relPosix: string }> => {
  const collected: Array<{ fullPath: string; relPosix: string }> = [];
  if (!fs.existsSync(rootDir)) {
    return collected;
  }

  const resolvedRoot = fs.realpathSync(rootDir);
  const queue: string[] = [resolvedRoot];
  let head = 0;

  while (head < queue.length) {
    const currentDir = queue[head++];
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const candidatePath = path.join(currentDir, entry.name);
      const rel = path.relative(resolvedRoot, candidatePath);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        continue;
      }
      if (entry.isSymbolicLink() && !fs.existsSync(candidatePath)) {
        continue;
      }
      const safePath = resolveSafeChildPath(resolvedRoot, rel);
      const stat = fs.statSync(safePath);
      if (stat.isDirectory()) {
        queue.push(safePath);
      } else if (stat.isFile()) {
        collected.push({
          fullPath: safePath,
          relPosix: rel.split(path.sep).join('/'),
        });
      }
    }
  }

  return collected;
};

type ArchiveExtractorStrategy = () => Promise<boolean>;

const hasNewEntries = (dir: string, beforeCount: number): boolean =>
  collectDirectoryFiles(dir).length > beforeCount;

const runVerifiedExtractionOp = async (
  op: () => Promise<{ code: number | null }>,
  extractDir: string,
  beforeCount: number,
): Promise<boolean> => {
  try {
    const result = await op();
    return result.code === 0 && hasNewEntries(extractDir, beforeCount);
  } catch {
    return false;
  }
};

const runPowerShellZipOpAsync = (
  scriptBody: string,
  srcPath: string,
  destPath: string,
): Promise<{ code: number | null }> =>
  spawnCommandAsync('powershell', ['-NoProfile', '-Command', scriptBody], {
    PD101_ARCHIVE_SRC: srcPath,
    PD101_ARCHIVE_DEST: destPath,
  });

export const extractArchiveSafelyAsync = async (
  zipFilePath: string,
  extractDir: string,
  statSize: number,
): Promise<boolean> => {
  const safeZip = assertSafeFsPath(zipFilePath, 'zipFilePath');
  const safeExtractDir = assertSafeFsPath(extractDir, 'extractDir');
  fs.mkdirSync(safeExtractDir, { recursive: true });
  const beforeCount = collectDirectoryFiles(safeExtractDir).length;

  const isRar = /\.rar$/i.test(safeZip);
  const is7z = /\.7z$/i.test(safeZip);
  const isNonZip = /\.(rar|tar|gz|7z)$/i.test(safeZip);
  const unrarExe = findWindowsExecutable(UNRAR_CANDIDATES);
  const sevenZipExe = findWindowsExecutable(SEVEN_ZIP_CANDIDATES) || findBundledSevenZipPath();
  const extractDirWithSep = safeExtractDir.endsWith(path.sep)
    ? safeExtractDir
    : `${safeExtractDir}${path.sep}`;

  const trySevenZip = (): ArchiveExtractorStrategy | null =>
    sevenZipExe
      ? () =>
          runVerifiedExtractionOp(
            () => spawnCommandAsync(sevenZipExe, ['x', '-y', `-o${safeExtractDir}`, safeZip]),
            safeExtractDir,
            beforeCount,
          )
      : null;

  const tryTar = (): ArchiveExtractorStrategy => () =>
    runVerifiedExtractionOp(
      () => spawnCommandAsync('tar', ['-xf', safeZip, '-C', safeExtractDir]),
      safeExtractDir,
      beforeCount,
    );

  const strategies: ArchiveExtractorStrategy[] = [];

  if (isRar) {
    if (unrarExe) {
      strategies.push(() =>
        runVerifiedExtractionOp(
          () => spawnCommandAsync(unrarExe, ['x', '-o+', '-y', '-idq', safeZip, extractDirWithSep]),
          safeExtractDir,
          beforeCount,
        ),
      );
    }
    strategies.push(() => extractRarViaWasmAsync(safeZip, safeExtractDir));
    const sevenZipStrategy = trySevenZip();
    if (sevenZipStrategy) {
      strategies.push(sevenZipStrategy);
    }
    strategies.push(tryTar());
  } else if (is7z) {
    const sevenZipStrategy = trySevenZip();
    if (sevenZipStrategy) {
      strategies.push(sevenZipStrategy);
    }
    strategies.push(tryTar());
  } else {
    strategies.push(tryTar());
    const sevenZipStrategy = trySevenZip();
    if (sevenZipStrategy) {
      strategies.push(sevenZipStrategy);
    }
    if (!isNonZip && process.platform === 'win32') {
      strategies.push(() =>
        runVerifiedExtractionOp(
          () => runPowerShellZipOpAsync(PS_EXTRACT_ZIP_SCRIPT, safeZip, safeExtractDir),
          safeExtractDir,
          beforeCount,
        ),
      );
    }
    if (!isNonZip && statSize <= 50 * 1024 * 1024) {
      strategies.push(async () => {
        try {
          const zip = new AdmZip(safeZip);
          zip.extractAllTo(safeExtractDir, true);
          return hasNewEntries(safeExtractDir, beforeCount);
        } catch {
          return false;
        }
      });
    }
  }

  for (const strategy of strategies) {
    if (await strategy()) {
      return true;
    }
  }

  return false;
};

export interface CompressDirectoryOptions {
  storeOnly?: boolean;
  extraFiles?: Array<{ name: string; content: Buffer | string }>;
  forceZip64?: boolean;
}

export const compressDirectoryToZipAsync = (
  sourceDir: string,
  zipFilePath: string,
  options?: CompressDirectoryOptions,
): Promise<void> => {
  const safeSource = assertSafeFsPath(sourceDir, 'sourceDir');
  const safeZip = assertSafeFsPath(zipFilePath, 'zipFilePath');
  fs.mkdirSync(path.dirname(safeZip), { recursive: true });

  const storeOnly = Boolean(options?.storeOnly);
  const forceZip64 = Boolean(options?.forceZip64);

  return new Promise<void>((resolve, reject) => {
    let settled = false;
    const output = fs.createWriteStream(safeZip);
    const archive = archiver('zip', {
      zlib: { level: storeOnly ? 0 : 1 },
      store: storeOnly,
      forceZip64,
    });

    const fail = (err: unknown): void => {
      if (settled) return;
      settled = true;
      output.destroy();
      reject(err instanceof Error ? err : new Error(getErrorMessage(err)));
    };

    output.on('close', () => {
      if (settled) return;
      settled = true;
      resolve();
    });
    output.on('error', fail);
    archive.on('error', fail);
    archive.on('warning', (warn) => {
      if (warn.code !== 'ENOENT') {
        fail(warn);
      }
    });

    archive.pipe(output);

    try {
      const files = collectDirectoryFiles(safeSource);
      for (const file of files) {
        const entryData: archiver.ZipEntryData = {
          name: file.relPosix,
          store: storeOnly,
        };
        archive.file(file.fullPath, entryData);
      }

      if (options?.extraFiles) {
        for (const item of options.extraFiles) {
          const contentBuffer = Buffer.isBuffer(item.content)
            ? item.content
            : Buffer.from(item.content, 'utf-8');
          const extraEntry: archiver.ZipEntryData = {
            name: item.name,
            store: storeOnly,
          };
          archive.append(contentBuffer, extraEntry);
        }
      }

      void archive.finalize().catch(fail);
    } catch (err: unknown) {
      fail(err);
    }
  });
};
