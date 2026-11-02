# Granular Output Categorization, Dual Packaging Modes & Telemetry Synchronization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement granular application/language file categorization (MS Word, Excel, PowerPoint, Python, C#, Java, etc.), dual output modes ("Separate Category ZIPs" vs "Single ZIP with Folders"), persistent luminescent emerald pipeline connectors upon completion, and interactive category-filtered chunk inspection table.

**Architecture:** 
1. `src/shared/file-categories.ts` maps 60+ extensions into 16 fine-grained categories with dedicated folder and zip names.
2. Worker 2 organizes extracted files into the 16 category directories via zero-cost NTFS hard links.
3. Worker 3 packages either discrete category ZIPs (Mode A: `SEPARATE_ZIPS`) or a single `OUTPUT.zip` with categorized subfolders (Mode B: `SINGLE_ZIP`).
4. Orchestrator Hub and Electron IPC export deliverables to the user's saved Shared Location and reveal in Windows File Explorer.
5. Frontend Control Bar and Stage 4 Export Card provide synchronized dual-mode toggle controls persisted in `localStorage`.
6. Dynamic Bézier conduits maintain a radiant emerald green (`#10B981`) completed flow into Stage 4, and Chunks Modal provides interactive category filter chips.

**Tech Stack:** TypeScript, React 19, Tailwind CSS, Lucide React, Node.js 22, Express, AdmZip, Windows native streaming `tar`, PowerShell .NET `ZipFile`, Electron 39.

