# Distributed Pipeline Visualizer — System Architecture & Design Specification

**Course Alignment:** Parallel and Distributed Computing (PD-101)  
**Project:** Midterms to Finals Distributed Systems Application Development  
**Platform:** Desktop Application (Electron + React + Node.js)  
**Date:** 2026-10-28  

---

## 1. Executive Summary & Purpose

The **Distributed Pipeline Visualizer** is a 2-layer distributed desktop application designed to demonstrate the core principles of distributed computing: **process isolation, inter-process network communication (IPC/REST), concurrency, pipeline parallelism, and distributed fault tolerance**.

The application accepts a user-provided file package (e.g., a 10MB ZIP archive containing mixed media/documents/data) and processes it across a multi-stage distributed pipeline where each stage is hosted as an independent micro-worker process with its own network interface and port. A desktop graphical user interface displays real-time animated flow connectors and node status indicators reflecting the physical progress of the payload through the distributed system.

---

## 2. Technical Defense Alignment (PPTX Requirements)

This design directly satisfies the four mandatory defense criteria outlined in the course syllabus:

| Defense Question | Architectural Proof in this System |
| :--- | :--- |
| **1. Why is your application considered a distributed system?** | The system does not run as a monolithic program. Work is split across multiple independent, decoupled processes with independent memory spaces, running on separate network ports (`5000`, `5001`, `5002`, `5003`) that can execute locally or across different physical machines on a local network. |
| **2. What components of your application are distributed?** | The compute engine is decomposed into 4 distinct services:<br>1. **Orchestrator Hub** (`Port 5000`): Coordinates jobs and broadcasts telemetry.<br>2. **Worker 1 - Ingestion & Extraction Node** (`Port 5001`): Unpacks and audits payloads.<br>3. **Worker 2 - Processing & Transformation Node** (`Port 5002`): Analyzes and transforms content.<br>4. **Worker 3 - Packaging & Aggregation Node** (`Port 5003`): Compiles deliverables and reports. |
| **3. How do these components communicate and exchange data?** | Components communicate over standard network protocols: **HTTP/REST** for payload handoffs and structured JSON request/response bodies, and persistent **WebSockets (`ws`)** for real-time telemetry streaming to the client. |
| **4. How does your application demonstrate distributed computing principles?** | Demonstrates **pipeline parallelism**, **decoupled state**, **network latency simulation**, and **distributed fault tolerance** (graceful handling and visual reporting when a worker fails or disconnects). |

---

## 3. 2-Layer System Architecture

```mermaid
flowchart TD
    subgraph Layer1["Layer 1: Frontend Presentation & Visualization (Electron + React)"]
        UI["Electron Renderer Process (React 19 + Tailwind CSS)"]
        SVG["Interactive Flowchart Canvas (Animated Connectors & Nodes)"]
        Controls["Defense Controls (Speed Slider, Fault Injection, Reset)"]
        Console["Live Telemetry & Event Logger"]
    end

    subgraph Layer2["Layer 2: Backend Distributed Engine (Node.js Microservices)"]
        Orchestrator["Orchestrator Hub & WS Telemetry Server<br/>(Port 5000)"]
        Worker1["Node 1: Ingestion & Extraction Worker<br/>(Port 5001)"]
        Worker2["Node 2: Processing & Transformation Worker<br/>(Port 5002)"]
        Worker3["Node 3: Packaging & Output Worker<br/>(Port 5003)"]
    end

    UI <-->|WebSocket Stream / Electron IPC| Orchestrator
    Orchestrator -->|HTTP POST /api/ingest| Worker1
    Worker1 -->|HTTP POST /api/transform| Worker2
    Worker2 -->|HTTP POST /api/package| Worker3
    Worker3 -->|HTTP POST /api/complete| Orchestrator
    Worker1 -.->|Telemetry Event| Orchestrator
    Worker2 -.->|Telemetry Event| Orchestrator
    Worker3 -.->|Telemetry Event| Orchestrator
```

### 3.1 Technology Stack
* **Desktop Platform:** Electron v33+
* **Frontend UI Framework:** React 19, Vite, Tailwind CSS, Lucide React icons
* **Visualization Layer:** Native SVG dynamic connection paths with SVG stroke-dasharray animation and canvas particle effects
* **Backend Runtime:** Node.js (v20+ LTS)
* **Networking & Protocols:** Express.js (REST API endpoints), `ws` (WebSocket real-time bidirectional telemetry)
* **Archive & Data Tools:** `archiver`, `adm-zip`, cryptographic checksums (`node:crypto`)

