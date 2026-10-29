---
name: Distributed Pipeline Visualizer HUD
colors:
  surface: '#0f131d'
  surface-dim: '#0f131d'
  surface-bright: '#353944'
  surface-container-lowest: '#0a0e18'
  surface-container-low: '#171b26'
  surface-container: '#1c1f2a'
  surface-container-high: '#262a35'
  surface-container-highest: '#313540'
  on-surface: '#dfe2f1'
  on-surface-variant: '#c2c6d6'
  inverse-surface: '#dfe2f1'
  inverse-on-surface: '#2c303b'
  outline: '#8c909f'
  outline-variant: '#424754'
  surface-tint: '#adc6ff'
  primary: '#adc6ff'
  on-primary: '#002e6a'
  primary-container: '#4d8eff'
  on-primary-container: '#00285d'
  inverse-primary: '#005ac2'
  secondary: '#4de082'
  on-secondary: '#003919'
  secondary-container: '#00b55d'
  on-secondary-container: '#003e1c'
  tertiary: '#ffb3ad'
  on-tertiary: '#68000a'
  tertiary-container: '#ff5451'
  on-tertiary-container: '#5c0008'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a42'
  on-primary-fixed-variant: '#004395'
  secondary-fixed: '#6dfe9c'
  secondary-fixed-dim: '#4de082'
  on-secondary-fixed: '#00210c'
  on-secondary-fixed-variant: '#005227'
  tertiary-fixed: '#ffdad7'
  tertiary-fixed-dim: '#ffb3ad'
  on-tertiary-fixed: '#410004'
  on-tertiary-fixed-variant: '#930013'
  background: '#0f131d'
  on-background: '#dfe2f1'
  surface-variant: '#313540'
  surface-canvas: '#0B0F19'
  surface-topbar: '#0B101D'
  surface-backdrop: '#0D1424'
  surface-terminal: '#090D16'
  surface-card: '#131C2E'
  surface-processing: '#132822'
  surface-error: '#2A1318'
  border-base: '#1E293B'
  border-muted: '#334155'
  status-idle: '#475569'
  status-completed: '#22C55E'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '800'
    lineHeight: 28px
    letterSpacing: 0.05em
  display-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '800'
    lineHeight: 24px
    letterSpacing: 0.04em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: 0.02em
  title-md:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: 0.02em
  title-sm:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0px
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 15px
    letterSpacing: 0.03em
  badge-xs:
    fontFamily: JetBrains Mono
    fontSize: 9px
    fontWeight: '700'
    lineHeight: 10px
    letterSpacing: 0.06em
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 12px
    letterSpacing: 0.08em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  margin: 1.5rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system establishes a mission-critical, cyber-physical HUD aesthetic tailored for distributed systems orchestration, high-frequency network observability, and real-time topology inspection. Designed for engineers, distributed systems researchers, and systems defense presentations, the interface merges high-density tactical command center utility with high-contrast reactive feedback.

The visual style combines **Tactical Modernism** and **Cyber-Physical HUD Telemetry**:
- **Monolithic Obsidian Canvas:** Pure low-reflectance nocturnal ground tones that eliminate visual fatigue in operations rooms and Electron desktop workspaces.
- **Luminance-Driven Hierarchy:** Surfaces remain dark and structural, allowing vibrant energetic accents (electric blue, neon green, and alert crimson) to serve purely as operational data signals and network state indicators.
- **Instrument-Grade Discipline:** Fixed-pitch telemetry indicators, precise Bézier flow meshes, and micro-metric badges communicate determinism, zero-latency throughput, and mathematical stability.

## Colors

The color architecture is built around operational telemetry states, contrasting dark multi-tier container depths against saturated energetic beams.

### Core Roles
- **Primary (`#3B82F6` Electric Blue):** Represents active in-flight transit, network packet conveyance, primary interactive commands, and focus borders.
- **Secondary (`#4ADE80` Neon Light Green):** Signals operational computation, active worker thread execution, and healthy runtime state transitions.
- **Tertiary (`#EF4444` Alert Crimson):** Dedicated to fault injection, degraded network meshes, interrupted pipeline channels, and critical crash diagnostics.
- **Neutral (`#0B0F19` Canvas Night):** The absolute foundational bedrock of the dark mode environment, anchoring all nested surfaces without blue wash or perceptual drift.

