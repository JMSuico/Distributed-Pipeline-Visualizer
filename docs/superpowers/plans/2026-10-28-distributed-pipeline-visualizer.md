# Distributed Pipeline Visualizer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, production-ready 2-layer One-Page Desktop Application (Electron + React + Node.js) for Distributed Systems (PD-101) with interactive animated SVG pipeline (Blue in-transit, Grey idle, Light Green processing, Red error) and distributed multi-process backend workers.

**Architecture:** Electron desktop shell wrapping a React 19 single-page dashboard connected via WebSockets to a Node.js Orchestrator (Port 5000) and three independent, decoupled Worker microservices (Ports 5001, 5002, 5003) processing file payloads through an end-to-end distributed pipeline.

**Tech Stack:** Electron 33+, React 19, Vite, Tailwind CSS, Lucide React, Node.js 20+, Express.js, `ws` (WebSockets), `archiver`, `adm-zip`.

**Spec:** `docs/superpowers/specs/2026-10-28-distributed-pipeline-visualizer-design.md`

## Global Constraints
- Node.js runtime version >= 20.0.0
- No external runtime dependencies (Python/Go not required for end-user execution)
- Pure 2-layer architecture (Frontend Presentation Layer + Backend Distributed Engine)
- Zero console errors; strict TypeScript typing throughout
- Color indicators strictly adhere to spec:
  - Connectors: Grey (`#64748B`) idle; Blue (`#3B82F6`) animated pulse in-transit; Red (`#EF4444`) failed/interrupted
  - Nodes: Dark slate idle; Light Green (`#4ADE80`) active processing; Solid Green (`#22C55E`) completed; Red (`#EF4444`) error/failed
- All workers must support standalone network launch (`PORT=... node worker.js`) for multi-laptop classroom defense demonstrations

---

### Task 1: Scaffolding, Package Configuration & Build Setup
**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `index.html`

**Interfaces:**
- Produces: Project root configuration scripts (`npm run dev`, `npm run build`, `npm run electron`, `npm test`)

- [ ] **Step 1: Create package.json with dependencies and scripts**
- [ ] **Step 2: Configure tsconfig.json for React, Node, and Electron**
- [ ] **Step 3: Setup Vite and Tailwind CSS configuration**
- [ ] **Step 4: Verify package installation and environment setup**

---

### Task 2: Shared Telemetry Protocol & Data Types
**Files:**
- Create: `src/shared/types.ts`
- Create: `tests/shared-types.test.ts`

**Interfaces:**
- Produces: `NodeStatus`, `ConnectorState`, `PipelineStep`, `TelemetryMessage`, `JobPayload`, `NodeConfig`

- [ ] **Step 1: Write type definitions for pipeline stages, connector states, and WS telemetry**
- [ ] **Step 2: Implement validation utility functions for telemetry payloads**
- [ ] **Step 3: Run unit tests to verify type validation contracts**

---

### Task 3: Worker Node 1 — Ingestion & Extraction Service (Port 5001)
**Files:**
- Create: `src/backend/workers/worker1-extract.ts`
- Create: `tests/worker1.test.ts`

**Interfaces:**
- Consumes: Raw ZIP payload from Orchestrator via `POST /process`
- Produces: Extracted file manifest, SHA-256 checksums, and JSON metadata package

- [ ] **Step 1: Implement Express server on port 5001 with `/health` and `/process` endpoints**
- [ ] **Step 2: Implement ZIP extraction, checksum auditing, and file manifest generation using `adm-zip`**
- [ ] **Step 3: Emit progress telemetry events to Orchestrator**
- [ ] **Step 4: Verify Worker 1 extraction and error handling with automated test**

---

### Task 4: Worker Node 2 — Content Transformation & Analytics Service (Port 5002)
**Files:**
- Create: `src/backend/workers/worker2-transform.ts`
- Create: `tests/worker2.test.ts`

**Interfaces:**
- Consumes: Extracted manifest from Worker 1
- Produces: Processed content ledger, generated thumbnails, text analytics, and failure injection hook

- [ ] **Step 1: Implement Express server on port 5002 with `/health`, `/process`, and `/simulate-failure`**
- [ ] **Step 2: Implement content transformation (media scaling/thumbnailing, text word-frequency index, metadata enrichment)**
- [ ] **Step 3: Implement controllable latency hook (Speed Slider) and fault injection trigger**
- [ ] **Step 4: Verify transformation pipeline and fault trigger with automated test**

---

### Task 5: Worker Node 3 — Packaging & Aggregation Service (Port 5003)
**Files:**
- Create: `src/backend/workers/worker3-package.ts`
- Create: `tests/worker3.test.ts`

**Interfaces:**
- Consumes: Transformed assets from Worker 2
- Produces: Optimized final ZIP bundle, processing audit report, and compression metrics