---

## 4. UI Specification & Visual State Machine

### 4.1 Connector & Node Color State Matrix

| Element | State | Color Hex | Visual Style & Animation | Meaning in Demo |
| :--- | :--- | :--- | :--- | :--- |
| **Line Connector** | **Idle / Standby** | `#64748B` | Solid muted grey line (2px) | No payload passing through segment. |
| **Line Connector** | **Active Transit** | `#3B82F6` | **Electric Blue** with animated dashed pulses flowing in flow direction | File or intermediate payload is traveling between layers. |
| **Line Connector** | **Blocked / Error** | `#EF4444` | **Red** dashed line with warning icon | Connection timed out, dropped, or downstream node unreachable. |
| **Node / Layer Box** | **Idle / Standby** | `#1E293B` | Dark slate background with thin grey border | Worker online, healthy, waiting for work. |
| **Node / Layer Box** | **Processing** | `#4ADE80` | **Light Green** glowing neon border, pulsing status light, active spinner | File payload currently being processed by this layer. |
| **Node / Layer Box** | **Completed** | `#22C55E` | Solid emerald border with green checkmark | Stage finished; payload passed to next layer. |
| **Node / Layer Box** | **Failed / Error** | `#EF4444` | **Red** glowing border, red alert icon, error message banner | Worker node failed, crashed, or simulated error injected. |

### 4.2 Interactive Defense Controls
1. **File Upload Box:** Drag-and-drop or select any `.zip` file (with built-in 1-click sample 10MB generator).
2. **Speed Regulator Slider:** Adjust processing and network transit simulation delay (0.5x to 4.0x) so examiners can follow each stage visually.
3. **Failure Injection Toggle:** Allows injecting a simulated network failure or unhandled exception into Worker Node 2 to prove how the system detects failures, turns the node and connector **Red**, and halts gracefully.
4. **Live System Telemetry Console:** Real-time stream of node health heartbeats, memory usage, payload size, latency (ms), and step logs.
5. **Final Output Card:** Displays generated output download link, compression ratio, file count, and elapsed distributed pipeline execution time.

---

## 5. Distributed Pipeline Data Flow & Protocol

1. **Upload & Dispatch:** Electron UI sends ZIP file to Orchestrator (`POST /api/jobs`). Orchestrator assigns a unique `jobId` and initiates pipeline.
2. **Layer 1 (Ingestion & Extraction):** Orchestrator pushes payload to Worker 1 (`POST http://localhost:5001/process`). Connector 1 pulses **Blue**. Worker 1 lights up **Light Green**, extracts files, audits checksums, and counts entities.
3. **Layer 2 (Transformation & Analytics):** Worker 1 pushes extracted data package to Worker 2 (`POST http://localhost:5002/process`). Connector 2 pulses **Blue**. Worker 2 lights up **Light Green**, parses file headers, performs thumbnailing/normalization, and generates an analytical metadata ledger.
4. **Layer 3 (Packaging & Output):** Worker 2 pushes transformed artifacts to Worker 3 (`POST http://localhost:5003/process`). Connector 3 pulses **Blue**. Worker 3 lights up **Light Green**, compresses the optimized bundle, calculates final metrics, and produces the output archive.
5. **Completion:** Worker 3 notifies Orchestrator (`POST http://localhost:5000/api/complete`). Final connector pulses **Blue**, then turns **Green**. UI shows download button and summary stats.

---

## 6. Fault Tolerance & Verification Strategy

* **Heartbeat Monitoring:** Orchestrator pings each worker every 2 seconds (`GET /health`). If a worker drops, its UI indicator marks it offline.
* **Error Handling:** When an error occurs or failure is injected, the affected node sends an error packet to the Orchestrator. The node and preceding connector turn **Red**, error logs print to the console, and subsequent stages remain safely idle.
* **Automated Test Suite:** Integration tests verifying that all 4 endpoints respond, health checks return HTTP 200, end-to-end ZIP processing completes, and injected failures are accurately trapped and reported.
