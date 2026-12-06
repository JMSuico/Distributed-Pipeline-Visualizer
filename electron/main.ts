import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync, spawn, ChildProcess } from 'node:child_process';

interface ExportBundlePayload {
  jobId?: string;
  destinationDir?: string;
  targetPath?: string;
}

const SAFE_JOB_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;
let mainWindow: BrowserWindow | null = null;
const workerProcesses: ChildProcess[] = [];

process.on('uncaughtException', (err) => {
  console.error('[Electron Main Process Uncaught Exception]:', err);
});

const assertSafeFsPath = (rawPath: unknown, label: string): string => {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0 || rawPath.includes('\0')) {
    throw new Error(`Invalid ${label}: path must be a non-empty string`);
  }
  return path.resolve(rawPath);
};

const assertSafeJobId = (rawJobId: unknown): string => {
  if (typeof rawJobId !== 'string' || !SAFE_JOB_ID_REGEX.test(rawJobId) || rawJobId === '.' || rawJobId === '..') {
    throw new Error('Access Denied: Invalid jobId (Path Traversal Blocked)');
  }
  return rawJobId;
};

const resolveSafeChild = (baseDir: string, childRel: string): string => {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, childRel);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Access Denied: Path Traversal Detected');
  }
  return resolvedTarget;
};

const pickExportDirectoryDialog = async () => {
  if (!mainWindow) return { canceled: true, path: null };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Export Destination Folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  return {
    canceled: result.canceled,
    path: result.filePaths[0] || null,
  };
};

const exportJobDeliverables = (payload: ExportBundlePayload) => {
  const rawDest = payload.destinationDir || payload.targetPath;
  const safeDestDir = assertSafeFsPath(rawDest, 'destinationDir');
  const isPackaged = app.isPackaged;
  const clusterWorkspace =
    process.env.PD101_CLUSTER_WORKSPACE ||
    (isPackaged ? path.join(app.getPath('userData'), 'cluster-workspace') : process.cwd());
  const jobsBaseDir = path.resolve(clusterWorkspace, 'temp', 'jobs');

  let targetJobId = payload.jobId;
  if (!targetJobId || targetJobId === 'latest') {
    if (fs.existsSync(jobsBaseDir)) {
      const allJobs = fs
        .readdirSync(jobsBaseDir)
        .filter((d) => SAFE_JOB_ID_REGEX.test(d) && fs.existsSync(path.join(jobsBaseDir, d, 'output')));
      if (allJobs.length > 0) {
        allJobs.sort(
          (a, b) =>
            fs.statSync(path.join(jobsBaseDir, b, 'output')).mtimeMs -
            fs.statSync(path.join(jobsBaseDir, a, 'output')).mtimeMs,
        );
        targetJobId = allJobs[0];
      }
    }
  }

  const safeJobId = assertSafeJobId(targetJobId);
  const sourceJobDir = resolveSafeChild(jobsBaseDir, path.join(safeJobId, 'output'));
  if (!fs.existsSync(sourceJobDir)) {
    throw new Error(`Job output artifact not found for job [${safeJobId}]`);
  }

  fs.mkdirSync(safeDestDir, { recursive: true });
  const files = fs.readdirSync(sourceJobDir);
  const copiedFiles: string[] = [];

  for (const file of files) {
    const src = resolveSafeChild(sourceJobDir, file);
    const dest = resolveSafeChild(safeDestDir, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
      copiedFiles.push(file);
    }
  }

  if (copiedFiles.length > 0) {
    const primaryFile =
      copiedFiles.find((f) => f === 'OUTPUT.zip') ||
      copiedFiles.find((f) => f.endsWith('.zip')) ||
      copiedFiles[0];
    shell.showItemInFolder(resolveSafeChild(safeDestDir, primaryFile));
  }

  return {
    success: true,
    destinationDir: safeDestDir,
    copiedFiles,
  };
};

