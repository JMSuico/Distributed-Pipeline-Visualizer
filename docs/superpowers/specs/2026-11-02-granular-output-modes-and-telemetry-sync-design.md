# Granular Output Categorization, Dual Packaging Modes & Telemetry Synchronization Design Spec

**Date:** 2026-11-02  
**System:** Distributed Pipeline Visualizer (`C:\Users\provu\Desktop\Distributive System`)  
**Scope:** Architectural Upgrade across Frontend UI, Worker 2 (Structuring), Worker 3 (Packager), Orchestrator Hub, and Electron Native Export

---

## 1. Executive Summary & Goal
The user requires two core functional capabilities:
1. **Granular File-Level Categorization**: Rather than broad macro-categories (such as generic `Digital Documents` or `Source Code`), archives must be categorized and organized by specific applications/languages: `MSWORD` (for `.docx`, `.doc`), `MSEXCEL` (for `.xlsx`, `.xls`, `.csv`), `POWERPOINT` (for `.pptx`, `.ppt`), `PYTHON` (for `.py`, `.pyw`, `.ipynb`), `C SHARP` (for `.cs`), `JAVA` (for `.java`, `.jar`), `C & CPP` (for `.c`, `.cpp`), `WEB DEV`, `PDF`, `IMAGES`, `AUDIO`, `VIDEOS`, etc.
2. **User-Selectable Output Modes**:
   - **Mode A: `SEPARATE_ZIPS` ("ORGANIZE SEPARATION ZIP FILES")**: Generates separate individual ZIP archives for each category (`MSWORD FILES.zip`, `PYTHON FILES.zip`, `C SHARP FILES.zip`, `MSEXCEL FILES.zip`, etc.) delivered directly to the user's destination folder.
   - **Mode B: `SINGLE_ZIP` ("ONE ZIP FILE BUT ORGANIZE FOLDER")**: Generates a single master `OUTPUT.zip` (or `ORGANIZED_OUTPUT.zip`) where internal folders (`/MSWORD/`, `/MSEXCEL/`, `/PYTHON FILES/`, `/C SHARP FILES/`, etc.) contain the actual files—without nested `.zip` files.
3. **Synchronized Controls**: Placed in both the Control Bar (beside "Shared Location") and Stage 4 Export Card, synchronized in real time and persisted across app sessions in `localStorage`.
4. **Persistent Luminescent Connectors & Granular Modal Table**:
   - Conduits remain illuminated in an emerald green (`#10B981`) "COMPLETED & DELIVERED" state connecting directly to Stage 4 upon completion until Reset.
   - Chunks Inspector Modal displays the granular category and provides quick-filter chips (`All`, `Word`, `Excel`, `Python`, `C#`, etc.).

---

## 2. Granular Categorization Taxonomy

Implemented in `src/shared/file-categories.ts`:

```typescript
export type FileCategoryKey =
  | 'MSWORD'
  | 'MSEXCEL'
  | 'POWERPOINT'
  | 'PDF'
  | 'TEXT'
  | 'PYTHON'
  | 'CSHARP'
  | 'JAVA'
  | 'CPP'
  | 'WEBDEV'
  | 'SCRIPTS'
  | 'IMAGES'
  | 'AUDIO'
  | 'VIDEO'
  | 'ARCHIVES'
  | 'OTHER';

export interface FileCategoryMeta {
  key: FileCategoryKey;
  label: string;
  folderName: string;
  zipFileName: string;
  color: string;
  extensions: string[];
}
```