### Semantic Tiers
- **Surface Elevation Steps:** Tonal ascension moves strictly from absolute black-blue `#090D16` (recessed terminal logs) through `#0B0F19` (canvas base), `#0D1424` (pipeline frame), `#101726` (control console), to `#131C2E` (interactive node cards).
- **Transient State Tints:** Nodes transition their background surfaces when operational states flip—shifting to `#132822` during compute phases and `#2A1318` when faults are introduced.
- **Connectors:** Standby communication lines rely on `#475569` with `#1E293B` backing; active pipelines emit `#3B82F6` glows; interrupted channels flash `#EF4444`.

## Typography

The type system implements a strict tripartite role assignment tailored for mission-critical tooling:

1. **Space Grotesk (Display & Structural Anchors):** Provides geometric precision with distinct tech-forward architectural cuts. Used for view headings, DAG node identities, modal titles, and telemetry section badges. Always set with tight line height and deliberate letter-spacing.
2. **Inter (Interface & Analytical Copy):** Powers readable form fields, speed sliders, descriptive cheatsheet accordions, and dialog text. Delivers neutral clarity without drawing attention away from visual telemetry.
3. **JetBrains Mono (Data Counters, Status Badges & Logs):** Mandated for tabular numerical readouts, network port numbers (`:5050` - `:5053`), execution latencies, cryptographic hash manifests (SHA-256), and time-stamped streaming console records. Its strict monospaced alignment guarantees zero jitter during real-time millisecond updates.

## Layout & Spacing

The layout is engineered around a fluid, bounded-viewport dashboard model with a maximum content canvas bound of `1440px`.

### Rhythmic Density
- **Global Spacing Multipliers:** Multiples of `4px` (`0.25rem`) govern all layout distributions. Micro component spacing (badge insets, icon offsets) adopts `space-xs` (4px) and `space-sm` (8px). Structural padding within cards and consoles anchors at `space-md` (16px) and `space-lg` (24px).
- **DAG Flow Coordinates:** Nodes horizontally traverse four layers across a directed acyclic graph. Connector channels are assigned dedicated horizontal widths (`w-28` for 1-to-2 and 3-to-1, `w-32` for 2x3 cross-mesh) to ensure SVG Bézier curves never clip during fluid window resizing.
- **Telemetry Grid Split:** The lower diagnostic zone utilizes a 2:1 column split: columns 1–2 house the high-volume streaming terminal console (`h-[280px]`), while column 3 secures the Technical Defense reference accordion.
- **Breakpoints:**
  - **Desktop (`>= 1024px`):** Full horizontal 4-layer topology with concurrent SVG routing mesh and side-by-side terminal/cheatsheet split.
  - **Compact Desktop / Tablet (`< 1024px`):** Topology preserves horizontal scrolling bounds with sticky metadata; lower diagnostic region stacks into single-column vertical cards.

## Elevation & Depth

Visual hierarchy does not rely on traditional diffuse drop shadows. Instead, depth is conveyed through **chromatic surface stacking**, **precision wire-borders**, and **tactical photon glows**.

### Surface Stacking Architecture
- **Base Level (Canvas):** `#0B0F19` ground plane.
- **Sub-Surface Tier:** `#090D16` used strictly for console sinks and terminal outputs, giving logs an indented, phosphor-screen depth.
- **Recessed Frame Tier:** `#0D1424` delimiting the horizontal DAG workspace.
- **Control Bar Tier:** `#101726` floating interactive controls above the canvas base.
- **Foreground Node Tier:** `#131C2E` default worker card body, outlined with `#1E293B`.

### Glow & Border Semantics
- **Ghost Outlines:** Default UI boundaries utilize a razor-sharp 1px border colored at `#1E293B` or semi-transparent `rgba(51, 65, 85, 0.8)`.
- **In-Flight Transit Glow:** Active SVG curves project a focused photon radiance: `filter: drop-shadow(0 0 6px #3B82F6)`.
- **Active Processing Halo:** Worker nodes undergoing computation project an ambient outer aura: `box-shadow: 0 0 25px rgba(74, 222, 128, 0.45)` with a 2px boundary of `#4ADE80`.
- **Fault Interruption Alarm:** Fault-injected components trigger an alert state halo: `box-shadow: 0 0 30px rgba(239, 68, 68, 0.6)` paired with flashing `#EF4444` borders.

