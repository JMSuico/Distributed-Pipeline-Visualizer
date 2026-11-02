# Connector Flow & Fluid Piping Animation Technical Specification
**Distributed Pipeline Visualizer (Subagent 6: Connector Flow & Fluid Piping Animation Engineer)**

---

## 1. Executive Summary & Architectural Overview

This document specifies the technical architecture, mathematical formulations, SVG pipeline, and CSS keyframe animation systems for dynamic inter-layer connectors in the Distributed Pipeline Visualizer.

The system transitions the visualizer from static SVG paths to a **liquid progress / fluid piping hydrodynamic model**, featuring:
1. **Dynamic Multi-Point Bézier Mesh Generation**: Algorithmic generation of cubic Bézier cross-meshes for arbitrary layer scalings ($N \times M$), seamlessly handling:
   - Layer 0 ($1\text{ node}$) $\to$ Layer 1 ($3 \text{ to } 6\text{ clones}$)
   - Layer 1 ($3 \text{ to } 6\text{ clones}$) $\to$ Layer 2 ($4 \text{ to } 8\text{ clones}$) (Dynamic $N \times M$ cross-mesh)
   - Layer 2 ($4 \text{ to } 8\text{ clones}$) $\to$ Layer 3 ($5 \text{ to } 10\text{ clones}$) (Dynamic $N \times M$ cross-mesh)
   - Layer 3 ($5 \text{ to } 10\text{ clones}$) $\to$ Layer 4 ($1\text{ output node}$) ($N \to 1$ convergence)
2. **Fluid Piping & Liquid Loading Animations**: Mathematical mapping of execution progress percentage to SVG `strokeDashoffset`, utilizing three-stop linear gradients (`#2563EB` $\to$ `#7C3AED` $\to$ `#C084FC`), fluid turbulence ripples, and leading meniscus wavefront glow particles.
3. **Centered Percentage Pill HUD**: Geometric centroid calculation placing live tabular percentage indicators (`38%`, `74%`, `100%`) with micro-radial completion rings directly on each channel.
4. **UI Transition Glow & Layer Startup**: Spatial ingress ignition waves ($P \ge 85\%$) activating target layer cards with high-luminous chromatic bloom.
5. **Completion Checkmark SVG Animation**: Crisp SVG checkmarks with spring/bounce CSS keyframes and radial shockwave rings.
6. **Real-time Modal Location Synchronization**: Live tracking in the Chunks Inspector modal, marking exact pipeline locations and in-transit progress.

---

## 2. Dynamic Multi-Point Bézier Mesh Generator

### 2.1 Coordinate Distribution & Anchor Computation
For a source layer with $N$ nodes and a target layer with $M$ nodes within a channel bounding box of width $W$ and height $H$, the vertical anchor points are distributed symmetrically:

$$\text{Source Anchors } S_i = \left(0, \ y_{s, i}\right), \quad i \in \{0, \dots, N-1\}$$
$$\text{Target Anchors } T_j = \left(W, \ y_{t, j}\right), \quad j \in \{0, \dots, M-1\}$$

Where for $K$ nodes with vertical padding $p$:
$$y_k = \begin{cases} 
\frac{H}{2} & \text{if } K = 1 \\ 
p + k \cdot \frac{H - 2p}{K - 1} & \text{if } K > 1 
\end{cases}$$

### 2.2 Cubic Bézier Formulation & Tangency Controls
Every pair $(S_i, T_j)$ is connected by a cubic Bézier curve $B_{i, j}(t)$:

$$B(t) = (1-t)^3 S_i + 3(1-t)^2 t P_{1, i, j} + 3(1-t) t^2 P_{2, i, j} + t^3 T_j, \quad t \in [0, 1]$$

To guarantee strict horizontal tangency exiting the source node output port and entering the target node input port:
$$P_{1, i, j} = \left(W \cdot \kappa, \ y_{s, i}\right)$$
$$P_{2, i, j} = \left(W \cdot (1 - \kappa), \ y_{t, j}\right)$$

Where $\kappa = 0.5$ provides optimal curvature tension without unnatural kinks or inflection loopings.

### 2.3 Arc Length Numerical Integration
Exact physical length $L_{i, j}$ is computed via 16-step numerical integration for precise `strokeDashoffset` calibration:

