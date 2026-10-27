# Distributed Pipeline Visualizer (PD-101)

> **Academic Course Project:** Parallel and Distributed Computing (PD-101)  
> **Topic:** Midterms to Finals Distributed Systems Application Development  
> **Platform:** Desktop Application (Electron + React 19 + Node.js)  
> **Architecture:** 2-Layer System Architecture (Frontend UI Layer + Backend Distributed Microservice Layer)

---

## 1. Project Overview

The **Distributed Pipeline Visualizer** is a functional desktop application engineered to demonstrate the real-world mechanics of distributed computing: **process isolation, pipeline parallelism, inter-process communication (REST/HTTP), real-time WebSocket telemetry, and distributed fault tolerance**.

The system takes a user-supplied file archive (e.g. an authentic 10MB ZIP file) and distributes its unpacking, auditing, transformation, and repackaging across independent microservices running on isolated network ports (`5000`, `5001`, `5002`, `5003`).

---

## 2. Color State Machine (Defense Demonstration)

| Element | State | Color | Behavior & Meaning |
| :--- | :--- | :--- | :--- |
| **Line Connector** | **Active Transit** | **Electric Blue** (`#3B82F6`) | **Pulsing dashed flow animation**: Payload is actively traveling between layers across the network. |
| **Line Connector** | **Idle / Inactive** | **Grey** (`#64748B`) | **Solid static line**: Standby mode; nothing currently in transit through this network segment. |
| **Line Connector** | **Pipeline Error** | **Red** (`#EF4444`) | **Red dashed alert line**: Downstream node failed, disconnected, or timed out. |
| **Node / Layer Box** | **Processing** | **Light Green** (`#4ADE80`) | **Pulsing neon green border & active spinner**: File payload is actively being processed on that layer. |
| **Node / Layer Box** | **Completed** | **Solid Green** (`#22C55E`) | Stage finished; payload successfully handed off to the next layer. |
| **Node / Layer Box** | **Failed / Halted** | **Alert Red** (`#EF4444`) | Processing aborted, simulated crash, or unhandled exception. |
| **Node / Layer Box** | **Idle / Standby** | **Dark Slate** (`#131C2E`) | Node is online, healthy, and listening for jobs. |

---

## 3. 2-Layer Distributed Architecture

```
Layer 1: Frontend Desktop Interface (Electron + React 19)
   │
   ├── Interactive SVG Pipeline Canvas (Blue / Grey Connectors, Light Green / Red Nodes)
   ├── Defense Controls (Speed Regulator Slider, Fault Injection Toggle, Reset)
   └── Live Telemetry Console (Streaming event logs, memory footprints, port heartbeats)
   │
   ▲ WebSocket Telemetry Broadcast (Port 5000)
   ▼ REST Job Dispatch
   │
Layer 2: Backend Distributed Engine (Node.js Microservices)
   │
   ├── [Port 5000] Orchestrator Hub & WebSocket Server
   ├── [Port 5001] Worker Node 1: Ingestion & Extraction (Unpacks ZIP, SHA-256 Checksums)
   ├── [Port 5002] Worker Node 2: Content Transformation & Analytics (Entity Parser, Merkle Root)
   └── [Port 5003] Worker Node 3: Packaging & Output Aggregator (Builds final ZIP & Defense Report)
```

---

## 4. How to Build and Run

### Prerequisites
* **Node.js** v20.0.0 or higher (`node -v`)
* **npm** v10.0.0 or higher (`npm -v`)

### Step 1: Install Dependencies
Open a terminal in the project directory (`C:\Users\provu\Desktop\Distributive System`):
```bash
npm install
```

### Step 2: Run Automated Verification Tests
Verify all 11 unit, integration, and live cluster tests:
```bash
npm test
```

### Step 3: Launch the Application (Recommended Desktop Mode)
To launch the full Electron Desktop App with all 4 backend worker processes booted automatically:
```bash
npm run build:electron
npm run electron:dev
```
*The desktop window will open automatically, boot the cluster on ports `5000`-`5003`, and connect to live telemetry.*

