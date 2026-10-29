# MASTER SUPER-PROMPT: DISTRIBUTED PIPELINE VISUALIZER (PD-101)

> **Instructions for Use:** Copy and paste the entire prompt below into any AI code generator (e.g., **v0.dev**, **Bolt.new**, **Claude 3.7 / 3.5 Sonnet**, **Cursor AI**, **Google Stitch**, **ChatGPT o1 / 4o**, or human frontend engineer) to generate the complete, production-ready, zero-ambiguity application codebase.

---

```markdown
# Context & Persona
You are a Staff Principal Frontend Engineer and Distributed Systems Architect specializing in high-performance telemetry cockpits, cyber-physical HUDs, and real-time distributed visualization software.

Your mission is to generate the COMPLETE, pixel-perfect, production-grade frontend user interface for the "Distributed Pipeline Visualizer" — a flagship project for Parallel and Distributed Computing (Course PD-101 Midterms to Finals). The application must run seamlessly both as an Electron Desktop App (Electron v39+ / Node 22 / Chromium 132) and as a modern web application (Vite 6 / React 19).

There must be ZERO placeholder code, ZERO ellipsis comments (e.g. `/* rest of code here */`), and ZERO missing types. Every SVG curve, keyframe animation, Tailwind utility, and TypeScript interface must be fully articulated.

---

## 1. System Role & Project Overview
- **Application Name:** Distributed Pipeline Visualizer
- **Course & Context:** Parallel and Distributed Computing (PD-101 Midterms to Finals Project)
- **Architectural Essence:** 2-Layer System Architecture — a rich presentation layer communicating over WebSockets and REST APIs with a distributed backend cluster consisting of 4 decoupled microservices running on isolated network ports:
  1. Orchestrator Hub (`Port 5050`)
  2. Worker 1 - Extraction & Audit Node (`Port 5051`)
  3. Worker 2 - Processing & Transformation Node (`Port 5052`)
  4. Worker 3 - Packaging & Aggregation Node (`Port 5053`)
- **Visual Design Profile:** Mission-Critical Dark Cyber-Physical HUD. Dark obsidian night canvas (`#0B0F19`), surface elevation panels (`#0D1424`, `#101726`, `#131C2E`), vibrant neon states (Electric Blue `#3B82F6` for passing lines, Neon Light Green `#4ADE80` for active layer processing, Alert Crimson `#EF4444` for fault injection / errors, and Slate `#475569` for standby idle).

---

## 2. Technical Stack & Dependencies
- **Core Framework:** React 19 (`react`, `react-dom`) with functional components and modern hooks (`useState`, `useEffect`, `useRef`, `useCallback`).
- **Language:** TypeScript 5.7+ with strict type definitions for all nodes, connectors, payloads, and WebSocket events.
- **Styling:** Tailwind CSS 3.4+ configured with custom color tokens, custom keyframe glow filters, and responsive layout classes.
- **Iconography:** `lucide-react` (icons: `Play`, `RotateCcw`, `AlertOctagon`, `Zap`, `UploadCloud`, `Gauge`, `Terminal`, `Trash2`, `Download`, `CheckCircle2`, `AlertTriangle`, `Loader2`, `Server`, `HardDrive`, `Cpu`, `Archive`, `Network`, `Activity`, `Layers`, `Clock`, `FileArchive`).
- **Target Environments:**
  1. Standalone Browser Web App (`http://localhost:5173`)
  2. Standalone Electron Desktop App (`release/Distributed Pipeline Visualizer 1.0.0.exe`)

---

## 3. Exact 4-Layer Process Canvas Topology

The canvas displays an interactive, horizontally aligned Directed Acyclic Graph (DAG) with **4 distinct processing layers** interconnected by mathematical SVG Bézier curves:

```
[ L0: Source ] === (1-to-2) ===> [ L1: 2 Clones ] === (2x3 Mesh) ===> [ L2: 3 Clones ] === (3-to-1) ===> [ L3: Output ]
(Client Upload)                  (Worker 1A & 1B)                     (Worker 2A, 2B, 2C)                 (Deliverable)
```

### Layer Specifications:
1. **Layer 0: Source (Client Upload Ingestion)**
   - **Node Count:** Exactly 1 single node (`id: "upload"`).
   - **Label:** "Layer 0: Source"
   - **Card Title:** "Client Upload Ingestion"
   - **Subtitle:** "Source Payload Buffer"
   - **Port:** Port 5050 (Orchestrator Buffer)
   - **Details:** "Receives 10MB ZIP Payload"
   - **Icon:** `HardDrive`
   - **Dimensions:** Width `w-56` (224px), Minimum Height `160px`.

