# Google Stitch Design System Specification: Distributed Pipeline Visualizer HUD (`DESIGN.md`)

> **System Identity:** Distributed Pipeline Visualizer HUD — Parallel & Distributed Computing (PD-101)  
> **Aesthetic Profile:** Mission-Critical Cyber-Physical HUD / High-Performance Tactical Telemetry Console  
> **Platform Target:** Cross-Platform Electron Desktop (`v39+` / Chromium 132 / Node 22) & Standalone High-Speed Web App  
> **Engine Primitives:** React 19 + TypeScript + Tailwind CSS 3.4+ + Native SVG Bézier Dynamics + Lucide React Icons  
> **Design System ID:** `assets/distributed-pipeline-visualizer-v1`  
> **Google Stitch Theme Mode:** `DARK` | **Primary Seed Color:** `#3B82F6` | **Roundness:** `ROUND_TWELVE`  

---

## 1. Google Stitch Design System Metadata Schema

```json
{
  "displayName": "Distributed Pipeline Visualizer HUD",
  "theme": {
    "colorMode": "DARK",
    "colorVariant": "VIBRANT",
    "customColor": "#3B82F6",
    "overridePrimaryColor": "#3B82F6",
    "overrideSecondaryColor": "#4ADE80",
    "overrideTertiaryColor": "#EF4444",
    "overrideNeutralColor": "#0B0F19",
    "headlineFont": "SPACE_GROTESK",
    "bodyFont": "INTER",
    "labelFont": "JETBRAINS_MONO",
    "roundness": "ROUND_TWELVE",
    "spacing": {
      "xs": "4px",
      "sm": "8px",
      "md": "16px",
      "lg": "24px",
      "xl": "32px",
      "2xl": "48px"
    },
    "typography": {
      "display-lg": {
        "fontFamily": "Space Grotesk",
        "fontSize": "24px",
        "fontWeight": "800",
        "letterSpacing": "0.05em",
        "lineHeight": "1.2"
      },
      "title-md": {
        "fontFamily": "Space Grotesk",
        "fontSize": "16px",
        "fontWeight": "700",
        "letterSpacing": "0.02em",
        "lineHeight": "1.3"
      },
      "body-md": {
        "fontFamily": "Inter",
        "fontSize": "13px",
        "fontWeight": "400",
        "letterSpacing": "0px",
        "lineHeight": "1.5"
      },
      "code-sm": {
        "fontFamily": "JetBrains Mono",
        "fontSize": "11px",
        "fontWeight": "500",
        "letterSpacing": "0.03em",
        "lineHeight": "1.4"
      },
      "badge-xs": {
        "fontFamily": "JetBrains Mono",
        "fontSize": "9px",
        "fontWeight": "700",
        "letterSpacing": "0.06em",
        "lineHeight": "1.0"
      }
    }
  }
}
```

---

## 2. Master Color Palette Matrix

### 2.1 Base Canvas & Surface Elevation Tiers
| Tier / Token | Hex Value | Tailwind Class | Role & Application |
|---|---|---|---|
| **Canvas Night (Base)** | `#0B0F19` | `bg-darkbg` / `bg-[#0B0F19]` | Root desktop canvas background and window body |
| **Topbar Elevation** | `#0B101D` | `bg-[#0B101D]` | Top status header containing cluster heartbeat pills |
| **Control Console** | `#101726` | `bg-[#101726]` | Interactive defense controls toolbar surface |
| **Canvas Backdrop** | `#0D1424` | `bg-[#0D1424]` | 4-layer pipeline flowchart board boundary |
| **Terminal Sub-surface** | `#090D16` | `bg-[#090D16]` | Monospaced telemetry console and defense reference card |
| **Node Surface (Default)**| `#131C2E` | `bg-cardbg` / `bg-[#131C2E]` | Default worker node card background in standby mode |
| **Node Surface (Processing)**| `#132822` | `bg-[#132822]` | Active worker node background when undergoing computation |
| **Node Surface (Error)** | `#2A1318` | `bg-[#2A1318]` | Fault-injected / interrupted worker node background |