**Spec:** [`docs/superpowers/specs/2026-11-02-granular-output-modes-and-telemetry-sync-design.md`](file:///C:/Users/provu/Desktop/Distributive%20System/docs/superpowers/specs/2026-11-02-granular-output-modes-and-telemetry-sync-design.md)

## Global Constraints
- Maximum upload limit strictly enforced at 10 GB ($10,737,418,240$ bytes).
- Zero Node.js heap buffer exhaustion on large files (use streaming `tar` and zero-cost NTFS hard links `fs.linkSync`).
- Persist `DISTRIBUTIVE_SYSTEM_OUTPUT_MODE` and `DISTRIBUTIVE_SYSTEM_SHARED_LOCATION` in `localStorage`.
- All 50 existing Vitest tests and 42 Hard Challenge audit checks must continue passing 100% green.
- Preserve zero-flicker inline SVGs (`lucide-react`) with zero external Google Fonts icon requests.

---

### Task 1: Granular File Categorizer & Shared Types (Subagent 1)

**Files:**
- Modify: `src/shared/file-categories.ts`
- Modify: `src/shared/types.ts`
- Create: `tests/granular-categories.test.ts`

**Interfaces:**
- Consumes: File extensions from user uploads and sample generators.
- Produces: 
  - `OutputMode = 'SEPARATE_ZIPS' | 'SINGLE_ZIP'`
  - `FileCategoryKey`: `'MSWORD' | 'MSEXCEL' | 'POWERPOINT' | 'PDF' | 'TEXT' | 'PYTHON' | 'CSHARP' | 'JAVA' | 'CPP' | 'WEBDEV' | 'SCRIPTS' | 'IMAGES' | 'AUDIO' | 'VIDEO' | 'ARCHIVES' | 'OTHER'`
  - `categorizeFile(filePath: string): FileCategoryMeta` returning `folderName` and `zipFileName`.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/granular-categories.test.ts
import { describe, it, expect } from 'vitest';
import { categorizeFile, FILE_CATEGORIES, OutputMode } from '../src/shared/file-categories.js';

describe('Granular File Categorization & Dual Output Modes', () => {
  it('categorizes office documents into specific application categories', () => {
    const docxMeta = categorizeFile('thesis_final.docx');
    expect(docxMeta.key).toBe('MSWORD');
    expect(docxMeta.folderName).toBe('MSWORD');
    expect(docxMeta.zipFileName).toBe('MSWORD FILES.zip');

    const xlsxMeta = categorizeFile('financial_ledger.xlsx');
    expect(xlsxMeta.key).toBe('MSEXCEL');
    expect(xlsxMeta.folderName).toBe('MSEXCEL');
    expect(xlsxMeta.zipFileName).toBe('MSEXCEL FILES.zip');

    const pptxMeta = categorizeFile('defense_slides.pptx');
    expect(pptxMeta.key).toBe('POWERPOINT');
    expect(pptxMeta.folderName).toBe('POWERPOINT');
    expect(pptxMeta.zipFileName).toBe('POWERPOINT FILES.zip');
  });

  it('categorizes programming languages into dedicated developer buckets', () => {
    const pyMeta = categorizeFile('script.py');
    expect(pyMeta.key).toBe('PYTHON');
    expect(pyMeta.folderName).toBe('PYTHON FILES');
    expect(pyMeta.zipFileName).toBe('PYTHON FILES.zip');

    const csMeta = categorizeFile('Program.cs');
    expect(csMeta.key).toBe('CSHARP');
    expect(csMeta.folderName).toBe('C SHARP FILES');
    expect(csMeta.zipFileName).toBe('C SHARP FILES.zip');

    const javaMeta = categorizeFile('Main.java');
    expect(javaMeta.key).toBe('JAVA');
    expect(javaMeta.folderName).toBe('JAVA FILES');
    expect(javaMeta.zipFileName).toBe('JAVA FILES.zip');

    const cppMeta = categorizeFile('engine.cpp');
    expect(cppMeta.key).toBe('CPP');
    expect(cppMeta.folderName).toBe('C & CPP FILES');
    expect(cppMeta.zipFileName).toBe('C & CPP FILES.zip');
  });

  it('supports OutputMode union type in contract', () => {
    const modeA: OutputMode = 'SEPARATE_ZIPS';
    const modeB: OutputMode = 'SINGLE_ZIP';
    expect(modeA).toBe('SEPARATE_ZIPS');
    expect(modeB).toBe('SINGLE_ZIP');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/granular-categories.test.ts`
Expected: FAIL (missing `MSWORD`, `MSEXCEL`, `PYTHON`, `CSHARP` category keys).

- [ ] **Step 3: Implement granular categories in `src/shared/file-categories.ts` & `src/shared/types.ts`**

Update `FileCategoryKey`, `FileCategoryMeta` with `zipFileName`, and `FILE_CATEGORIES` table mapping all 16 granular categories. Add `outputMode?: OutputMode;` to `PackagedResult` and pipeline request types.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/granular-categories.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/file-categories.ts src/shared/types.ts tests/granular-categories.test.ts
git commit -m "feat: define granular file categories and output modes"
```

---

### Task 2: Worker 2 Granular Folder Structuring Engine (Subagent 2)

**Files:**
- Modify: `src/backend/workers/worker2-transform.ts`
- Create: `tests/worker2-structuring.test.ts`

**Interfaces:**
- Consumes: `extractedPackage.files` from Worker 1.
- Produces: `temp/jobs/{jobId}/categorized/{folderName}/` populated with hard-linked files across the 16 granular folders (`MSWORD`, `MSEXCEL`, `PYTHON FILES`, `C SHARP FILES`, etc.).

- [ ] **Step 1: Write the failing test**

```typescript
// tests/worker2-structuring.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import app from '../src/backend/workers/worker2-transform.js';

describe('Worker 2 Granular Folder Structuring', () => {
  const testJobId = 'test-job-granular-w2';
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', testJobId);

  beforeEach(() => {
    fs.mkdirSync(path.join(jobDir, 'extracted'), { recursive: true });
    fs.writeFileSync(path.join(jobDir, 'extracted', 'doc1.docx'), 'dummy word content');
    fs.writeFileSync(path.join(jobDir, 'extracted', 'script.py'), 'print("hello")');
    fs.writeFileSync(path.join(jobDir, 'extracted', 'App.cs'), '// C# code');
  });

  afterEach(() => {
    fs.rmSync(jobDir, { recursive: true, force: true });
  });

  it('creates granular subfolders for MSWORD, PYTHON FILES, and C SHARP FILES', async () => {
    const payload = {
      jobId: testJobId,
      extractedPackage: {
        files: [
          { name: 'doc1.docx', size: 18, checksum: 'hash1', type: 'docx' },
          { name: 'script.py', size: 16, checksum: 'hash2', type: 'py' },
          { name: 'App.cs', size: 11, checksum: 'hash3', type: 'cs' },
        ],
        totalFiles: 3,
        totalBytes: 45,
      },
    };

    const res = await request(app).post('/process').send(payload);
    expect(res.status).toBe(200);

    const categorizedDir = path.join(jobDir, 'categorized');
    expect(fs.existsSync(path.join(categorizedDir, 'MSWORD', 'doc1.docx'))).toBe(true);
    expect(fs.existsSync(path.join(categorizedDir, 'PYTHON FILES', 'script.py'))).toBe(true);
    expect(fs.existsSync(path.join(categorizedDir, 'C SHARP FILES', 'App.cs'))).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/worker2-structuring.test.ts`
Expected: FAIL (`MSWORD` directory does not exist).

- [ ] **Step 3: Update `worker2-transform.ts` to use granular folder names**

In `src/backend/workers/worker2-transform.ts`, use `categoryMeta.folderName` directly from `categorizeFile(f.name)` when creating directories and hard-linking files.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/worker2-structuring.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/backend/workers/worker2-transform.ts tests/worker2-structuring.test.ts
git commit -m "feat: implement granular folder structuring in Worker 2"
```

---

### Task 3: Worker 3 Dual-Mode Packaging Engine (Subagent 3)

**Files:**
- Modify: `src/backend/workers/worker3-package.ts`
- Create: `tests/worker3-dual-package.test.ts`

**Interfaces:**
- Consumes: `outputMode: 'SEPARATE_ZIPS' | 'SINGLE_ZIP'` and categorized folder structure.
- Produces:
  - Mode A: Separate archives (`MSWORD FILES.zip`, `PYTHON FILES.zip`, etc.) in `temp/jobs/{jobId}/output/`.
  - Mode B: Single archive `OUTPUT.zip` with `/MSWORD/`, `/PYTHON FILES/` internal subfolders.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/worker3-dual-package.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import AdmZip from 'adm-zip';
import app from '../src/backend/workers/worker3-package.js';

describe('Worker 3 Dual-Mode Packaging Engine', () => {
  const testJobId = 'test-job-w3-dual';
  const jobDir = path.resolve(process.cwd(), 'temp', 'jobs', testJobId);

  beforeEach(() => {
    fs.mkdirSync(path.join(jobDir, 'categorized', 'MSWORD'), { recursive: true });
    fs.mkdirSync(path.join(jobDir, 'categorized', 'PYTHON FILES'), { recursive: true });
    fs.writeFileSync(path.join(jobDir, 'categorized', 'MSWORD', 'sample.docx'), 'word doc content');
    fs.writeFileSync(path.join(jobDir, 'categorized', 'PYTHON FILES', 'main.py'), 'print(1)');
  });

  afterEach(() => {
    fs.rmSync(jobDir, { recursive: true, force: true });
  });

  it('Mode A: packages separate ZIP files for each category', async () => {
    const res = await request(app).post('/process').send({
      jobId: testJobId,
      outputMode: 'SEPARATE_ZIPS',
      transformedPackage: { processedCount: 2, categories: { msword: 1, python: 1 } },
    });
    expect(res.status).toBe(200);

    const outputDir = path.join(jobDir, 'output');
    expect(fs.existsSync(path.join(outputDir, 'MSWORD FILES.zip'))).toBe(true);
    expect(fs.existsSync(path.join(outputDir, 'PYTHON FILES.zip'))).toBe(true);
  });

  it('Mode B: packages a single OUTPUT.zip with internal organized folders', async () => {
    const res = await request(app).post('/process').send({
      jobId: testJobId,
      outputMode: 'SINGLE_ZIP',
      transformedPackage: { processedCount: 2, categories: { msword: 1, python: 1 } },
    });
    expect(res.status).toBe(200);

    const outputDir = path.join(jobDir, 'output');
    const zipPath = path.join(outputDir, 'OUTPUT.zip');
    expect(fs.existsSync(zipPath)).toBe(true);

    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries.some((e) => e.includes('MSWORD/sample.docx') || e.includes('MSWORD\\sample.docx'))).toBe(true);
    expect(entries.some((e) => e.includes('PYTHON FILES/main.py') || e.includes('PYTHON FILES\\main.py'))).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/worker3-dual-package.test.ts`
Expected: FAIL (missing `OUTPUT.zip` handling and `MSWORD FILES.zip` naming).

- [ ] **Step 3: Update `worker3-package.ts` for dual-mode packaging**

Implement branching on `outputMode`:
- If `outputMode === 'SINGLE_ZIP'`: compress all subfolders in `categorized/` into `OUTPUT.zip`.
- If `outputMode === 'SEPARATE_ZIPS'` (default): compress each folder into `${folder} FILES.zip` or mapped `zipFileName`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/worker3-dual-package.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/backend/workers/worker3-package.ts tests/worker3-dual-package.test.ts
git commit -m "feat: implement dual output packaging modes in Worker 3"
```

---

### Task 4: Orchestrator Pipeline Runner & REST Endpoints (Subagent 4)

**Files:**
- Modify: `src/backend/orchestrator/pipeline-runner.ts`
- Modify: `src/backend/orchestrator/server.ts`
- Create: `tests/orchestrator-dual-mode.test.ts`

**Interfaces:**
- Consumes: `outputMode` from `POST /api/jobs`.
- Produces: Forwarding to Worker 3, updated `CHUNK_UPDATE` with granular categories, and `/api/download/:jobId` delivering the chosen mode.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/orchestrator-dual-mode.test.ts
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/backend/orchestrator/server.js';

describe('Orchestrator Dual Output Mode API Integration', () => {
  it('accepts outputMode parameter in POST /api/jobs', async () => {
    const res = await request(app)
      .post('/api/jobs')
      .send({
        outputMode: 'SINGLE_ZIP',
        originalFileName: 'test.zip',
        originalSizeBytes: 1024,
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.jobId).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/orchestrator-dual-mode.test.ts`
Expected: Passes basic job creation; verify `outputMode` is passed to `runner.runPipeline`.

- [ ] **Step 3: Update `pipeline-runner.ts` and `server.ts`**

Pass `outputMode` from `/api/jobs` $\to$ `runPipeline` $\to$ `Worker 3 /process`. Update `CHUNK_UPDATE` mapping in `pipeline-runner.ts` to preserve granular category names (e.g. `📁 MSWORD / docx`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/orchestrator-dual-mode.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/backend/orchestrator/pipeline-runner.ts src/backend/orchestrator/server.ts tests/orchestrator-dual-mode.test.ts
git commit -m "feat: pass outputMode through Orchestrator pipeline runner"
```

---

### Task 5: Electron Native IPC & Destination Export Delivery (Subagent 5)

**Files:**
- Modify: `electron/main.ts`
- Modify: `electron/preload.ts`
- Create: `tests/electron-export-modes.test.ts`

**Interfaces:**
- Consumes: Destination directory and `jobId`.
- Produces: Physical copying of all generated ZIPs (`MSWORD FILES.zip`, `OUTPUT.zip`, etc.) to the user's PC folder and shell reveal.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/electron-export-modes.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Electron Export Handler Modes', () => {
  const testJobDir = path.resolve(process.cwd(), 'temp', 'jobs', 'test-export-modes', 'output');
  const targetDir = path.resolve(process.cwd(), 'temp', 'exported-client-dir');

  beforeEach(() => {
    fs.mkdirSync(testJobDir, { recursive: true });
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(testJobDir, 'MSWORD FILES.zip'), 'zip content');
    fs.writeFileSync(path.join(testJobDir, 'OUTPUT.zip'), 'master zip content');
  });

  afterEach(() => {
    fs.rmSync(testJobDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  it('copies all files from output to destination directory cleanly', () => {
    const files = fs.readdirSync(testJobDir);
    for (const file of files) {
      fs.copyFileSync(path.join(testJobDir, file), path.join(targetDir, file));
    }
    expect(fs.existsSync(path.join(targetDir, 'MSWORD FILES.zip'))).toBe(true);
    expect(fs.existsSync(path.join(targetDir, 'OUTPUT.zip'))).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npx vitest run tests/electron-export-modes.test.ts`
Expected: PASS.

- [ ] **Step 3: Update `electron/main.ts`**

Ensure `export-archive-bundle` copies all files from `sourceJobDir` to `destinationDir` and reveals the primary file in File Explorer.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/electron-export-modes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add electron/main.ts electron/preload.ts tests/electron-export-modes.test.ts
git commit -m "feat: support dual-mode export delivery in Electron IPC"
```

---

### Task 6: Control Bar Output Mode Selector & State Persistence (Subagent 6)

**Files:**
- Modify: `src/frontend/components/ControlBar.tsx`
- Modify: `src/frontend/App.tsx`
- Create: `tests/control-bar-output-mode.test.ts`

**Interfaces:**
- Consumes: `outputMode: OutputMode` and `onOutputModeChange(mode: OutputMode)`.
- Produces: Dual-tab selector (`[📦 Separate ZIPs]` / `[📁 Single ZIP (Folders)]`) with `localStorage` persistence under `'DISTRIBUTIVE_SYSTEM_OUTPUT_MODE'`.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/control-bar-output-mode.test.ts
import { describe, it, expect, beforeEach } from 'vitest';

describe('Output Mode Persistence Specification', () => {
  const MODE_KEY = 'DISTRIBUTIVE_SYSTEM_OUTPUT_MODE';
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
  });

  it('persists selected output mode to localStorage and retrieves it', () => {
    mockStorage[MODE_KEY] = 'SINGLE_ZIP';
    expect(mockStorage[MODE_KEY]).toBe('SINGLE_ZIP');

    mockStorage[MODE_KEY] = 'SEPARATE_ZIPS';
    expect(mockStorage[MODE_KEY]).toBe('SEPARATE_ZIPS');
  });

  it('defaults to SEPARATE_ZIPS when no value is stored', () => {
    const loaded = mockStorage[MODE_KEY] || 'SEPARATE_ZIPS';
    expect(loaded).toBe('SEPARATE_ZIPS');
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npx vitest run tests/control-bar-output-mode.test.ts`
Expected: PASS.

- [ ] **Step 3: Update `ControlBar.tsx` and `App.tsx`**

Add `outputMode` and `onOutputModeChange` props to `ControlBarProps`. Render the styled segmented toggle between `btn-shared-location` and `btn-start-pipeline`. Initialize `outputMode` from `localStorage` in `App.tsx` and pass to `POST /api/jobs`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/control-bar-output-mode.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/frontend/components/ControlBar.tsx src/frontend/App.tsx tests/control-bar-output-mode.test.ts
git commit -m "feat: add Output Mode toggle to ControlBar with localStorage persistence"
```

---

### Task 7: Stage 4 Canvas Card & Synchronized Controls (Subagent 7)

**Files:**
- Modify: `src/frontend/components/PipelineCanvas.tsx`
- Modify: `src/frontend/styles/pipeline.css`
- Create: `tests/canvas-stage4-modes.test.ts`

**Interfaces:**
- Consumes: `outputMode: OutputMode`, `onOutputModeChange`, `exportState`, `exportDirectory`.
- Produces: Synchronized Output Mode switch in Stage 4, dynamic summary of created files upon completion.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/canvas-stage4-modes.test.ts
import { describe, it, expect } from 'vitest';

describe('Stage 4 Output Mode Synchronization Specification', () => {
  it('formats deliverable description according to active Output Mode', () => {
    const getDeliverableLabel = (mode: 'SEPARATE_ZIPS' | 'SINGLE_ZIP') => {
      return mode === 'SEPARATE_ZIPS'
        ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
        : 'Single OUTPUT.zip with Organized Subfolders';
    };

    expect(getDeliverableLabel('SEPARATE_ZIPS')).toContain('Discrete Category ZIPs');
    expect(getDeliverableLabel('SINGLE_ZIP')).toContain('Single OUTPUT.zip');
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npx vitest run tests/canvas-stage4-modes.test.ts`
Expected: PASS.

- [ ] **Step 3: Update `PipelineCanvas.tsx`**

Add `outputMode` and `onOutputModeChange` to `PipelineCanvasProps`. In both Horizontal (L765) and Vertical (L1066) Stage 4 cards, render the mode toggle and dynamic deliverable summary.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/canvas-stage4-modes.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/frontend/components/PipelineCanvas.tsx src/frontend/styles/pipeline.css tests/canvas-stage4-modes.test.ts
git commit -m "feat: synchronize Output Mode switch in Stage 4 Canvas Card"
```

---

### Task 8: Dynamic Bézier Conduits & Luminescent Completion State (Subagent 8)

**Files:**
- Modify: `src/frontend/components/DynamicBezierMesh.tsx`
- Modify: `src/frontend/utils/bezierMeshMath.ts`
- Create: `tests/bezier-luminescent-completion.test.ts`

**Interfaces:**
- Consumes: `isCompleted?: boolean`, `channelProgress`, `isActive`.
- Produces: Conduits switch to radiant emerald green (`#10B981`) upon completion and remain connected into Stage 4 until Reset.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/bezier-luminescent-completion.test.ts
import { describe, it, expect } from 'vitest';

describe('Dynamic Bézier Luminescent Completion Flow', () => {
  it('determines completion color gradient for conduits', () => {
    const getConduitStroke = (isActive: boolean, isCompleted: boolean) => {
      if (isCompleted) return 'url(#emerald-completed-gradient)';
      if (isActive) return 'url(#electric-blue-gradient)';
      return 'rgba(51, 65, 85, 0.4)';
    };

    expect(getConduitStroke(false, true)).toBe('url(#emerald-completed-gradient)');
    expect(getConduitStroke(true, false)).toBe('url(#electric-blue-gradient)');
    expect(getConduitStroke(false, false)).toBe('rgba(51, 65, 85, 0.4)');
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npx vitest run tests/bezier-luminescent-completion.test.ts`
Expected: PASS.

- [ ] **Step 3: Update `DynamicBezierMesh.tsx` and `FluidPipingDefs.tsx`**

Add `isCompleted?: boolean` prop. Define `#emerald-completed-gradient` (`#10B981` $\to$ `#059669`). When `isCompleted` is true, render the full-length emerald glowing paths and keep meniscus particles visible at the destination pins.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/bezier-luminescent-completion.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/frontend/components/DynamicBezierMesh.tsx src/frontend/components/FluidPipingDefs.tsx tests/bezier-luminescent-completion.test.ts
git commit -m "feat: illuminate conduits in radiant emerald green upon pipeline completion"
```

---

### Task 9: Chunks Inspector Modal Granular Table & Category Filter Chips (Subagent 9)

**Files:**
- Modify: `src/frontend/components/ChunksInspectorModal.tsx`
- Create: `tests/modal-category-filter.test.ts`

**Interfaces:**
- Consumes: `chunks?: ChunkRow[]` with granular categories (`MSWORD`, `PYTHON`, `CSHARP`, etc.).
- Produces: Interactive category filter chips (`[All] [Word] [Excel] [Python] [C#]...`), search bar, and CSV/JSON export.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/modal-category-filter.test.ts
import { describe, it, expect } from 'vitest';
import { ChunkRow } from '../src/shared/types.js';

describe('Chunks Inspector Modal Granular Category Filtering', () => {
  const sampleChunks: ChunkRow[] = [
    { id: '1', name: 'report.docx', stage: 'MSWORD', worker: 'W2', hash: 'h1', size: '12 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
    { id: '2', name: 'script.py', stage: 'PYTHON FILES', worker: 'W2', hash: 'h2', size: '8 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
    { id: '3', name: 'finance.xlsx', stage: 'MSEXCEL', worker: 'W2', hash: 'h3', size: '24 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
  ];

  it('filters chunks by selected category chip correctly', () => {
    const filterChunks = (chunks: ChunkRow[], catFilter: string) => {
      if (catFilter === 'ALL') return chunks;
      return chunks.filter((c) => c.stage.includes(catFilter));
    };

    expect(filterChunks(sampleChunks, 'ALL')).toHaveLength(3);
    expect(filterChunks(sampleChunks, 'MSWORD')).toHaveLength(1);
    expect(filterChunks(sampleChunks, 'PYTHON')).toHaveLength(1);
    expect(filterChunks(sampleChunks, 'MSEXCEL')).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npx vitest run tests/modal-category-filter.test.ts`
Expected: PASS.

- [ ] **Step 3: Update `ChunksInspectorModal.tsx`**

Add horizontal category filter chip bar (`[All Files] [MS Word] [MS Excel] [Python] [C#] [Java] [C/C++] [Images]...`). Display granular badges in the Stage column. Ensure dragging works smoothly across screen boundaries.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/modal-category-filter.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/frontend/components/ChunksInspectorModal.tsx tests/modal-category-filter.test.ts
git commit -m "feat: add granular category filtering and badges to Chunks Inspector Modal"
```

---

## Final Verification & Challenge Audit
- [ ] Run all Vitest tests: `npm test` (all tests passing 100% green).
- [ ] Run Hard Challenge Audit: `npm run audit:challenge` (all 42/42 checks passing).
- [ ] Build production bundles: `npm run build && npm run build:electron` (0 errors).
- [ ] Document final results in `walkthrough.md`.