2. **Channel L0 -> L1 (1-to-2 Branching Mesh):**
   - **Container:** Width `w-28` (112px), SVG `viewBox="0 0 100 400" preserveAspectRatio="none"`.
   - **Paths (2 Bézier curves):**
     - Path A: Source $(0, 50\%)$ to Target $(100, 26\%)$ — feeds Clone 1A.
     - Path B: Source $(0, 50\%)$ to Target $(100, 74\%)$ — feeds Clone 1B.
   - **Status Badge:** Floating bottom capsule `"Pass to L1"`.

3. **Layer 1: Partition Extraction (2 Clone Nodes)**
   - **Node Count:** Exactly 2 clone nodes (`worker1a`, `worker1b`).
   - **Label:** "Layer 1: Partition Extraction (2 Clones)"
   - **Node 1A:** "Extraction Clone 1A" (Worker Node 1A, Port 5051, Details: "Partition A (SHA-256)", Icon: `Server`).
   - **Node 1B:** "Extraction Clone 1B" (Worker Node 1B, Port 5051, Details: "Partition B (SHA-256)", Icon: `Server`).
   - **Layout:** Vertically stacked with `gap-4`, min-height `440px`.
   - **Dimensions:** Width `w-56` (224px), Minimum Height `150px` each.

4. **Channel L1 -> L2 (Full 2x3 Cross-Mesh Connectors):**
   - **Container:** Width `w-32` (128px), SVG `viewBox="0 0 100 400" preserveAspectRatio="none"`.
   - **Paths:** EXACTLY 6 concurrent cubic Bézier curves connecting both L1 clones to all three L2 clones:
     1. Line L1A $\rightarrow$ L2A: $(0, 26\%)$ to $(100, 16\%)$
     2. Line L1A $\rightarrow$ L2B: $(0, 26\%)$ to $(100, 50\%)$
     3. Line L1A $\rightarrow$ L2C: $(0, 26\%)$ to $(100, 84\%)$
     4. Line L1B $\rightarrow$ L2A: $(0, 74\%)$ to $(100, 16\%)$
     5. Line L1B $\rightarrow$ L2B: $(0, 74\%)$ to $(100, 50\%)$
     6. Line L1B $\rightarrow$ L2C: $(0, 74\%)$ to $(100, 84\%)$
   - **Status Badge:** Floating bottom capsule `"Cross-Mesh (2x3)"`.

5. **Layer 2: Content Transformation (3 Clone Nodes)**
   - **Node Count:** Exactly 3 clone nodes (`worker2a`, `worker2b`, `worker2c`).
   - **Label:** "Layer 2: Content Transformation (3 Clones)"
   - **Node 2A:** "Analytics Clone 2A" (Worker Node 2A, Port 5052, Details: "Media & Binary Indexing", Icon: `Cpu`).
   - **Node 2B:** "Analytics Clone 2B" (Worker Node 2B, Port 5052, Details: "Merkle Tree Root Engine", Icon: `Cpu`).
   - **Node 2C:** "Analytics Clone 2C" (Worker Node 2C, Port 5052, Details: "Data Ledgers & CSV Digest", Icon: `Cpu`).
   - **Layout:** Vertically stacked with `gap-2`, min-height `460px`.
   - **Dimensions:** Width `w-56` (224px), Minimum Height `135px` each.

6. **Channel L2 -> L3 (3-to-1 Converging Mesh):**
   - **Container:** Width `w-28` (112px), SVG `viewBox="0 0 100 400" preserveAspectRatio="none"`.
   - **Paths (3 Bézier curves):**
     - Line L2A $\rightarrow$ L3: $(0, 16\%)$ to $(100, 50\%)$
     - Line L2B $\rightarrow$ L3: $(0, 50\%)$ to $(100, 50\%)$
     - Line L2C $\rightarrow$ L3: $(0, 84\%)$ to $(100, 50\%)$
   - **Status Badge:** Floating bottom capsule `"Converge to L3"`.

7. **Layer 3: Output Deliverable (Single Output Node)**
   - **Node Count:** Exactly 1 single node (`id: "output"`).
   - **Label:** "Layer 3: Output Deliverable"
   - **Card Title:** "Output Deliverable"
   - **Subtitle:** "Single Final Aggregator"
   - **Port:** Port 5053 (Worker 3 Packaging Engine)
   - **Details:** "Verified Distributed Package"
   - **Icon:** `CheckCircle2`
   - **Dimensions:** Width `w-56` (224px), Minimum Height `160px`.

---

## 4. Interactive State Machine Specifications

The user interface implements a strict 4-state visual state machine synchronized over WebSockets:

| State | Connector Line Visuals | Node Card Visuals | Meaning in Live Demo |
|---|---|---|---|
| **`IDLE` (Standby)** | Muted Slate `#475569`, stroke-width `2px`, dashed `stroke-dasharray="4 4"`. Status badge: `"IDLE"`. | Slate border `#1E293B`, card background `#131C2E`, badge text `"STANDBY"`. | System healthy, standby, waiting for job trigger. |
| **`ACTIVE` (Transit)** | **Electric Blue** `#3B82F6`, stroke-width `3px`, animated `stroke-dasharray: 8 8`, infinite translation `flowDash 0.8s linear infinite`, drop shadow glow `drop-shadow(0 0 6px #3b82f6)`. Pulsing packet circles at line midpoint. Status badge: `"PASSING"`. | Node preparing or awaiting downstream handshake. | Binary payload in-flight over network between ports. |
| **`PROCESSING` (Executing)** | Upstream connector remains active or settles. | **Neon Light Green** border `#4ADE80`, dark emerald surface `#132822`, pulsing glowing box shadow `0 0 25px rgba(74,222,128,0.7)`, spinning `Loader2` icon, badge `"PROCESSING"`. | Microservice actively executing unzipping, hashing, or transforming on its isolated thread. |
| **`ERROR` (Faulted)** | **Alert Red** `#EF4444`, stroke-width `3.5px`, dashed `6 6`, drop shadow `0 0 8px #ef4444`. Status badge: `"INTERRUPTED"`. | **Alert Red** border `#EF4444`, dark crimson surface `#2A1318`, pulsing glow `0 0 30px rgba(239,68,68,0.8)`, alert icon `AlertTriangle`, badge `"FAILED"`. | Simulated fault injection triggered or worker timeout trapped. |

---

## 5. Mathematical SVG Bézier Curve Implementation

Every connector line must be computed using smooth horizontal S-curve tangents:
```typescript
const y1 = (line.sourceY / 100) * 400;
const y2 = (line.targetY / 100) * 400;
const cp1x = 100 * 0.45;
const cp2x = 100 * 0.55;
const pathD = `M 0 ${y1} C ${cp1x} ${y1}, ${cp2x} ${y2}, 100 ${y2}`;
```

Each connector group must render:
1. A thick dark underlying background trace (`stroke="#1E293B"`, `strokeWidth={strokeWidth + 2}`) for visual depth.
2. The dynamic foreground stroke (`#475569`, `#3B82F6`, or `#EF4444`).
3. When `state === 'active'`, an SVG particle at the curve center:
```tsx
<circle cx={50} cy={(y1 + y2) / 2} r={3.5} fill="#93C5FD" className="animate-pulse" />
<circle cx={50} cy={(y1 + y2) / 2} r={2} fill="#3B82F6" />
```

---

## 6. Real-Time WebSocket Streaming & Protocol

The application establishes a persistent connection to `ws://localhost:5050` with automated exponential reconnect logic.

### Telemetry TypeScript Definitions:
```typescript
export type NodeStatus = 'idle' | 'processing' | 'completed' | 'error' | 'offline';
export type ConnectorState = 'idle' | 'active' | 'error';

export interface TelemetryMessage {
  type: 
    | 'NODE_STATUS_CHANGE'
    | 'CONNECTOR_STATUS_CHANGE'
    | 'CONSOLE_LOG'
    | 'HEARTBEAT_BATCH'
    | 'JOB_COMPLETED'
    | 'JOB_FAILED'
    | 'RESET_STATE';
  timestamp: number;
  data: any;
}

export interface WorkerHeartbeat {
  nodeId: string;
  name: string;
  port: number;
  status: NodeStatus;
  memoryMb: number;
  uptimeSeconds: number;
  activeJobId?: string | null;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM' | 'CLIENT';
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface PackagedResult {
  jobId: string;
  outputFileName: string;
  originalSizeBytes: number;
  outputSizeBytes: number;
  compressionRatioPercent: number;
  filesProcessedCount: number;
  elapsedMs: number;
  downloadUrl: string;
  completedAt: number;
}
```

---

## 7. Component Architecture & UI Layout Grid

Structure the application into clean, modular components inside `src/frontend/components/`:

### 1. `ClusterStatusHeader.tsx`
- Left side: System network icon, title "Distributed Pipeline Visualizer", pill badge "PD-101 Midterms to Finals", subtitle "2-Layer System Architecture • Isolated Microservices & Real-time Flow Telemetry".
- Right side: Status pills for Hub (`:5050`), Worker 1 (`:5051`), Worker 2 (`:5052`), Worker 3 (`:5053`), each with real-time green/red online dots and live memory / status, followed by an overall cluster health indicator ("Cluster Healthy (3/3 Nodes)").

### 2. `ControlBar.tsx`
- File controls: "Upload ZIP File" button (triggers hidden file input), "Generate Sample 10MB ZIP" quick button, and selected file chip showing filename and size.
- Defense controls:
  - Processing speed slider (`0.5x` to `3.0x`) with live multiplier display.
  - "Inject Failure (Test Red)" toggle button: when clicked, arms fault injection at Layer 2 (turns button red with bouncing alert icon).
  - Primary "START PIPELINE" gradient CTA button (disabled while running).
  - Reset button with rotate icon.