$$L = \int_0^1 \|B'(t)\| \, dt \approx \sum_{k=1}^{16} \|B\left(\frac{k}{16}\right) - B\left(\frac{k-1}{16}\right)\|$$

---

## 3. Hydrodynamic Fluid Piping & Liquid Fill System

### 3.1 Quad-Strata Visual Conduit Architecture
Each channel curve is rendered using 4 coordinated visual layers:

```
[Strata 1: Glass Conduit Track]     stroke="url(#conduit-glass-track)" strokeWidth=5.6px opacity=0.7
         │
[Strata 2: Idle Breadcrumb Mesh]    stroke="#334155" strokeWidth=2.4px strokeDasharray="3 4" opacity=0.4
         │
[Strata 3: Fluid Liquid Core]       stroke="url(#fluid-gradient-active)" strokeWidth=2.4px
                                    strokeDasharray=L strokeDashoffset=L*(1 - P/100)
                                    filter="url(#fluid-neon-glow)"
         │
[Strata 4: Wave Turbulence]         stroke="#FFFFFF" opacity=0.4 strokeDasharray="8 16"
                                    animation="fluidTurbulence 1.1s linear infinite"
```

### 3.2 Dynamic Linear & Radial Gradients
1. **Core Active Fluid**:
   - `0%`: `#2563EB` (Royal Blue)
   - `50%`: `#7C3AED` (Deep Violet)
   - `100%`: `#C084FC` (Neon Fuchsia)
2. **Fault Disruption State**:
   - `0%`: `#DC2626` (Crimson)
   - `50%`: `#EF4444` (Vibrant Red)
   - `100%`: `#F87171` (Light Coral)
3. **Leading Meniscus Particle Flare**:
   - Multi-stage radial gradient (`#FFFFFF` $\to$ `#E0E7FF` $\to$ `#A855F7` $\to$ `#2563EB`) positioned at $B(P / 100)$ along the curve.

### 3.3 Stroke Dashoffset Fluid Calibration
$$\text{offset}(P, L) = L \cdot \left(1 - \frac{\text{clamp}(P, 0, 100)}{100}\right)$$
- $P = 0\% \implies \text{offset} = L$ (Pipe completely empty)
- $P = 38\% \implies \text{offset} = 0.62 \cdot L$ (Liquid column filling)
- $P = 74\% \implies \text{offset} = 0.26 \cdot L$ (Liquid column advancing)
- $P = 100\% \implies \text{offset} = 0$ (Pipe completely filled with steady luminescence)

---

## 4. Centered Percentage Pill HUD

Positioned at the geometric centroid $(\bar{x}, \bar{y})$ of the channel mesh:
$$\bar{x} = \frac{1}{|M|} \sum_{p \in M} p_{\text{midpoint}}.x, \quad \bar{y} = \frac{1}{|M|} \sum_{p \in M} p_{\text{midpoint}}.y$$

### Pill Component Specification
- **Container**: `px-2.5 py-1 rounded-full bg-[#090D16]/95 backdrop-blur-md border border-indigo-500/40 shadow-[0_0_15px_rgba(99,102,241,0.25)]`
- **Micro Radial Gauge**: Circular SVG track with animated `strokeDashoffset` indicating completion angle $\theta = 360^\circ \cdot (P / 100)$.
- **Typography**: Tabular figures in `Geist Mono` displaying exact percentage (`38%`, `74%`, `100%`).
- **Telemetry Tag**: "PASS TO L1", "CROSS-MESH (2x3)", "CONVERGE TO L3", or "FAULT (STALLED @ 62%)".

---

## 5. UI Transition Glow & Layer Startup Engine

### 5.1 Ingress Contact Shockwave
When fluid progress on Channel $K \to K+1$ reaches $P \ge 85\%$:
- Circular neon SVG rings expand at the target node ingress coordinates $(W, y_{t, j})$ with `animate-ping` opacity fading.
- Core ingress bullet emits high-frequency blur bloom (`filter="url(#fluid-neon-glow)"`).