### 2.2 Functional & State Machine Color Tokens
| Status / Semantic | Hex Value | Glow Filter / Shadow | Visual Behavior |
|---|---|---|---|
| **Idle Line (Standby)** | `#475569` (Slate-600) | None (`stroke-dasharray: 4 4`) | Muted connection path with 2px stroke width |
| **Passing Line (Active)**| `#3B82F6` (Electric Blue) | `drop-shadow(0 0 6px #3B82F6)` | 3px stroke with animated `flowDash` loop & midpoint transit packet |
| **Layer Processing** | `#4ADE80` (Neon Light Green)| `box-shadow: 0 0 25px rgba(74,222,128,0.6)` | 2px glowing border, pulsing ambient halo, spinning icon |
| **Node Completed** | `#22C55E` (Emerald-500) | `border-emerald-500 shadow-sm` | Solid boundary, green verification check badge |
| **Fault / Interrupted** | `#EF4444` (Alert Red) | `box-shadow: 0 0 30px rgba(239,68,68,0.8)` | Flashing crimson boundary, warning triangle, interrupted line |
| **Hub / Port Neutral** | `#1E293B` (Slate-800) | `border border-slate-700/80` | Card dividing borders, idle pills, and background trace paths |

---

## 3. Typography & Font System

1. **Display & Section Headers:** `Space Grotesk` (Weights: `700 Bold`, `800 ExtraBold`)
   - High-tech geometric sans-serif that delivers futuristic, high-contrast title cards without feeling ornamental.
   - Tracking: `0.02em` to `0.05em`, uppercase accents.
2. **Primary User Interface:** `Inter` (Weights: `400 Regular`, `500 Medium`, `600 SemiBold`)
   - Maximum legibility at dense micro-scales across desktop monitors and embedded web frames.
   - Line height: `1.4` - `1.5`.
3. **Telemetry, Ports, Latency & Logs:** `JetBrains Mono` (Weights: `400 Regular`, `600 SemiBold`, `700 Bold`)
   - Fixed-pitch tabular numerals ensuring aligned millisecond timings, memory counters (`MB`), hash fragments (`SHA-256`), and ISO timestamps.

---

## 4. Exact 4-Layer Canvas Topology & Node Geometry

The canvas represents a horizontally orchestrated Directed Acyclic Graph (DAG) with **4 distinct structural layers** separated by dynamic SVG mesh connector channels:

```
[ L0: Source ] === (1-to-2) ===> [ L1: 2 Clones ] === (2x3 Mesh) ===> [ L2: 3 Clones ] === (3-to-1) ===> [ L3: Output ]
(Client Upload)                  (Worker 1A & 1B)                     (Worker 2A, 2B, 2C)                 (Deliverable)
```

### 4.1 Layer Breakdown
1. **Layer 0: Source (Client Upload Ingestion)**
   - Count: **1 Single Node** (`upload`)
   - Identity: `Client Upload Ingestion` (Source Payload Buffer)
   - Function: Accepts 10MB `.zip` archive payload, partitions binary stream into buffered chunks.
   - Coordinates / Dimension: Width `224px` (`w-56`), Height `160px`.
2. **Layer 1: Partition Extraction (2 Clones)**
   - Count: **2 Clone Nodes** (`worker1a`, `worker1b`)
   - Identity: `Extraction Clone 1A` & `Extraction Clone 1B`
   - Network Port: Distributed across Port `5051`
   - Function: Partitioned unzipping, SHA-256 file manifest auditing, parallel entity checksumming.
   - Coordinates / Dimension: Width `224px` (`w-56`), Height `150px` each; vertically distributed with `gap-4`.
3. **Layer 2: Content Transformation (3 Clones)**
   - Count: **3 Clone Nodes** (`worker2a`, `worker2b`, `worker2c`)
   - Identity:
     - `Analytics Clone 2A`: Media & Binary Indexing
     - `Analytics Clone 2B`: Merkle Tree Root Engine
     - `Analytics Clone 2C`: Data Ledgers & CSV Digest
   - Network Port: Distributed across Port `5052`
   - Function: Deep data synthesis, categorical taxonomy, cryptographic tree calculation.
   - Coordinates / Dimension: Width `224px` (`w-56`), Height `135px` each; vertically distributed with `gap-2`.
4. **Layer 3: Output Deliverable (Single Output)**
   - Count: **1 Single Node** (`output`)
   - Identity: `Output Deliverable` (Single Final Aggregator)
   - Network Port: Port `5053`
   - Function: Assembles validated artifacts into compressed deliverable `.zip`, generates download URI.
   - Coordinates / Dimension: Width `224px` (`w-56`), Height `160px`.

---