- [ ] **Step 1: Implement Express server on port 5003 with `/health` and `/process`**
- [ ] **Step 2: Implement archive generation using `archiver` with summary JSON report**
- [ ] **Step 3: Calculate compression ratio, execution elapsed time, and output bundle link**
- [ ] **Step 4: Verify packaging and download generation with automated test**

---

### Task 6: Backend Orchestrator & WebSocket Broadcast Hub (Port 5000)
**Files:**
- Create: `src/backend/orchestrator/server.ts`
- Create: `src/backend/orchestrator/pipeline-runner.ts`
- Create: `src/backend/orchestrator/worker-supervisor.ts`
- Create: `tests/orchestrator.test.ts`

**Interfaces:**
- Consumes: Client job submissions, worker status reports
- Produces: Real-time WebSocket telemetry stream (`ws://localhost:5000`), pipeline dispatching, worker child process management

- [ ] **Step 1: Build WebSocket server and REST API for job upload and health aggregation**
- [ ] **Step 2: Implement pipeline state machine coordinating handoffs (Client -> W1 -> W2 -> W3 -> Done)**
- [ ] **Step 3: Implement worker process supervisor (auto-spawning and monitoring ports 5001-5003)**
- [ ] **Step 4: Verify Orchestrator pipeline execution and WS message streaming**

---

### Task 7: Frontend — Interactive SVG Visualizer & Animated State Machine
**Files:**
- Create: `src/frontend/components/PipelineCanvas.tsx`
- Create: `src/frontend/components/NodeBox.tsx`
- Create: `src/frontend/components/ConnectorLine.tsx`
- Create: `src/frontend/styles/pipeline.css`

**Interfaces:**
- Consumes: Real-time telemetry from WebSocket hook
- Produces: Animated SVG graphical interface showing Blue flow pulses, Grey idle lines, Light Green node processing, and Red failure indicators

- [ ] **Step 1: Build `ConnectorLine` SVG component supporting Grey (idle), Animated Blue (in-transit), and Red (error)**
- [ ] **Step 2: Build `NodeBox` component supporting Slate (idle), Light Green (processing pulse), Solid Green (done), and Red (error)**
- [ ] **Step 3: Compose `PipelineCanvas` with horizontal responsive layout**
- [ ] **Step 4: Test SVG rendering and color transitions**

---

### Task 8: Frontend — Defense Controls, Telemetry Dashboard & Output Card
**Files:**
- Create: `src/frontend/components/ControlBar.tsx`
- Create: `src/frontend/components/TelemetryConsole.tsx`
- Create: `src/frontend/components/OutputCard.tsx`
- Create: `src/frontend/components/UploadZone.tsx`
- Create: `src/frontend/App.tsx`

**Interfaces:**
- Produces: Complete one-page dashboard with Speed slider, Inject Failure button, Sample 10MB ZIP creator, Live log terminal, and Output download button

- [ ] **Step 1: Implement `UploadZone` with drag-and-drop and "Generate Sample 10MB ZIP" button**
- [ ] **Step 2: Implement `ControlBar` with Speed Slider (0.5x-3x), Inject Failure toggle, and Reset button**
- [ ] **Step 3: Implement `TelemetryConsole` showing live worker heartbeats, CPU/RAM, and logs**
- [ ] **Step 4: Implement `OutputCard` showing processed archive download and stats**
- [ ] **Step 5: Assemble `App.tsx` connecting WebSocket state to UI**

---

### Task 9: Electron Desktop Shell & Process Supervisor
**Files:**
- Create: `electron/main.ts`
- Create: `electron/preload.ts`

**Interfaces:**
- Produces: Standalone desktop window, background worker child_process lifecycle management, clean shutdown on exit

- [ ] **Step 1: Implement Electron `main.ts` with BrowserWindow creation and lifecycle management**
- [ ] **Step 2: Implement background child process spawning for Orchestrator and Worker nodes**
- [ ] **Step 3: Implement secure IPC preload bridge for desktop controls**
- [ ] **Step 4: Ensure graceful process termination on window close (kill child processes)**

---

### Task 10: System Verification & Package Build
**Files:**
- Create: `tests/e2e-pipeline.test.ts`
- Create: `README.md` (Detailed run & defense guide)

**Interfaces:**
- Produces: 100% green verification test suite, production build artifacts, and step-by-step presentation instructions

- [ ] **Step 1: Execute complete automated end-to-end integration test (upload -> W1 -> W2 -> W3 -> output)**
- [ ] **Step 2: Test failure injection scenario (verify Node 2 turns Red and pipeline halts safely)**
- [ ] **Step 3: Run TypeScript compiler and production Vite build to ensure zero errors**
- [ ] **Step 4: Document setup, run instructions, and oral defense answers in `README.md`**
