# 10 GB ZIP Support — Agent-Calling Execution Plan

> Date: 2026-11-24  
> Workspace: `C:\Users\provu\Desktop\Distributive System`  
> Target Ceiling: Exact `10 * 1024 * 1024 * 1024` bytes (`10,737,418,240` bytes / `10.00 GB`) across Electron Desktop & Web Browser runtimes.

---

## Verified Root-Cause Defects

1. **Browser Upload Dead-End (`ControlBar.tsx`, `App.tsx`, `server.ts`)**  
   Browser `<input type="file">` reads only the last 2 MB tail for scaling metadata and drops the `File[]` references, while `POST /api/jobs` has only `express.json({ limit: '100mb' })` and no streaming multipart disk upload route (`/api/upload`). Multi-archive selections also drop `files[1..N-1]` paths in both Electron (`selectUploadFiles`) and web inputs.
2. **ZIP64 EOCD & Large Central Directory Parsing (`file-categories.ts`, `server.ts`)**  
   `extractZipFileNames` performs a raw linear byte scan assuming 32-bit Central Directory structures, missing ZIP64 EOCD (`0x06064b50`) and ZIP64 EOCD Locator (`0x07064b50`) bounds checking, and capping reads at 2 MB when multi-GB archives can have larger Central Directories.
3. **300-Second `undici` `fetch()` & Express Timeouts (`pipeline-runner.ts`, `server.ts`, Workers 1-3)**  
   Node's default `fetch()` enforces a 300s headers/body timeout that aborts multi-minute 10 GB extractions and compressions; Express HTTP servers also use default `requestTimeout`.
4. **Synchronous Blocking `execFileSync` Freezing Heartbeats (`runtime-helpers.ts`, `worker1-extract.ts`)**  
   Synchronous `tar` / PowerShell calls block Node's event loop, starving `GET /health` heartbeats and forcing premature timeouts on 10 GB archives.
5. **Worker 3 `AdmZip` 2 GB Buffer Overflow & >30 MB Silent Exclusion (`worker3-package.ts`, `runtime-helpers.ts`)**  
   `AdmZip` loads entire ZIPs in RAM and crashes at `>= 2 GB`, while `worker3-package.ts` skips category ZIPs > 30 MB and re-opens `OUTPUT.zip` with `AdmZip` to inject reports. Streaming `archiver` (`forceZip64` / dynamic ZIP64) solves both `SEPARATE_ZIPS` and `SINGLE_ZIP` in one zero-RAM pass.
6. **Size Precision & Server-Side 10 GB Guard (`App.tsx`, `server.ts`, `worker1-extract.ts`)**  
   `parseFloat(sizeMb) * 1024 * 1024` introduces rounding drift at exact `10.00 GB`; `server.ts` and `worker1-extract.ts` lack server-side `validateZipUploadLimit` enforcement.

---

## Wave File Ownership Matrix (Zero Collisions)

| Wave | Role | Owned Files (Exclusive Write Set) |
| :--- | :--- | :--- |
| **Wave 0 (Locked)** | Principal Architect | `src/shared/types.ts`, `docs/superpowers/plans/2026-11-24-10gb-zip-support.md` |
| **Wave 1 (Red TDD)** | TDD & Unit Test Engineer | `tests/upload-limit-10gb.test.ts`, `tests/streaming-10gb-pipeline.test.ts` |
| **Wave 2 · Track A** | ZIP64 Parser & Shared Limits Specialist | `src/shared/file-categories.ts` |
| **Wave 2 · Track B** | Orchestrator Upload & Long-Timeout Architect | `src/backend/orchestrator/server.ts`, `src/backend/orchestrator/pipeline-runner.ts` |
| **Wave 2 · Track C** | Async Streaming & Extraction Engineer | `src/backend/shared/runtime-helpers.ts`, `src/backend/workers/worker1-extract.ts`, `src/backend/workers/worker2-transform.ts` |
| **Wave 2 · Track D** | Worker 3 Streaming ZIP64 Packager | `src/backend/workers/worker3-package.ts` |
| **Wave 2 · Track E** | Frontend Zero-RAM Upload & Progress Engineer | `src/frontend/components/ControlBar.tsx`, `src/frontend/App.tsx` |
| **Wave 3 / Stage 4** | Challenge & Build Verifier | Read-only audit + `npx vitest run`, `npm run build`, `npm run build:electron`, `npm run audit:challenge` |

---

## Locked Inter-Module Contracts

- `POST /api/upload`: Streaming multipart `multer.diskStorage` handler accepting field `files` (up to 20 archives), aborting early on `Content-Length > MAX_TOTAL_ZIP_SIZE_BYTES + 10MB`, validating cumulative disk size `<= 10 * 1024 * 1024 * 1024`, returning `UploadStreamResponse`.
- `POST /api/jobs`: Accepts `PipelineJobRequest` (`zipBase64`, `zipFilePath`, `zipFilePaths?: string[]`, `originalFileName`, `originalSizeBytes`, `speedMultiplier`, `injectFailure`, `outputMode`) and validates `originalSizeBytes <= MAX_TOTAL_ZIP_SIZE_BYTES`.
- `extractZipFileNames(buffer: Uint8Array): string[]` & `parseZipEndMetadata(buffer: Uint8Array, totalFileSizeBytes?: number): ZipEndMetadata`: Parses EOCD (`0x06054b50`), ZIP64 EOCD Locator (`0x07064b50`), and ZIP64 EOCD (`0x06064b50`), handling 64-bit offsets/sizes across >4 GB archives as well as partial tail slices.
- `compressDirectoryToZipAsync(...)` & `extractArchiveSafelyAsync(...)`: Non-blocking `archiver` / `spawn` helpers keeping worker `/health` event loop unblocked.
- Worker HTTP RPC via `postJsonLongRunning(...)`: Zero headers/body timeout (`timeout = 0`) over `node:http` for 10 GB worker stages.