## 5. Mathematical SVG Mesh Connector Geometry

All inter-layer channels utilize responsive `<svg viewBox="0 0 100 400" preserveAspectRatio="none">` containers rendering cubic Bézier curves:
$$\mathbf{B}(t) = (1-t)^3 \mathbf{P}_0 + 3(1-t)^2 t \mathbf{P}_1 + 3(1-t) t^2 \mathbf{P}_2 + t^3 \mathbf{P}_3$$
Where:
- $\mathbf{P}_0 = (0, y_1)$ [Source Anchor]
- $\mathbf{P}_1 = (45, y_1)$ [Control Point 1 — horizontal tangent]
- $\mathbf{P}_2 = (55, y_2)$ [Control Point 2 — horizontal tangent]
- $\mathbf{P}_3 = (100, y_2)$ [Target Anchor]

### 5.1 Connector Routing Matrix

#### A. Channel L0 $\rightarrow$ L1 (`one-to-two`, Width `w-28`)
- Line 1: Source $(0, 50\%)$ to Target $(100, 26\%)$ — Feeds Clone 1A
- Line 2: Source $(0, 50\%)$ to Target $(100, 74\%)$ — Feeds Clone 1B

#### B. Channel L1 $\rightarrow$ L2 (`two-to-three` Full Cross-Mesh, Width `w-32`)
- **6 Concurrent Connecting Paths:**
  - Route 1: Clone 1A $(0, 26\%)$ $\rightarrow$ Clone 2A $(100, 16\%)$
  - Route 2: Clone 1A $(0, 26\%)$ $\rightarrow$ Clone 2B $(100, 50\%)$
  - Route 3: Clone 1A $(0, 26\%)$ $\rightarrow$ Clone 2C $(100, 84\%)$
  - Route 4: Clone 1B $(0, 74\%)$ $\rightarrow$ Clone 2A $(100, 16\%)$
  - Route 5: Clone 1B $(0, 74\%)$ $\rightarrow$ Clone 2B $(100, 50\%)$
  - Route 6: Clone 1B $(0, 74\%)$ $\rightarrow$ Clone 2C $(100, 84\%)$

#### C. Channel L2 $\rightarrow$ L3 (`three-to-one`, Width `w-28`)
- Route 1: Clone 2A $(0, 16\%)$ $\rightarrow$ Output $(100, 50\%)$
- Route 2: Clone 2B $(0, 50\%)$ $\rightarrow$ Output $(100, 50\%)$
- Route 3: Clone 2C $(0, 84\%)$ $\rightarrow$ Output $(100, 50\%)$

### 5.2 Dynamic Visual States on Connectors
- **Idle State:** Solid underlying trace `#1E293B` (width 4px), top stroke `#475569` (width 2px), dashed `4 4`.
- **Passing State:** Top stroke `#3B82F6` (Electric Blue, width 3px), animated `stroke-dasharray: 8 8`, infinite CSS translation `flowDash 0.8s linear infinite`, filter `drop-shadow(0 0 6px #3B82F6)`, accompanied by a traveling packet circle at $(50, (y_1+y_2)/2)$ with radius 3.5px and pulsing halo.
- **Interrupted State:** Top stroke `#EF4444` (Alert Red, width 3.5px), dashed `6 6`, filter `drop-shadow(0 0 8px #EF4444)`.

---

## 6. Component Hierarchy & Layout Specifications