const spawnWorker = (name: string, scriptRelativePath: string, port: number) => {
  const isPackaged = app.isPackaged;
  const workingDir = isPackaged
    ? path.join(app.getPath('userData'), 'cluster-workspace')
    : app.getAppPath();

  if (isPackaged) {
    try {
      fs.mkdirSync(workingDir, { recursive: true });
    } catch (e) {
      console.error('Failed to create cluster workspace:', e);
    }
  }

  const baseName = path.basename(scriptRelativePath, path.extname(scriptRelativePath));
  let bundledName = `${baseName}.cjs`;
  if (baseName.includes('worker1')) bundledName = 'worker1.cjs';
  else if (baseName.includes('worker2')) bundledName = 'worker2.cjs';
  else if (baseName.includes('worker3')) bundledName = 'worker3.cjs';
  else if (baseName === 'server') bundledName = 'orchestrator.cjs';

  const asarUnpackedAppPath = app.getAppPath().replace(/\.asar([\\/]|$)/, '.asar.unpacked$1');
  const bundledCandidates = isPackaged
    ? [
        path.join(process.resourcesPath || '', 'app.asar.unpacked', 'dist-backend', bundledName),
        path.join(asarUnpackedAppPath, 'dist-backend', bundledName),
        path.join(path.dirname(process.execPath), 'resources', 'app.asar.unpacked', 'dist-backend', bundledName),
        path.join(process.resourcesPath || '', 'dist-backend', bundledName),
        path.join(path.dirname(process.execPath), 'dist-backend', bundledName),
      ]
    : [
        path.join(app.getAppPath(), 'dist-backend', bundledName),
        path.join(__dirname, '..', 'dist-backend', bundledName),
      ];

  let resolvedBundledPath: string | null = null;
  for (const candidate of bundledCandidates) {
    if (fs.existsSync(candidate)) {
      resolvedBundledPath = candidate;
      break;
    }
  }

  let child: ChildProcess;
  if (resolvedBundledPath) {
    console.log(`[${name}] Spawning via internal Electron Node: ${resolvedBundledPath}`);
    child = spawn(process.execPath, [resolvedBundledPath], {
      cwd: workingDir,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        PORT: String(port),
        PD101_CLUSTER_WORKSPACE: workingDir,
      },
      stdio: 'pipe',
      windowsHide: true,
    });
  } else {
    console.log(`[${name}] Spawning via tsx development mode`);
    const scriptPath = path.join(app.getAppPath(), scriptRelativePath);
    const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    child = spawn(npxCmd, ['tsx', scriptPath], {
      cwd: workingDir,
      env: {
        ...process.env,
        PORT: String(port),
        PD101_CLUSTER_WORKSPACE: workingDir,
      },
      stdio: 'pipe',
      shell: true,
    });
  }

  child.stdout?.on('data', (d) => {
    console.log(`[${name}] ${d.toString().trim()}`);
  });

  child.stderr?.on('data', (d) => {
    console.error(`[${name}:err] ${d.toString().trim()}`);
  });

  child.on('exit', (code) => {
    console.log(`[${name}] Exited with code ${code}`);
  });

  child.on('error', (err) => {
    console.error(`[${name}:error] Failed to spawn process:`, err);
  });

  workerProcesses.push(child);
};

const cleanStaleClusterPorts = () => {
  if (process.platform === 'win32') {
    try {
      execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          '5050..5053 | ForEach-Object { $c = Get-NetTCPConnection -LocalPort $_ -State Listen -ErrorAction SilentlyContinue; if ($c) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }',
        ],
        { stdio: 'ignore', timeout: 3500 },
      );
    } catch {
      // ignore
    }
  }
};

const startBackendCluster = () => {
  console.log('[Electron Supervisor] Cleaning stale cluster ports and booting Distributed Microservice Cluster...');
  cleanStaleClusterPorts();
  spawnWorker('Worker-1:Extractor', 'src/backend/workers/worker1-extract.ts', 5051);
  spawnWorker('Worker-2:Transformer', 'src/backend/workers/worker2-transform.ts', 5052);
  spawnWorker('Worker-3:Packager', 'src/backend/workers/worker3-package.ts', 5053);
  spawnWorker('Orchestrator-Hub', 'src/backend/orchestrator/server.ts', 5050);
};