Detailed mappings:
- `MSWORD`: `folderName: 'MSWORD'`, `zipFileName: 'MSWORD FILES.zip'`, `extensions: ['docx', 'doc', 'dotx', 'docm']`
- `MSEXCEL`: `folderName: 'MSEXCEL'`, `zipFileName: 'MSEXCEL FILES.zip'`, `extensions: ['xlsx', 'xls', 'csv', 'xlsm', 'tsv']`
- `POWERPOINT`: `folderName: 'POWERPOINT'`, `zipFileName: 'POWERPOINT FILES.zip'`, `extensions: ['pptx', 'ppt', 'ppsx', 'potx']`
- `PDF`: `folderName: 'PDF DOCUMENTS'`, `zipFileName: 'PDF DOCUMENTS.zip'`, `extensions: ['pdf']`
- `TEXT`: `folderName: 'TEXT DOCUMENTS'`, `zipFileName: 'TEXT DOCUMENTS.zip'`, `extensions: ['txt', 'rtf', 'md', 'odt', 'pages', 'log']`
- `PYTHON`: `folderName: 'PYTHON FILES'`, `zipFileName: 'PYTHON FILES.zip'`, `extensions: ['py', 'pyw', 'ipynb']`
- `CSHARP`: `folderName: 'C SHARP FILES'`, `zipFileName: 'C SHARP FILES.zip'`, `extensions: ['cs', 'csx']`
- `JAVA`: `folderName: 'JAVA FILES'`, `zipFileName: 'JAVA FILES.zip'`, `extensions: ['java', 'jar', 'class']`
- `CPP`: `folderName: 'C & CPP FILES'`, `zipFileName: 'C & CPP FILES.zip'`, `extensions: ['c', 'cpp', 'h', 'hpp', 'cc', 'cxx']`
- `WEBDEV`: `folderName: 'WEB DEV FILES'`, `zipFileName: 'WEB DEV FILES.zip'`, `extensions: ['html', 'htm', 'css', 'scss', 'js', 'jsx', 'ts', 'tsx', 'vue', 'json', 'php']`
- `SCRIPTS`: `folderName: 'SHELL SCRIPTS'`, `zipFileName: 'SHELL SCRIPTS.zip'`, `extensions: ['sh', 'bat', 'ps1', 'cmd']`
- `IMAGES`: `folderName: 'IMAGE FILES'`, `zipFileName: 'IMAGE FILES.zip'`, `extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'ico', 'bmp', 'tiff', 'heic', 'raw', 'psd']`
- `AUDIO`: `folderName: 'AUDIO FILES'`, `zipFileName: 'AUDIO FILES.zip'`, `extensions: ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a', 'wma', 'opus']`
- `VIDEO`: `folderName: 'VIDEO FILES'`, `zipFileName: 'VIDEO FILES.zip'`, `extensions: ['mp4', 'mov', 'mkv', 'avi', 'webm', 'wmv', 'flv', 'm4v']`
- `ARCHIVES`: `folderName: 'ARCHIVES'`, `zipFileName: 'ARCHIVE FILES.zip'`, `extensions: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso']`
- `OTHER`: `folderName: 'OTHER FILES'`, `zipFileName: 'OTHER FILES.zip'`, `extensions: []`

---

## 3. Distributed Microservice Architecture

```mermaid
flowchart TD
    Client["Client / Electron UI"] -->|"Selects outputMode ('SEPARATE_ZIPS' | 'SINGLE_ZIP')"| Orchestrator["Orchestrator Hub (:5050)"]
    Orchestrator -->|"Extract Archive"| Worker1["Worker 1: Extractor (:5051)"]
    Worker1 -->|"Extracted Files Manifest"| Worker2["Worker 2: Structurer (:5052)"]
    Worker2 -->|"NTFS Hard Links into 16 Category Folders"| Categorized["temp/jobs/{jobId}/categorized/"]
    Categorized --> Worker3["Worker 3: Dual Packager (:5053)"]
    Worker3 -->|"outputMode === 'SEPARATE_ZIPS'"| SeparateZips["MSWORD FILES.zip, PYTHON FILES.zip, ... in temp/jobs/{id}/output/"]
    Worker3 -->|"outputMode === 'SINGLE_ZIP'"| SingleZip["OUTPUT.zip (with /MSWORD/, /PYTHON/, ...) in temp/jobs/{id}/output/"]
    SeparateZips --> Export["Layer 4 Native PC Export -> Copied to Shared Location"]
    SingleZip --> Export
    Export --> Explorer["Show Output in Windows Explorer"]
```

### Worker 2 (`worker2-transform.ts`)
- Evaluates each extracted file against `categorizeFile(fileName)`.
- Populates `temp/jobs/{jobId}/categorized/{folderName}/` with hard links (`fs.linkSync`) so no additional disk space is consumed even for 10GB archives.
- Produces `metadataIndex` tracking populated categories and file counts.

### Worker 3 (`worker3-package.ts`)
Accepts `outputMode: 'SEPARATE_ZIPS' | 'SINGLE_ZIP'`:
1. **Mode A (`SEPARATE_ZIPS`)**:
   - For every directory in `temp/jobs/{jobId}/categorized/`:
     - Compresses folder directly to `temp/jobs/{jobId}/output/{zipFileName}` using Windows streaming `tar -a -cf` or `.NET ZipFile` fallback.
     - Adds `DISTRIBUTED-DEFENSE-REPORT.json` and `PIPELINE-SUMMARY.html` to `output/`.