```
App Shell (min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col font-sans)
├── 1. ClusterStatusHeader (bg-[#0B101D] border-b border-slate-800/80 px-6 py-3.5)
│   ├── Left: Icon + Title ("Distributed Pipeline Visualizer") + Badge ("PD-101 Midterms to Finals")
│   └── Right: Real-time Status Pills (Hub :5050, Node 1 :5051, Node 2 :5052, Node 3 :5053, Health Indicator)
├── 2. Main Content Container (max-w-[1440px] w-full mx-auto p-6 space-y-6)
│   ├── A. ControlBar (bg-[#101726] border border-slate-800 rounded-xl p-4 shadow-lg)
│   │   ├── File Actions: [Upload ZIP File] + [Generate Sample 10MB ZIP] + File Status Pill
│   │   └── Execution Tools: Speed Slider (0.5x-3.0x) + [Inject Failure] + [START PIPELINE] + [Reset]
│   ├── B. PipelineCanvas (bg-[#0D1424] border border-slate-800/80 rounded-2xl p-6 shadow-2xl)
│   │   ├── Topology Header & 4-State Visual Legend (Blue / Grey / Light Green / Red)
│   │   └── Horizontal DAG Canvas (L0: 1 Node ➔ 1-to-2 Mesh ➔ L1: 2 Nodes ➔ 2x3 Cross-Mesh ➔ L2: 3 Nodes ➔ 3-to-1 Mesh ➔ L3: 1 Node)
│   ├── C. OutputCard [Conditional] (bg-gradient-to-r from-emerald-950/40 via-cardbg to-blue-950/40 border-emerald-500/50 rounded-xl p-5)
│   │   ├── Success Badge & Output File Name
│   │   ├── Metric Chips: Original Size, Output Bundle, Processed Entities, Total Execution Time
│   │   └── Primary Action: [Download Processed ZIP]
│   └── D. Split Telemetry & Defense Section (Grid 2:1 ratio)
│       ├── Left (Col 1-2): TelemetryConsole (bg-[#090D16] border border-slate-800 rounded-xl p-4 h-[280px])
│       │   ├── Terminal Header with Event Counter & [Clear Logs] Button
│       │   └── Autoscrolling Terminal Stream with Color-Coded Badges (ORCHESTRATOR, WORKER_1, WORKER_2, WORKER_3, SYSTEM)
│       └── Right (Col 3): Technical Defense Cheatsheet Card (bg-[#090D16] border border-slate-800 rounded-xl p-4)
│           ├── Title: "Technical Defense Cheatsheet (PD-101)"
│           ├── Accordion / Callout 1: Q1 - Why is this distributed? (4 decoupled ports, isolated memory)
│           ├── Accordion / Callout 2: Q2 - How do they communicate? (HTTP REST payloads + WS telemetry)
│           ├── Accordion / Callout 3: Q3 - Fault tolerance proof (Failure injection, red state machine)
│           └── Footer: "Electron Desktop App • 2-Layer Distributed Architecture"
```

---

## 7. Interactive State Machine Specifications

| State Name | Trigger Condition | Visual Manifestation (Nodes) | Visual Manifestation (Connectors) | Telemetry Event |
|---|---|---|---|---|
| **`IDLE`** | Initial boot or post-reset | Border: `#1E293B`<br>Bg: `#131C2E`<br>Badge: `STANDBY` (slate) | Stroke: `#475569`<br>Width: 2px dashed<br>Badge: `IDLE` | `RESET_STATE`<br>`HEARTBEAT_BATCH` |
| **`ACTIVE`** (Transit) | Payload in-flight over network | Previous stage completes; target stage pending | Stroke: `#3B82F6`<br>Width: 3px neon flow<br>Packet: Pulse at midpoint<br>Badge: `PASSING` | `CONNECTOR_STATUS_CHANGE`<br>(state: `'active'`) |
| **`PROCESSING`** | Worker actively executing job | Border: `#4ADE80`<br>Bg: `#132822`<br>Badge: `PROCESSING` (neon green)<br>Glow: `pulseGlowGreen` (1.8s) | Preceding connector remains active blue or settles | `NODE_STATUS_CHANGE`<br>(status: `'processing'`) |
| **`COMPLETED`** | Layer finished successfully | Border: `#22C55E`<br>Bg: `#131C2E`<br>Badge: `COMPLETED` (emerald) | Hand-off connector ignites to next layer | `NODE_STATUS_CHANGE`<br>(status: `'completed'`) |
| **`ERROR`** | Injected fault or crashed node | Border: `#EF4444`<br>Bg: `#2A1318`<br>Badge: `FAILED` (red)<br>Glow: `pulseGlowRed` (1.5s) | Stroke: `#EF4444`<br>Width: 3.5px dashed red<br>Badge: `INTERRUPTED` | `JOB_FAILED`<br>`NODE_STATUS_CHANGE` (status: `'error'`) |

---

## 8. WebSocket Telemetry Streaming Protocol

### 8.1 Connection Endpoint
- WebSocket URL: `ws://localhost:5050`
- Reconnection Algorithm: Active polling on disconnect with 2000ms delay and auto-heartbeat synchronization.

### 8.2 JSON Event Envelope
```typescript
interface TelemetryMessage {
  type: 
    | 'NODE_STATUS_CHANGE'
    | 'CONNECTOR_STATUS_CHANGE'
    | 'PIPELINE_EVENT'
    | 'CONSOLE_LOG'
    | 'JOB_COMPLETED'
    | 'JOB_FAILED'
    | 'RESET_STATE'
    | 'HEARTBEAT_BATCH';
  timestamp: number;
  data: any;
}
```

