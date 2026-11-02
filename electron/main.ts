import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { spawn, ChildProcess } from 'node:child_process';

let mainWindow: BrowserWindow | null = null;
const workerProcesses: ChildProcess[] = [];

process.on('uncaughtException', (err) => {
  console.error('[Electron Main Process Uncaught Exception]:', err);
});

function spawnWorker(name: string, scriptRelativePath: string, port: number) {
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
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', PORT: String(port) },
      stdio: 'pipe',
      windowsHide: true,
    });
  } else {
    console.log(`[${name}] Spawning via tsx development mode`);
    const scriptPath = path.join(app.getAppPath(), scriptRelativePath);
    const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    child = spawn(npxCmd, ['tsx', scriptPath], {
      cwd: workingDir,
      env: { ...process.env, PORT: String(port) },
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
}

function cleanStaleClusterPorts() {
  if (process.platform === 'win32') {
    try {
      const { execSync } = require('node:child_process');
      execSync(
        'powershell -NoProfile -Command "5050..5053 | ForEach-Object { $c = Get-NetTCPConnection -LocalPort $_ -ErrorAction SilentlyContinue; if ($c) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }"',
        { stdio: 'ignore', timeout: 3500 }
      );
    } catch {
      // ignore
    }
  }
}

function startBackendCluster() {
  console.log('[Electron Supervisor] Cleaning stale cluster ports and booting Distributed Microservice Cluster...');
  cleanStaleClusterPorts();
  spawnWorker('Worker-1:Extractor', 'src/backend/workers/worker1-extract.ts', 5051);
  spawnWorker('Worker-2:Transformer', 'src/backend/workers/worker2-transform.ts', 5052);
  spawnWorker('Worker-3:Packager', 'src/backend/workers/worker3-package.ts', 5053);
  spawnWorker('Orchestrator-Hub', 'src/backend/orchestrator/server.ts', 5050);
}

function stopBackendCluster() {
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
}

function createWindow() {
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
}

ipcMain.handle('get-system-info', () => {
  return {
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
  };
});

ipcMain.handle('select-destination-directory', async () => {
  if (!mainWindow) return { canceled: true, path: null };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Export Destination Folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  return {
    canceled: result.canceled,
    path: result.filePaths[0] || null,
  };
});

ipcMain.handle('select-export-directory', async () => {
  if (!mainWindow) return { canceled: true, path: null };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Export Destination Folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  return {
    canceled: result.canceled,
    path: result.filePaths[0] || null,
  };
});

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
      const stat = fs.statSync(filePath);
      const fileName = path.basename(filePath);
      filesInfo.push({
        filePath,
        fileName,
        sizeBytes: stat.size,
      });
      totalBytes += stat.size;
    } catch (e) {
      console.error('Error reading file stat in select-upload-files:', filePath, e);
    }
  }

  const MAX_LIMIT = 10 * 1024 * 1024 * 1024; // 10 GB = 10,737,418,240 bytes
  const isLimitExceeded = totalBytes > MAX_LIMIT;

  return {
    canceled: false,
    files: filesInfo,
    totalBytes,
    isLimitExceeded,
    maxLimitBytes: MAX_LIMIT,
  };
});

ipcMain.handle('get-default-export-path', () => {
  return app.getPath('downloads') || app.getPath('documents');
});

ipcMain.handle('reveal-in-explorer', async (_event, targetPath: string) => {
  if (!targetPath || !fs.existsSync(targetPath)) {
    throw new Error(`Target path does not exist: ${targetPath}`);
  }
  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    await shell.openPath(targetPath);
  } else {
    shell.showItemInFolder(targetPath);
  }
  return { success: true, targetPath };
});

ipcMain.handle('export-archive-bundle', async (_event, payload: any) => {
  let jobId = payload?.jobId;
  const destinationDir = payload?.destinationDir || payload?.targetPath;
  const isPackaged = app.isPackaged;
  const clusterWorkspace = isPackaged
    ? path.join(app.getPath('userData'), 'cluster-workspace')
    : process.cwd();

  const jobsBaseDir = path.join(clusterWorkspace, 'temp', 'jobs');
  if (!jobId || jobId === 'latest') {
    if (fs.existsSync(jobsBaseDir)) {
      const allJobs = fs.readdirSync(jobsBaseDir).filter((d) => fs.existsSync(path.join(jobsBaseDir, d, 'output')));
      if (allJobs.length > 0) {
        allJobs.sort(
          (a, b) =>
            fs.statSync(path.join(jobsBaseDir, b, 'output')).mtimeMs -
            fs.statSync(path.join(jobsBaseDir, a, 'output')).mtimeMs
        );
        jobId = allJobs[0];
      }
    }
  }

  const sourceJobDir = path.join(jobsBaseDir, jobId || '', 'output');
  if (!fs.existsSync(sourceJobDir)) {
    throw new Error(`Job output artifact not found for job [${jobId}]`);
  }

  fs.mkdirSync(destinationDir, { recursive: true });
  const files = fs.readdirSync(sourceJobDir);
  const copiedFiles: string[] = [];

  for (const file of files) {
    const src = path.join(sourceJobDir, file);
    const dest = path.join(destinationDir, file);
    fs.copyFileSync(src, dest);
    copiedFiles.push(file);
  }

  if (copiedFiles.length > 0) {
    const primaryFile = copiedFiles.find((f) => f === 'OUTPUT.zip') || copiedFiles.find((f) => f.endsWith('.zip')) || copiedFiles[0];
    shell.showItemInFolder(path.join(destinationDir, primaryFile));
  }

  return {
    success: true,
    destinationDir,
    copiedFiles,
  };
});

ipcMain.handle('export-job-artifact', async (_event, { jobId, destinationDir }) => {
  const isPackaged = app.isPackaged;
  const clusterWorkspace = isPackaged
    ? path.join(app.getPath('userData'), 'cluster-workspace')
    : process.cwd();

  const sourceJobDir = path.join(clusterWorkspace, 'temp', 'jobs', jobId, 'output');
  if (!fs.existsSync(sourceJobDir)) {
    throw new Error(`Job output artifact not found for job [${jobId}]`);
  }

  fs.mkdirSync(destinationDir, { recursive: true });
  const files = fs.readdirSync(sourceJobDir);
  const copiedFiles: string[] = [];

  for (const file of files) {
    const src = path.join(sourceJobDir, file);
    const dest = path.join(destinationDir, file);
    fs.copyFileSync(src, dest);
    copiedFiles.push(file);
  }

  if (copiedFiles.length > 0) {
    const primaryFile = copiedFiles.find((f) => f === 'OUTPUT.zip') || copiedFiles.find((f) => f.endsWith('.zip')) || copiedFiles[0];
    shell.showItemInFolder(path.join(destinationDir, primaryFile));
  }

  return {
    success: true,
    destinationDir,
    copiedFiles,
  };
});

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
