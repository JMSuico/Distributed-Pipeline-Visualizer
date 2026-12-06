# RAR Support, Full >5,000 File Indexing, STORE-Mode Organization & Desktop Build Plan

> Date: 2026-11-24  
> Workspace: `C:\Users\provu\Desktop\Distributive System`

## Locked Root-Cause Fixes

1. **Archive Extraction Strategy (`src/backend/shared/runtime-helpers.ts`)**
   - Export shared `collectDirectoryFiles(rootDir)` and `getExecutablePath(candidates)` cleanly (zero duplication).
   - Upgrade `extractArchiveSafelyAsync(archivePath, extractDir, statSize)` using an explicit Strategy Pattern (`ArchiveExtractorStrategy`):
     - `.rar` -> `UnRAR.exe` (`x -o+ -y -idq <archive> <extractDir>\`) -> `7z.exe` (`x -y -o<extractDir> <archive>`) -> `tar -xf`
     - `.7z` -> `7z.exe` -> `tar -xf`
     - `.zip` / other -> `tar -xf` (`code === 0`) -> `7z.exe` -> PowerShell `ZipFile::ExtractToDirectory` -> `AdmZip` (`<= 50 MB`)
   - Require `code === 0` (or confirmed non-empty extraction across fallback chain) and return `false` cleanly if zero real files were extracted.
   - Support `UnRAR.exe lb` / `7z.exe` in `listArchiveEntriesSafely` for `.rar`/`.7z`.

2. **Zero File Truncation Across >5,000 Files & Fast Integrity Digest (`worker1-extract.ts`, `worker2-transform.ts`)**
   - Remove the `relativePaths.slice(0, 5000)` drop in `worker1-extract.ts`; use shared `collectDirectoryFiles(extractDir)` and fast sampled SHA-256 for files `> 1 MB` (full SHA-256 for `<= 1 MB`) so 6,461+ files (`2.61 GB–10 GB`) finish in seconds with all paths recorded.
   - Update `worker2-transform.ts` to reuse `collectDirectoryFiles(extractDir)` cleanly so any file extracted on disk is organized into category folders (and handle filename collisions deterministically without `Math.random()`).

3. **Pure Organization Without Re-Compression (`worker3-package.ts`)**
   - Set `storeOnly: true` (`zlib: { level: 0 }`) in both `SEPARATE_ZIPS` (`packageSeparateCategoryZips` + master bundle) and `SINGLE_ZIP` (`OUTPUT.zip`) so 2.6 GB–10 GB archives organize at raw disk speed without pointless re-compression.

4. **Eliminate Corrupted 52-Byte Dummy Download (`src/frontend/App.tsx`)**
   - Remove the dummy `new Blob(['PD-101 Distributed Pipeline Verified Archive Package'])` fallback in `handleDownload`.
   - Clear `currentJobId` cleanly on `handleReset` and `JOB_FAILED`.

5. **Rebuild Desktop `.exe` (`release/`)**
   - Execute `npm run dist:portable` (plus full verification checks) after all tests & builds pass.

## Exclusive Wave 2 Ownership Matrix

| Track | Role | Exclusive Files |
| :--- | :--- | :--- |
| **Wave 1** | Red TDD Engineer | `tests/rar-and-store-organization.test.ts` |
| **Wave 2 · Track A** | Extraction & Shared Walk Engineer | `src/backend/shared/runtime-helpers.ts` |
| **Wave 2 · Track B** | Worker 1 & Worker 2 Full-Set Pipeline Engineer | `src/backend/workers/worker1-extract.ts`, `src/backend/workers/worker2-transform.ts` |
| **Wave 2 · Track C** | Worker 3 STORE Packaging Engineer | `src/backend/workers/worker3-package.ts` |
| **Wave 2 · Track D** | Frontend Download Safety Engineer | `src/frontend/App.tsx` |
