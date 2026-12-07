# Distributed Pipeline Visualizer (PD-101)

> **DISTRIBUTED by JM Suico**  
> **Course Context:** Parallel and Distributed Computing (PD-101) — Midterms to Finals  
> **Platform:** Windows Desktop Application (Electron 39 + React 19 + Node.js Microservices) & Web Mode  
> **Capacity:** Multi-archive ingestion up to **10.00 GB** (`.zip`, `.rar`, `.7z`, `.tar`, `.gz`)

---

## 1. Overview

**Distributed Pipeline Visualizer** is a desktop and microservice pipeline system that unpacks, audits, categorizes, and repackages archive payloads across four isolated Node.js processes communicating over HTTP REST and live WebSocket telemetry.

Instead of re-compressing already-compressed media or large binaries, Layer 3 organizes extracted contents into category folders (`IMAGE FILES`, `AUDIO FILES`, `VIDEO FILES`, `PDF DOCUMENTS`, `MSWORD`, `PYTHON FILES`, etc.) using zero-compression ZIP **STORE (`level: 0` / ZIP64)** packaging in two selectable modes:

1. **Option 1 — Single Organized ZIP (`SINGLE_ZIP`):** Streams all categorized folders plus JSON/HTML reports into one `OUTPUT.zip` archive.
2. **Option 2 — Separate Category ZIPs (`SEPARATE_ZIPS`):** Streams a dedicated `.zip` file for each organized folder alongside a bundled `distributed-result-<jobId>.zip` container.

---

## 2. Architecture & Microservice Topology

```
Frontend Layer (Electron Renderer / React 19 + Vite + Tailwind CSS)
  ├── BootLogoSplash ("DISTRIBUTED by JM Suico" animated opening crest)
  ├── Interactive 4-Layer Pipeline DAG Canvas (L0 -> L1 -> L2 -> L3 -> L4)
  ├── ControlBar (File picker, 10 GB limit check, Output Mode selector, Fault Injection)
  └── Telemetry Console, Chunks Inspector Modal, Shared Folder Exporter
          ▲                                      │
          │ WebSocket Telemetry (:5050)          │ REST / Multipart Stream (:5050)
          ▼                                      ▼
Backend Cluster Layer (4 Decoupled Node.js Processes)
  ├── :5050  Orchestrator Hub (`src/backend/orchestrator/server.ts`, `pipeline-runner.ts`)
  │            Streaming `multer` upload (`/api/upload`), ZIP64 tail inspection, HTTP 206 download
  ├── :5051  Worker 1 — Extractor (`src/backend/workers/worker1-extract.ts`)
  │            Async extraction (native WinRAR/7z/tar + bundled WASM UnRAR & `7za.exe`), SHA-256 audit
  ├── :5052  Worker 2 — Transformer (`src/backend/workers/worker2-transform.ts`)
  │            Zero-truncation categorization across all extracted files & Merkle tree root digest
  └── :5053  Worker 3 — Packager (`src/backend/workers/worker3-package.ts`)
               Streaming `archiver` STORE (`level: 0`, ZIP64) packaging for `SINGLE_ZIP` / `SEPARATE_ZIPS`
```

### Cross-Device Portability Features
- **No pre-installed WinRAR or 7-Zip required:** `build:backend` bundles pure-WASM `node-unrar-js` (`unrar.wasm`) and standalone `7zip-bin` (`7za.exe`) directly into `dist-backend/`, packed inside `app.asar.unpacked`.
- **10.00 GB streaming I/O:** Uses chunked `XMLHttpRequest` / `multer` disk storage, ZIP64 EOCD/Locator metadata inspection, infinite worker RPC timeouts (`postJsonLongRunning`), and streaming `archiver` writes instead of in-memory ZIP buffers.
- **Dynamic user paths:** Uses `PD101_CLUSTER_WORKSPACE` (`%APPDATA%\distributed-pipeline-visualizer\cluster-workspace` in packaged desktop mode) and dynamic OS Downloads paths (`app.getPath('downloads')` / `/api/default-export-path`).

---

## 3. Project Structure

```
.
├── electron/                  # Electron main process & preload IPC bridge
├── src/
│   ├── frontend/              # React 19 UI, BootLogoSplash, PipelineCanvas, ControlBar
│   ├── backend/
│   │   ├── orchestrator/      # Express + WebSocket hub (:5050) & long-timeout runner
│   │   ├── workers/           # Worker 1 (:5051), Worker 2 (:5052), Worker 3 (:5053)
│   │   └── shared/            # Runtime helpers, security guards, WASM/7za extractors
│   └── shared/                # Shared TypeScript contracts & 16-category classifier
├── tests/                     # 28 Vitest suites + 42-check hard-challenge script
├── docs/                      # Architecture notes & implementation plans
├── presentation/              # Course presentation materials
├── package.json               # Scripts & electron-builder NSIS / portable config
└── README.md
```