### Alternative: Run as Web Application in Browser
If you prefer presenting directly in Google Chrome / Edge:
```bash
# Terminal 1: Start Backend Cluster (Orchestrator + 3 Workers)
npm run start:backend

# Terminal 2: Start Vite Frontend
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 5. Live Defense Demonstration Script

When presenting to your professor and panelists, follow these 3 demonstration steps:

### Scenario 1: Normal Distributed Pipeline Execution
1. Click **"Generate Sample 10MB ZIP"** (or choose any `.zip` from your computer).
2. Set the **Speed Slider** to `1x` or `1.5x` so the panel can clearly observe each transition.
3. Click **"START PIPELINE"**.
4. **Point out to the panel:**
   * **Connector 1 turns Electric Blue** with animated moving pulses as the 10MB file is transmitted to Worker 1 (`Port 5001`).
   * **Worker 1 lights up Light Green** while extracting the archive and computing SHA-256 hashes.
   * Connector 1 returns to **Grey**, and **Connector 2 turns Blue** as the manifest travels to Worker 2 (`Port 5002`).
   * **Worker 2 lights up Light Green** while computing categories, analytics, and Merkle tree root.
   * Connector 2 returns to **Grey**, and **Connector 3 turns Blue** traveling to Worker 3 (`Port 5003`).
   * **Worker 3 lights up Light Green** while compressing the final bundle and generating the report.
   * The green **Output Card** appears with elapsed time, compression metrics, and a **"Download Processed ZIP"** button.

### Scenario 2: Distributed Fault Tolerance & Error State Demonstration
1. Click **"Inject Failure (Test Red)"** (the button will glow red: `⚠ Failure Injected at L2`).
2. Click **"START PIPELINE"**.
3. **Show the panel:**
   * Worker 1 completes normally.
   * When data arrives at Worker 2, a network drop / simulated segmentation fault occurs.
   * **Worker 2 immediately glows RED** (`NO PROGRESS / FAILED`).
   * **Connector 2 turns RED** with an alert state.
   * The live console outputs the distributed fault alert without crashing the desktop app or the rest of the cluster.
4. Click **"Reset"** to return the cluster to healthy standby.

---

## 6. Official Answers to Technical Defense Questions

Be prepared to answer these exact questions from slide 3 of the project syllabus:

#### Q1: Why is your application considered a distributed system?
> *"Our application is considered a distributed system because it does not execute as a single monolithic program. Instead, compute responsibilities are distributed across four independent, decoupled processes running on separate network ports (`5000`, `5001`, `5002`, `5003`). Each worker maintains its own isolated memory space and can be deployed on different physical computers across a local network."*

#### Q2: What components of your application are distributed?
> *"The system is divided into four distinct distributed components:*  
> *1. **Orchestrator Hub (Port 5000)**: Coordinates jobs, monitors cluster heartbeats, and broadcasts telemetry.*  
> *2. **Worker 1 - Ingestion & Extractor (Port 5001)**: Dedicated process for ZIP unpacking and SHA-256 cryptographic integrity auditing.*  
> *3. **Worker 2 - Content Transformer & Analytics (Port 5002)**: Dedicated process for entity classification, media normalization, and Merkle tree generation.*  
> *4. **Worker 3 - Packaging & Output Aggregator (Port 5003)**: Dedicated process for archive compression, performance metrics calculation, and deliverable reporting."*

#### Q3: How do these components communicate and exchange data?
> *"Components communicate using standard networking protocols:*  
> *• **HTTP REST (`POST /process`)**: For synchronous payload handoffs and structured JSON payloads between sequential stages.*  
> *• **WebSockets (`ws://localhost:5000`)**: For persistent, bi-directional real-time telemetry streaming from the backend cluster to the React UI at 60fps."*

#### Q4: How does your application demonstrate the principles of distributed systems?
> *"It demonstrates four fundamental principles:*  
> *1. **Process Isolation & Modularity**: Each stage operates in its own execution context.*  
> *2. **Pipeline Parallelism**: Tasks are broken into discrete pipeline phases capable of concurrent execution.*  
> *3. **Observability & Telemetry**: Dynamic tracking of memory, status, and latency across all nodes.*  
> *4. **Distributed Fault Tolerance**: The system detects and isolates worker failures gracefully (demonstrated via our failure injection mode), preventing cascading crashes."*

---

## 7. Multi-Computer Classroom Demonstration (Optional Advanced Bonus)

If your professor asks: *"Can this actually run across different laptops?"*  
**Yes!**
1. Connect all 3 team members' laptops to the same Wi-Fi or mobile hotspot.
2. Check your team member's IP address (e.g., `192.168.1.55`).
3. On your teammate's laptop, launch Worker 2:
   ```bash
   PORT=5002 node src/backend/workers/worker2-transform.ts
   ```
4. In your Orchestrator environment, set:
   ```bash
   WORKER2_URL=http://192.168.1.55:5002
   ```
5. When you run the pipeline, payload packets and telemetry will physically travel across the classroom Wi-Fi router to your groupmate's machine and back!