## Shapes

The geometric architecture uses `roundedness: 2` (rounded profile with `0.5rem` base, `1rem` for medium panels, and `1.5rem` for large macro boundaries) to balance tactical industrial utility with modern software ergonomics.

- **Primary Canvas Frames & Canvas Backdrop:** Styled with `rounded-2xl` (`1rem` / 16px) to enclose the 4-layer visualizer and primary system containers.
- **Node Cards & Control Panels:** Styled with `rounded-xl` (`0.75rem` - `1rem` / 12px) to frame worker stages cleanly without blunt, harsh box edges.
- **Pills, Badges & Port Tags:** Fixed with full pill contours (`rounded-full`) or micro-rounded tabs (`rounded-md` / 4px) to differentiate persistent operational telemetry from structural cards.
- **SVG Waveforms & Connectors:** Flow paths are rendered as smooth, horizontal-tangent cubic Béziers ($\mathbf{P}_1$ at 45% dx, $\mathbf{P}_2$ at 55% dx) that eliminate sharp angles while preserving deliberate directional flow.

## Components

### Buttons & Operational Actions
- **Primary CTA ("START PIPELINE"):** Electric blue background (`#3B82F6`), high-contrast white text (`Inter SemiBold`), `px-5 py-2.5`, `rounded-xl`, hover state lifting to `#60A5FA` with `0 0 15px rgba(59,130,246,0.5)`.
- **Destructive / Injection Toggle ("Inject Failure"):** Crimson boundary (`#EF4444`), semi-transparent alert background (`rgba(239,68,68,0.12)`), pulsing warning glyph, flashing active state on engagement.
- **Ghost Utility Buttons ("Reset", "Clear Logs"):** `#1E293B` boundary, transparent background, text `#94A3B8`, transitioning on hover to `#0F172A` with `#F8FAFC` foreground.

### HUD Status Pills & Badges
- **Format:** Micro capsules built with `JetBrains Mono 9px / 700 weight`, uppercase tracking `0.06em`.
- **Standby:** Text `#94A3B8`, background `rgba(71,85,105,0.2)`, border `1px solid #475569`.
- **Active Transit:** Text `#60A5FA`, background `rgba(59,130,246,0.15)`, border `1px solid #3B82F6`.
- **Processing:** Text `#4ADE80`, background `rgba(74,222,128,0.15)`, border `1px solid #4ADE80`.
- **Error / Fault:** Text `#F87171`, background `rgba(239,68,68,0.2)`, border `1px solid #EF4444`.

### DAG Pipeline Node Cards
- **Geometry:** Bounded cards (`224px` width, `135px` - `160px` height) configured with top telemetry header (Clone ID, Port), body area (Worker status, activity label), and footer (real-time metric counter / SHA checksum).
- **Interactive State Dynamics:**
  - *Standby:* Background `#131C2E`, border `#1E293B`.
  - *Processing:* Background `#132822`, border `#4ADE80`, rotating spinner icon, pulsing glow.
  - *Completed:* Background `#131C2E`, border `#22C55E`, steady check icon.
  - *Error:* Background `#2A1318`, border `#EF4444`, alert beacon icon.

### Form Inputs & Speed Sliders
- **File Upload / Payload Trigger:** Dashed or solid structural pill enclosing file size metrics (`demo-payload-10mb.zip (10.00 MB)`), `#101726` surface.
- **Speed Slider (0.5x - 3.0x):** Sleek 4px track (`#1E293B`), active progress fill (`#3B82F6`), electric blue thumb with focused halo, tabular JetBrains Mono multiplier readouts.

### Telemetry Console & Terminal
- **Surface:** Recessed `#090D16` terminal container with sticky top bar holding dynamic event counts and clear commands.
- **Log Stream:** Monospaced stream formatted with `JetBrains Mono 11px`, ISO timestamp column (`#64748B`), role badge (`ORCHESTRATOR`, `WORKER_1`, `WORKER_2`, `WORKER_3`), and message payload with automated autoscroll pin.

### Technical Defense Accordion Cards
- **Presentation:** Collapsible or pinned analytical reference cards with Space Grotesk subtitles, Inter body justifications, and micro bullet points detailing port isolation, REST/WS serialization, and state recovery guarantees.