import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';

let mainWindow: BrowserWindow | null = null;
const workerProcesses: ChildProcess[] = [];

function spawnWorker(name: string, scriptRelativePath: string, port: number) {
  const isDev = process.env.NODE_ENV !== 'production';
  const projectRoot = app.getAppPath();
  const scriptPath = path.join(projectRoot, scriptRelativePath);

  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(npxCmd, ['tsx', scriptPath], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port) },
    stdio: 'pipe',
    shell: true,
  });

  child.stdout?.on('data', (d) => {
    console.log(`[${name}] ${d.toString().trim()}`);
  });

  child.stderr?.on('data', (d) => {
    console.error(`[${name}:err] ${d.toString().trim()}`);
  });

  child.on('exit', (code) => {
    console.log(`[${name}] Exited with code ${code}`);
  });

  workerProcesses.push(child);
}

function startBackendCluster() {
  console.log('[Electron Supervisor] Booting Distributed Microservice Cluster...');
  spawnWorker('Worker-1:Extractor', 'src/backend/workers/worker1-extract.ts', 5001);
  spawnWorker('Worker-2:Transformer', 'src/backend/workers/worker2-transform.ts', 5002);
  spawnWorker('Worker-3:Packager', 'src/backend/workers/worker3-package.ts', 5003);
  spawnWorker('Orchestrator-Hub', 'src/backend/orchestrator/server.ts', 5000);
}

function stopBackendCluster() {
  console.log('[Electron Supervisor] Terminating child worker processes...');
  for (const child of workerProcesses) {
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
      } else {
        child.kill('SIGTERM');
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