2. **Mode B (`SINGLE_ZIP`)**:
   - Compresses the entire `temp/jobs/{jobId}/categorized/` directory as root folders into `temp/jobs/{jobId}/output/OUTPUT.zip` using streaming `tar -a -cf "OUTPUT.zip" -C "categorized" .`.
   - Injects `DISTRIBUTED-DEFENSE-REPORT.json` and `PIPELINE-SUMMARY.html` at the root of `OUTPUT.zip`.
3. **Artifact Download Endpoint (`/api/download/:jobId`)**:
   - In Mode A: Downloads a consolidated package containing all category ZIPs and defense report.
   - In Mode B: Directly downloads `OUTPUT.zip`.

---

## 4. UI Design & State Synchronization

### Output Mode Toggle Component
- Type:
  ```typescript
  export type OutputMode = 'SEPARATE_ZIPS' | 'SINGLE_ZIP';
  ```
- **Control Bar (`ControlBar.tsx`)**:
  - Inserted between `btn-shared-location` and `btn-start-pipeline`.
  - Toggle pill:
    - Left tab: `[📦 Separate ZIPs]`
    - Right tab: `[📁 Single ZIP (Folders)]`
  - Tooltip explaining each mode.
- **Stage 4 HUD Card (`PipelineCanvas.tsx`)**:
  - Card displays current active mode with quick toggle.
  - When finished (`READY_SHOW_OUTPUT`):
    - Shows list of created files (e.g., `4 Category ZIPs: MSWORD FILES.zip, PYTHON FILES.zip, ...` or `Single Archive: OUTPUT.zip`).
    - 1-click **"Show Output in Explorer"** button opens destination folder.

### Connector Luminescence (`DynamicBezierMesh.tsx` & `PipelineCanvas.tsx`)
- Props updated:
  ```typescript
  isCompleted?: boolean;
  ```
- When `isCompleted` is true:
  - Gradient switches to radiant emerald green: `#10B981` $\to$ `#059669`.
  - Stroke maintains full opacity with `filter="url(#neon-glow-filter)"`.
  - Leading meniscus glow particles park at target ingress pins.
  - Conduits remain lit across all stages connecting to Stage 4 until user clicks Reset.

### Chunks Inspector Modal (`ChunksInspectorModal.tsx`)
- Table columns:
  - Chunk ID
  - File Name
  - Category / Stage (e.g. `📁 MSWORD / docx`, `📁 PYTHON / py`)
  - Target Container (e.g. `MSWORD FILES.zip` or `/MSWORD/`)
  - Size & Hash
  - Processing Status
- Category Filter Bar:
  - Interactive chip pills: `[All (36)] [Word (4)] [Excel (6)] [Python (8)] [C# (5)] [Images (7)]...`
  - Real-time client-side filtering.

---

## 5. Verification Plan

### Automated Unit & Integration Tests
1. **`tests/granular-categories.test.ts`**:
   - Verifies categorization of `.docx`, `.xlsx`, `.py`, `.cs`, `.java`, `.cpp`, `.png`, `.mp3`, `.mp4`, etc. into their respective folder and zip names.
2. **`tests/dual-output-modes.test.ts`**:
   - Mode A test: Verifies Worker 3 generates separate `.zip` files for each populated category.
   - Mode B test: Verifies Worker 3 generates single `OUTPUT.zip` containing subfolders with files inside.
3. **`tests/shared-location-persistence.test.ts`**:
   - Verifies persistence of `outputMode` and `sharedLocation` in `localStorage`.
4. **`tests/hard-challenge-verify.ts`**:
   - Live cluster end-to-end execution verifying both output modes against live microservices on ports 5050–5053.

### Manual Verification
1. Boot app in Electron (`npm run electron:dev`).
2. Toggle between "Separate ZIPs" and "Single ZIP (Folders)" in the Control Bar; verify Stage 4 card updates in sync.
3. Select an archive with `.docx` and `.py` files.
4. Run pipeline in "Separate ZIPs" mode: verify destination folder receives `MSWORD FILES.zip` and `PYTHON FILES.zip`.
5. Run pipeline in "Single ZIP (Folders)" mode: verify destination folder receives `OUTPUT.zip` containing `/MSWORD/` and `/PYTHON FILES/` subfolders.
6. Verify connectors turn radiant emerald green and remain connected to Stage 4.
7. Open "Inspect Chunks / Items" modal; verify granular category chips and table labels.