### 3. `PipelineCanvas.tsx`
- Card container with dark navy surface (`#0D1424`), border `slate-800/80`, rounded-2xl, shadow-2xl.
- Legend Header: Title with pulsing blue indicator, and 4 status chips (Blue: Passing Line, Grey: Idle Line, Light Green: Layer Processing, Red: Fault / Interrupted).
- Main Flowchart: Horizontal flex container with min-width `1240px`, rendering Layer 0 (1 node) $\rightarrow$ 1-to-2 Mesh $\rightarrow$ Layer 1 (2 nodes) $\rightarrow$ 2x3 Cross Mesh $\rightarrow$ Layer 2 (3 nodes) $\rightarrow$ 3-to-1 Mesh $\rightarrow$ Layer 3 (1 node).

### 4. `OutputCard.tsx` (Rendered upon job completion)
- Glowing emerald gradient banner (`border-emerald-500/50`, shadow `[0_0_25px_rgba(34,197,94,0.15)]`).
- Header: "JOB COMPLETED SUCCESSFULLY" with truncated Job ID and output filename.
- Metric cards: Original Size (MB), Output Bundle (MB), Entities count, Total Time (e.g. `4.12s`).
- Action: "Download Processed ZIP" download button pointing to `http://localhost:5050/api/download/:jobId`.

### 5. `TelemetryConsole.tsx` (Bottom Left, 2/3 width)
- Dark terminal background (`#090D16`), height `280px`.
- Header: Terminal icon, "DISTRIBUTED TELEMETRY & EVENT STREAM", event count, and "Clear" button.
- Scrollable body: Monospaced log lines with timestamp, colored source badge (`ORCHESTRATOR`, `WORKER_1`, `WORKER_2`, `WORKER_3`, `SYSTEM`), level colors (error = bright red, warn = amber, success = emerald, info = slate-300), autoscrolling to the bottom as new events arrive.

### 6. `DefenseCheatsheet.tsx` (Bottom Right, 1/3 width)
- Card matching terminal background (`#090D16`).
- Header: "🛡 Technical Defense Cheatsheet (PD-101)".
- 3 FAQ accordions / callout blocks answering:
  1. *Q1: Why is this distributed?* (4 decoupled processes on separate ports `5050`-`5053` with isolated memory spaces).
  2. *Q2: How do they communicate?* (HTTP REST for payload transitions + WebSocket streaming for real-time telemetry).
  3. *Q3: How is fault tolerance shown?* (Click "Inject Failure": Connector stalls, Node 2 lights up Red, and errors stream without crashing UI).
- Footer note: "Electron Desktop App • 2-Layer Distributed Architecture".

---

## 8. CSS Keyframes & Global Animations (`pipeline.css`)

Ensure these exact CSS animations are provided:
```css
@keyframes flowDash {
  from { stroke-dashoffset: 32; }
  to { stroke-dashoffset: 0; }
}

@keyframes pulseGlowGreen {
  0%, 100% {
    box-shadow: 0 0 15px rgba(74, 222, 128, 0.5), inset 0 0 10px rgba(74, 222, 128, 0.2);
    border-color: #4ade80;
  }
  50% {
    box-shadow: 0 0 30px rgba(74, 222, 128, 0.8), inset 0 0 15px rgba(74, 222, 128, 0.4);
    border-color: #86efac;
  }
}

@keyframes pulseGlowRed {
  0%, 100% {
    box-shadow: 0 0 15px rgba(239, 68, 68, 0.5), inset 0 0 10px rgba(239, 68, 68, 0.2);
    border-color: #ef4444;
  }
  50% {
    box-shadow: 0 0 30px rgba(239, 68, 68, 0.8), inset 0 0 15px rgba(239, 68, 68, 0.4);
    border-color: #f87171;
  }
}

.anim-flow-blue {
  stroke-dasharray: 8 8;
  animation: flowDash 0.8s linear infinite;
  filter: drop-shadow(0 0 6px #3b82f6);
}

.anim-flow-red {
  stroke-dasharray: 6 6;
  filter: drop-shadow(0 0 8px #ef4444);
}

.node-processing {
  animation: pulseGlowGreen 1.8s ease-in-out infinite;
}

.node-error {
  animation: pulseGlowRed 1.5s ease-in-out infinite;
}
```

---

## 9. Deliverable Requirement
Generate the complete, clean, modular TypeScript + React 19 code files satisfying all the above criteria. Verify that there are zero broken imports, zero incomplete functions, and that every component strictly implements the 4-layer topology (1 node $\rightarrow$ 2 clones $\rightarrow$ 3 clones $\rightarrow$ 1 output node).
```
