import { app, BrowserWindow, ipcMain } from 'electron';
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

function startBackendCluster() {
  console.log('[Electron Supervisor] Booting Distributed Microservice Cluster...');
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
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#0B0F19',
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

app.whenReady().then(() => {
  startBackendCluster();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  stopBackendCluster();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackendCluster();
});
