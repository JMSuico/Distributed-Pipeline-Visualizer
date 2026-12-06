# Presentation Suite & OOXML Integrity Upgrade Plan

**Execution Framework:** `/agent-calling` 5-Stage Orchestration Pipeline  
**Date:** 2026-11-22  

## Wave Plan & Disjoint File Ownership Matrix

| Wave | Subagent Role | Owned Files (Exclusive Write) | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Wave 0** | Coordinator | `presentation/lib/types.ts`, `presentation/lib/deck-theme.ts`, plan doc | TypeScript contracts locked |
| **Wave 1** | `TDD & Unit Test Engineer` | `tests/presentation-suite-validation.test.ts` | Red TDD baseline fails on current defective decks |
| **Wave 1** | `AI Hero Visualizer` x4 (`image-generator`) | `presentation/assets/hero-*.png` (4 16:9 AI renders) | Non-empty raster PNGs visually inspected |
| **Wave 2A** | `OOXML Sanitizer Engineer` | `presentation/lib/ooxml-sanitizer.ts` | Strips phantom `slideMaster2..N`, escapes entities, checks `.rels` |
| **Wave 2B** | `PPTX Strategy Render Engineer` | `presentation/lib/slide-strategies.ts` | 8 layout strategies, zero `any`, all fonts >= 14pt, embeds PNG/JPG |
| **Wave 2C** | `Deck Content Architect` | `presentation/lib/deck-definitions.ts` | 4x16 slides, Unicode math, speaker notes, mapped images |
| **Wave 2D** | `HTML Interactive Deck Engineer` | `presentation/lib/html-deck-renderer.ts` | Single-file viewport-fitted HTML decks + updated `decks/index.html` |
| **Wave 2E** | `SVG Rasterizer & Visual Asset Engineer` | `presentation/scripts/rasterize-svgs.mjs` -> `presentation/assets/*-architecture.png` | 2000x1120 PNG diagrams rendered from SVGs |
| **Wave 3** | Coordinator + `Technical Report Editor` | `presentation/generate-all-decks.ts`, `presentation/generate-pptx.ts`, `docs/DISTRIBUTED_SYSTEMS_SHOWCASE_AND_FUTURE_RESEARCH.md` | Full rebuild + cleanup of `[Repaired].pptx` |
| **Wave 4** | `Loop Challenge & E2E Playwright Auditor` | Visual screenshots + Playwright DOM check + full Vitest + `tsc` + `audit:challenge` | 100% green binary verification |