### 8.3 Sample Payload Payloads
```json
// Node status update
{
  "type": "NODE_STATUS_CHANGE",
  "timestamp": 1729987200150,
  "data": { "nodeId": "worker2", "status": "processing" }
}

// Connector flow update
{
  "type": "CONNECTOR_STATUS_CHANGE",
  "timestamp": 1729987200155,
  "data": { "connectorId": "connector-w1-w2", "state": "active" }
}

// Log event
{
  "type": "CONSOLE_LOG",
  "timestamp": 1729987200160,
  "data": {
    "id": "log-4421",
    "timestamp": "08:40:02",
    "source": "WORKER_2",
    "level": "info",
    "message": "[Worker 2] Merkle root generated: 7f8a9e... for 48 extracted entities."
  }
}
```

---

## 9. Ready-to-Paste Google Stitch Screen Generation Prompt

Paste this prompt directly into `generate_screen_from_text` or Google Stitch UI prompt input:

```markdown
Design a high-fidelity desktop HUD interface for the "Distributed Pipeline Visualizer", a mission-critical 4-Layer Parallel and Distributed Computing system dashboard. 

The aesthetic is ultra-modern tactical cyber-physical dark mode: deep obsidian background (#0B0F19), elevation cards (#0D1424, #101726, #131C2E), vibrant electric blue (#3B82F6) for active in-flight network transit, neon light-green (#4ADE80) for active layer processing, and alert crimson (#EF4444) for fault injection and interrupted stages.

Layout Hierarchy (Top to Bottom, max-width 1440px):
1. Top Status Header (#0B101D): Displays "Distributed Pipeline Visualizer" with a "PD-101 Midterms to Finals" pill badge, and live status pills for Hub (:5050), Worker 1 (:5051), Worker 2 (:5052), Worker 3 (:5053), and a glowing cluster health indicator.
2. Control Bar (#101726): File upload button ("Upload ZIP File"), quick sample generator ("Generate Sample 10MB ZIP"), active filename pill ("demo-payload-10mb.zip (10.00 MB)"), speed slider (0.5x to 3.0x), failure injection toggle button ("Inject Failure / Test Red"), vibrant primary CTA ("START PIPELINE"), and reset button.
3. 4-Layer Pipeline Process Topology Canvas (#0D1424):
   - Top Bar: Legend displaying the 4 visual states (Blue: Passing Line, Grey: Idle Line, Light Green: Layer Processing, Red: Fault/Interrupted).
   - Layer 0: 1 single square node card ("Layer 0: Source - Client Upload Ingestion").
   - Channel 0->1: 1-to-2 SVG branching Bézier curves with status pill "Pass to L1".
   - Layer 1: 2 clone square cards ("Extraction Clone 1A" and "Extraction Clone 1B", Port 5051).
   - Channel 1->2: Full 2x3 Cross-Mesh (6 overlapping animated Bézier curves) with status pill "Cross-Mesh (2x3)".
   - Layer 2: 3 clone square cards ("Analytics Clone 2A", "Analytics Clone 2B", "Analytics Clone 2C", Port 5052).
   - Channel 2->3: 3-to-1 converging SVG Bézier curves with status pill "Converge to L3".
   - Layer 3: 1 single output square card ("Layer 3: Output Deliverable - Verified Distributed Package", Port 5053).
4. Output Card: Green glowing glassmorphism result banner showing original size, compressed bundle size, processed entity count, elapsed execution time (e.g., 4.12s), and a "Download Processed ZIP" button.
5. Bottom Split Section (2:1 ratio):
   - Left (2/3 width): Telemetry Console (#090D16) terminal window showing timestamped, color-coded logs from ORCHESTRATOR, WORKER_1, WORKER_2, and WORKER_3 with clear button.
   - Right (1/3 width): Technical Defense Cheatsheet card (#090D16) answering core course questions: Why is it distributed? How do they communicate? How is fault tolerance shown?

Typography: Space Grotesk for bold geometric headers, Inter for crisp UI controls, and JetBrains Mono for telemetry, ports, and code. All cards feature subtle rounded-xl corners, 1px slate-800 borders, and refined glowing states.
```