---

## 4. Prerequisites

- **Windows 10 / 11 (x64)** recommended for desktop packaging (`electron-builder`)
- **Node.js** v20+ (`node -v`)
- **npm** v10+ (`npm -v`)

---

## 5. How to Install, Run & Test

### 1. Clone / Open the Project & Install Dependencies
```powershell
npm install
```

### 2. Run Development Mode
**Option A — Electron Desktop Dev Mode (UI + Main + Auto-Spawned Workers):**
```powershell
npm run build:electron
npm run electron:dev
```

**Option B — Browser Dev Mode:**
```powershell
# Terminal 1: Start Orchestrator (:5050) and Workers (:5051 - :5053)
npm run start:backend

# Terminal 2: Start Vite UI server (:5173)
npm run dev
```
Then open `http://localhost:5173`.

### 3. Type Checks, Unit/Integration Tests & Full Cluster Audit
```powershell
npx tsc --noEmit
npx tsc -p tsconfig.electron.json --noEmit
npm test
npm run audit:challenge
```
- `npm test` runs `vitest run` across all test suites (`upload-limit-10gb`, `streaming-10gb-pipeline`, `rar-and-store-organization`, `cross-device-portability`, `boot-logo-splash`, `e2e-cluster`, etc.).
- `npm run audit:challenge` boots all 4 live worker processes, executes normal + fault-injected jobs, validates HTTP range downloads, and verifies frontend/Electron build artifacts (42 checks).

---

## 6. How to Build the Standalone Desktop `.exe` (Installer & Portable)

### Clean Previous Build Locks First (Recommended on Windows)
```powershell
Get-Process -Name "Distributed Pipeline Visualizer",makensis,app-builder -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item ".\release" -Recurse -Force -ErrorAction SilentlyContinue
```

### Build Windows Setup Installer + Uninstaller (Recommended for Sharing)
```powershell
npm run dist:installer
```
Produces **`release/Distributed Pipeline Visualizer Setup 1.0.0.exe`**:
- Runs a standard Windows setup wizard (`oneClick: false`, `perMachine: false` — no Admin UAC prompt required).
- Creates Desktop and Start Menu shortcuts.
- Registers cleanly in **Windows Settings -> Apps -> Distributed Pipeline Visualizer -> Uninstall** (`deleteAppDataOnUninstall: true` cleans up `%APPDATA%` cache/temp workspaces upon uninstall).

### Build Standalone Portable `.exe` Only
```powershell
npm run dist:portable
```
Produces **`release/Distributed Pipeline Visualizer 1.0.0.exe`**.

### Build Both Setup Installer and Portable `.exe`
```powershell
npm run dist:all
```

### Fast Unpacked Build (Local Smoke Test Without NSIS Compression)
```powershell
npm run dist:dir
```
Outputs the unpacked desktop app to `release/win-unpacked/Distributed Pipeline Visualizer.exe`.

> **Windows Tip:** If `electron-builder` reports *"output file is locked for writing"*, close any File Explorer window viewing `release\` or briefly pause Windows Defender real-time scanning during packaging. If an unsigned `.exe` triggers Windows SmartScreen on a new PC, choose **More info -> Run anyway**.

---

## 7. Available npm Scripts Reference

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite React development server (`:5173`) |
| `npm run build` | Type-check and build frontend into `dist/` |
| `npm run build:backend` | Bundle backend cluster (`dist-backend/*.cjs`) + copy `unrar.wasm` & `7za.exe` |
| `npm run build:electron` | Run `build:backend` + compile `electron/` into `dist-electron/` |
| `npm run start:backend` | Launch Orchestrator + Worker 1–3 concurrently via `tsx` |
| `npm run electron:dev` | Run Vite dev server + Electron shell together |
| `npm test` | Run all Vitest suites (`vitest run`) |
| `npm run audit:challenge` | Run 42-check live end-to-end microservice verification |
| `npm run dist:installer` | Build Windows NSIS Setup + Uninstaller `.exe` in `release/` |
| `npm run dist:portable` | Build standalone portable `.exe` in `release/` |
| `npm run dist:all` | Build both NSIS Setup and Portable executables |
| `npm run dist:dir` | Build unpacked `release/win-unpacked/` folder |