### 5.2 Layer Startup Glow Keyframes
```css
@keyframes layerIgnitionPulse {
  0%   { box-shadow: 0 0 0 0 rgba(99,102,241,0); border-color: #334155; }
  40%  { box-shadow: 0 0 30px 4px rgba(124,58,237,0.6), inset 0 0 15px rgba(99,102,241,0.4); border-color: #a855f7; }
  70%  { box-shadow: 0 0 20px 2px rgba(99,102,241,0.45), inset 0 0 10px rgba(124,58,237,0.25); border-color: #6366f1; }
  100% { box-shadow: 0 0 16px 2px rgba(99,102,241,0.35), inset 0 0 8px rgba(99,102,241,0.15); border-color: #818cf8; }
}
```

---

## 6. Animated Completion Checkmark

Once a layer successfully terminates its processing batch, an animated SVG checkmark renders with spring physics:

### 6.1 Path Definition
```svg
<svg viewBox="0 0 24 24" class="anim-checkmark-badge">
  <circle cx="12" cy="12" r="10" class="fill-emerald-950/80 stroke-emerald-500" stroke-width="1.8"/>
  <path d="M 7 12.5 L 10.5 16 L 17 8.5" stroke="#34D399" stroke-width="2.4" class="anim-checkmark-check"/>
</svg>
```

### 6.2 Keyframe Dynamics
```css
@keyframes checkmarkBadgeSpring {
  0%   { transform: scale(0); opacity: 0; }
  50%  { transform: scale(1.3); opacity: 1; }
  75%  { transform: scale(0.9); }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes checkmarkStrokeDraw {
  0%   { stroke-dashoffset: 24; }
  100% { stroke-dashoffset: 0; }
}
```

---

## 7. Real-Time Modal Location State Synchronization

The `ChunksInspectorModal` component synchronizes with the live fluid pipeline state:

| Pipeline Stage | Active Channel | Chunk State in Modal | Visual Row Indicator |
| :--- | :--- | :--- | :--- |
| **Stage 0: Ingest** | — | `L0 Ingest Buffer (XX%)` | Amber Status Dot |
| **Channel 0 $\to$ 1** | Channel 01 | `CH 0->1 Transit (38% -> 100%)` | Indigo Active Ping Pulse |
| **Stage 1: Extract** | — | `L1 Extraction Core (SHA-256 OK)` | Green Neon Dot |
| **Channel 1 $\to$ 2** | Mesh 12 | `Mesh 1->2 Fluid (38% -> 100%)` | Violet Active Ping Pulse |
| **Channel 1 $\to$ 2 (Fault)** | Mesh 12 | `MESH 1->2 (FAULT ISOLATED)` | Rose Alert Badge (`ERR :5052`) |
| **Stage 2: Analytics** | — | `Worker 2 Node Process` | Green Neon Dot |
| **Channel 2 $\to$ 3** | Convergence 23 | `Converge 2->3 (38% -> 100%)` | Cyan Active Ping Pulse |
| **Stage 3: Output** | — | `Sealed Distributed Package` | Emerald Checkmark Pill |

---

## 8. Verified Code Modules

1. **`src/frontend/utils/bezierMeshMath.ts`**: Pure geometric engine computing $N \times M$ cubic Bézier paths, 16-step arc length integration, tangency controls, and centroid pill coordinates.
2. **`src/frontend/components/FluidPipingDefs.tsx`**: SVG gradient definitions (`#2563EB` $\to$ `#7C3AED` $\to$ `#C084FC`), radial meniscus flares, and multi-layer neon filters.
3. **`src/frontend/components/PercentagePill.tsx`**: Centered glassmorphic progress badge with micro-radial fill ring and tabular figures.
4. **`src/frontend/components/AnimatedCheckmark.tsx`**: Spring-scale SVG checkmark with radial shockwave ring.
5. **`src/frontend/components/DynamicBezierMesh.tsx`**: Master connector component rendering glass conduits, fluid fills, turbulence waves, and meniscus particles.
6. **`src/frontend/hooks/useChunkLocationTracker.ts`**: Real-time chunk location synchronizer for the Chunks Inspector modal.
7. **`tests/bezier-mesh-fluid.test.ts`**: 5 vitest unit tests validating Bézier math, arc length, $N \times M$ mesh generation, and `strokeDashoffset` computation.
8. **`tests/chunk-location-tracker.test.ts`**: 2 vitest unit tests validating modal chunk location transitions.