const stopBackendCluster = () => {
  console.log('[Electron Supervisor] Terminating child worker processes...');
  for (const child of workerProcesses) {
    try {
      if (child && child.pid) {
        if (process.platform === 'win32') {
          spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
        } else {
          child.kill('SIGTERM');
        }
      }
    } catch (e) {
      console.error('Failed to kill child process:', e);
    }
  }
  cleanStaleClusterPorts();
};

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#EEF2F7',
    title: 'Distributed Pipeline Visualizer (PD-101)',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const devUrl = 'http://localhost:5173';
  if (process.env.NODE_ENV !== 'production' && !app.isPackaged) {
    mainWindow.loadURL(devUrl).catch(() => {
      setTimeout(() => mainWindow?.loadURL(devUrl), 2000);
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

ipcMain.handle('get-system-info', () => ({
  platform: process.platform,
  arch: process.arch,
  nodeVersion: process.version,
}));

ipcMain.handle('select-destination-directory', () => pickExportDirectoryDialog());
ipcMain.handle('select-export-directory', () => pickExportDirectoryDialog());

ipcMain.handle('select-upload-files', async () => {
  if (!mainWindow) return { canceled: true, files: [], totalBytes: 0, isLimitExceeded: false };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Archives for Ingestion (Strict 10 GB Total Limit)',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Supported Archives (*.zip, *.rar, *.tar, *.gz, *.7z)', extensions: ['zip', 'rar', 'tar', 'gz', '7z'] },
      { name: 'All Files (*.*)', extensions: ['*'] },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, files: [], totalBytes: 0, isLimitExceeded: false };
  }

  const filesInfo: Array<{ filePath: string; fileName: string; sizeBytes: number }> = [];
  let totalBytes = 0;

  for (const filePath of result.filePaths) {
    try {
      const safePath = assertSafeFsPath(filePath, 'uploadFile');
      const stat = fs.statSync(safePath);
      const fileName = path.basename(safePath);
      filesInfo.push({
        filePath: safePath,
        fileName,
        sizeBytes: stat.size,
      });
      totalBytes += stat.size;
    } catch (e) {
      console.error('Error reading file stat in select-upload-files:', filePath, e);
    }
  }

  const MAX_LIMIT = 10 * 1024 * 1024 * 1024;
  return {
    canceled: false,
    files: filesInfo,
    totalBytes,
    isLimitExceeded: totalBytes > MAX_LIMIT,
    maxLimitBytes: MAX_LIMIT,
  };
});

ipcMain.handle('get-default-export-path', () => app.getPath('downloads') || app.getPath('documents'));

ipcMain.handle('reveal-in-explorer', async (_event, targetPath: string) => {
  const safePath = assertSafeFsPath(targetPath, 'targetPath');
  if (!fs.existsSync(safePath)) {
    throw new Error(`Target path does not exist: ${safePath}`);
  }
  const canonicalPath = fs.realpathSync(safePath);
  const stat = fs.statSync(canonicalPath);
  if (stat.isDirectory()) {
    await shell.openPath(canonicalPath);
  } else {
    shell.showItemInFolder(canonicalPath);
  }
  return { success: true, targetPath: canonicalPath };
});

ipcMain.handle('export-archive-bundle', async (_event, payload: ExportBundlePayload) =>
  exportJobDeliverables(payload),
);

ipcMain.handle('export-job-artifact', async (_event, payload: { jobId: string; destinationDir: string }) =>
  exportJobDeliverables({ jobId: payload.jobId, destinationDir: payload.destinationDir }),
);

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    startBackendCluster();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  stopBackendCluster();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackendCluster();
});
