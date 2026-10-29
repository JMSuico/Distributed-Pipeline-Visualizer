---
name: Distributed Pipeline Visualizer Design System
colors:
  # Primary Backgrounds
  background-void: '#0B0F19'
  background-header: '#0D1424'
  background-console: '#090D16'
  
  # Card Surfaces & Elevation
  surface-card: '#111827'
  surface-card-elevated: '#131C2E'
  surface-border: '#1E293B'
  surface-border-subtle: '#334155'
  
  # Data Flow & Transit (Active)
  flow-active-blue: '#3B82F6'
  flow-packet-core: '#3B82F6'
  flow-packet-halo: '#60A5FA'
  flow-packet-highlight: '#93C5FD'
  flow-glow: 'rgba(59, 130, 246, 0.5)'
  
  # Node Processing State (Green)
  status-processing-border: '#4ADE80'
  status-processing-highlight: '#86EFAC'
  status-processing-surface: '#132822'
  status-processing-glow: 'rgba(74, 222, 128, 0.5)'
  
  # Node Fault / Interruption (Red)
  status-fault-border: '#EF4444'
  status-fault-highlight: '#F87171'
  status-fault-surface: '#2A1318'
  status-fault-glow: 'rgba(239, 68, 68, 0.5)'
  
  # Idle & Inactive Traces
  flow-idle-line: '#475569'
  flow-idle-badge: '#64748B'
  flow-idle-trace: '#1E293B'

typography:
  display-title:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif
    fontSize: 18px
    fontWeight: '800'
    lineHeight: '1.2'
    letterSpacing: '0.05em'
  node-title:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1.3'
    letterSpacing: '-0.01em'
  body-text:
    fontFamily: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  code-mono:
    fontFamily: "JetBrains Mono", SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace
    fontSize: 11px
    fontWeight: '500'
    lineHeight: '1.4'
  badge-mono:
    fontFamily: "JetBrains Mono", SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace
    fontSize: 9px
    fontWeight: '700'
    lineHeight: '1.0'
    letterSpacing: '0.08em'

rounded:
  sm: 0.25rem
  md: 0.5rem
  lg: 0.75rem
  xl: 0.75rem
  2xl: 1.0rem
  full: 9999px

spacing:
  container-max: 1440px
  stage-gap: 2rem
  node-width: 240px
  node-min-height: 155px
---

# Distributed Pipeline Visualizer — Design System & Color Tokens Specification

## 1. System Philosophy & Aesthetic Tone
The **Distributed Pipeline Visualizer** adopts an **Industrial Cybernetic & Observability Glassmorphism** design language.
Engineered for deep-space distributed systems, the UI emphasizes:
- **Maximum legibility** against infinite-void dark surfaces.
- **High-contrast luminescence** representing microservice execution and telemetry data streams.
- **Bi-color state semantics**: Electric Blue for frictionless transit, Emerald Green for heavy parallel compute, and Crimson Red for fault injection / pipeline stalls.

---

## 2. Color Palette & Token Hierarchy

### 2.1 Primary Void & Neutral Backgrounds
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `background-void` | `#0B0F19` | `bg-darkbg` / `bg-[#0B0F19]` | Root viewport backdrop, scrollbar track, outer canvas container |
| `background-header` | `#0D1424` / `#0b101d` | `bg-[#0b101d]` | Top persistent cluster heartbeat bar |
| `background-console` | `#090D16` | `bg-[#090d16]` | Low-reflection terminal surface for log stream telemetry |
| `surface-slate-800` | `#1E293B` | `bg-slate-800` | Muted badge fills, divider accents, scrollbar thumb |
| `surface-slate-700` | `#334155` | `bg-slate-700` | Hover states on controls and scrollbars |

### 2.2 Card Surfaces & Elevation
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `cardbg-primary` | `#111827` | `bg-slate-900` / `bg-[#111827]` | Output manifest card, status metric containers |
| `cardbg-elevated` | `#131C2E` | `bg-cardbg` / `bg-[#131c2e]` | Idle and completed `NodeBox` containers |
| `surface-controlbar`| `#101726` | `bg-[#101726]` | Pipeline trigger, slider, and fault injection control deck |
| `border-slate-800` | `#1E293B` | `border-slate-800` / `border-slate-800/80` | Card perimeter bounding ring (1px - 2px) |
| `border-slate-700` | `#334155` | `border-slate-700` | Sub-element dividers and standby badge borders |

### 2.3 Accent Active / Data Flow (Electric Blue)
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `flow-active-blue` | `#3B82F6` | `text-blue-500` / `stroke-[#3B82F6]` | Animated SVG connector strokes, primary active action buttons |
| `flow-packet-halo` | `#60A5FA` | `fill-[#60A5FA]` / `text-blue-400` | Outer pulsating packet particle (`r=4`, `animate-ping`) |
| `flow-packet-high` | `#93C5FD` | `fill-[#93C5FD]` | Core flow particle accent (`r=5`, `animate-pulse`) |
| `flow-badge-bg` | `rgba(23, 37, 84, 0.8)`| `bg-blue-950/80` | Status badge background on active connecting pipes |
| `flow-glow` | `rgba(59, 130, 246, 0.5)`| `shadow-[0_0_10px_rgba(59,130,246,0.5)]` | Neon drop-shadow bloom on active transit conduits |

### 2.4 Node Processing State (Emerald Light Green)
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `status-proc-green`| `#4ADE80` | `text-lightgreen` / `border-lightgreen` | Processing node border, live loader spinner, active heartbeats |
| `status-proc-pulse`| `#86EFAC` | `border-[#86EFAC]` | Upper keyframe glow threshold border |
| `status-proc-surf` | `#132822` | `bg-[#132822]` | Inner card background tint during active microservice execution |
| `status-proc-badge`| `#064E3B` | `bg-emerald-950` | Processing badge background pill |
| `status-proc-glow` | `rgba(74, 222, 128, 0.5)`| `shadow-[0_0_15px_rgba(74,222,128,0.5)]` | Outer breathing glow aura (`pulseGlowGreen`) |

### 2.5 Node Fault / Interruption (Crimson Red)
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `status-fault-red` | `#EF4444` | `text-alertred` / `border-alertred` | Error/timeout node border, disconnected WS indicator, stalled pipe |
| `status-fault-pulse`| `#F87171`| `border-[#f87171]` | Upper keyframe alarm threshold border |
| `status-fault-surf`| `#2A1318` | `bg-[#2a1318]` | Node card inner warning tint during simulated worker failure |
| `status-fault-badge`| `#450A0A`| `bg-red-950` | FAILED badge background pill |
| `status-fault-glow`| `rgba(239, 68, 68, 0.5)`| `shadow-[0_0_15px_rgba(239,68,68,0.5)]` | Outer alarm glow aura (`pulseGlowRed`) |

### 2.6 Idle Lines & Stalled Nodes
| Token Name | Hex / RGBA | Tailwind Utility | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| `flow-idle-line` | `#475569` | `stroke-[#475569]` | Idle SVG cubic Bézier curves (`strokeDasharray: "4 4"`) |
| `flow-idle-badge`| `#64748B` | `text-slate-400` / `border-slate-700` | Idle pipeline connector badge outline and label |
| `flow-trace-depth`| `#1E293B`| `stroke-[#1E293B]` | Background physical trace line underlying SVG connectors |

---

## 3. Typography Specification

```
Interface Sans:     Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif
Code & Metrics:     "JetBrains Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace
```

### Typographic Scale
- **Cluster Header Title:** Inter ExtraBold (800), 14px, uppercase, letter-spacing +0.05em (`text-sm font-extrabold tracking-wider uppercase`).
- **Stage Node Title:** Inter Bold (700), 12px, tracking -0.01em, leading snug (`font-bold text-slate-100 text-xs tracking-tight leading-snug`).
- **Stage Level Pill (L1/L2):** JetBrains Mono Bold (700), 11px (`font-mono text-[11px] font-bold`).
- **Port / Worker Specs:** JetBrains Mono SemiBold (600), 10px (`text-[10px] font-mono text-blue-400`).
- **Telemetry Stream Log:** JetBrains Mono Regular (400), 11px, line-height 1.6 (`font-mono text-[11px] leading-relaxed`).
- **Timestamps:** JetBrains Mono Regular (400), 10px (`text-slate-500 text-[10px] whitespace-nowrap`).
- **Status Badges:** JetBrains Mono Bold (700), 9px, uppercase, tracking +0.08em (`text-[9px] font-mono tracking-wider font-bold uppercase`).

---

## 4. Elevation, Borders & Glassmorphism

### 4.1 Corner Radii (`rounded-*`)
- `rounded-lg` (8px): Action buttons, mini icon badges (`Network`, `Cpu`, `Archive`).
- `rounded-xl` (12px): Standard `NodeBox` containers, `ControlBar`, `TelemetryConsole`.
- `rounded-2xl` (16px): Main Pipeline Canvas envelope card, Modal dialogs.
- `rounded-full` (9999px): Heartbeat pingers, connector flow status chips, traveling data packets.

### 4.2 Border Rings & Double-Depth Strokes
- **Standard Nodes:** `border-2 border-slate-800` transitioning to `border-lightgreen` or `border-alertred` on status change with 300ms cubic bezier transition.
- **Inner Accents:** Subtle `border-t border-slate-800/80` dividing metrics from body copy.
- **Interactive Focus:** `focus:outline-none focus:ring-2 focus:ring-blue-500/50`.

### 4.3 Shadows & Glow Filters
- **Container Shadow:** `shadow-lg` (`0 10px 15px -3px rgba(0, 0, 0, 0.5)`) and `shadow-2xl` (`0 25px 50px -12px rgba(0, 0, 0, 0.75)`).
- **SVG Filters:**
  ```xml
  <filter id="glow-blue" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur stdDeviation="3" result="blur" />
    <feMerge>
      <feMergeNode in="blur" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
  <filter id="glow-red" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur stdDeviation="4" result="blur" />
    <feMerge>
      <feMergeNode in="blur" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>
  ```
- **CSS Drop Shadows:**
  - Active Data Path: `filter: drop-shadow(0 0 6px #3b82f6)`
  - Stalled Fault Path: `filter: drop-shadow(0 0 8px #ef4444)`

---

## 5. Keyframe Animations

### 5.1 `flowDash` (Animated SVG Stroke Dashoffset)
Produces the optical illusion of luminous high-velocity electricity streaming down the mesh pipeline.
```css
@keyframes flowDash {
  from {
    stroke-dashoffset: 32;
  }
  to {
    stroke-dashoffset: 0;
  }
}

.anim-flow-blue {
  stroke-dasharray: 8 8;
  animation: flowDash 0.8s linear infinite;
  filter: drop-shadow(0 0 6px #3b82f6);
}
```

### 5.2 `pulseGlowGreen` (Node Processing State)
Creates an organic compute respiration effect with synchronous outer glow and inner inset diffusion.
```css
@keyframes pulseGlowGreen {
  0%, 100% {
    box-shadow: 0 0 15px rgba(74, 222, 128, 0.5), inset 0 0 10px rgba(74, 222, 128, 0.2);
    border-color: #4ade80;
  }
  50% {
    box-shadow: 0 0 30px rgba(74, 222, 128, 0.8), inset 0 0 15px rgba(74, 222, 128, 0.4);
    border-color: #86efac;
  }
}

.node-processing {
  animation: pulseGlowGreen 1.8s ease-in-out infinite;
}
```

### 5.3 `pulseGlowRed` (Node Fault & Interruption State)
Triggers an immediate high-urgency alarm vibration pulse when a worker node fails or is deliberately faulted.
```css
@keyframes pulseGlowRed {
  0%, 100% {
    box-shadow: 0 0 15px rgba(239, 68, 68, 0.5), inset 0 0 10px rgba(239, 68, 68, 0.2);
    border-color: #ef4444;
  }
  50% {
    box-shadow: 0 0 30px rgba(239, 68, 68, 0.8), inset 0 0 15px rgba(239, 68, 68, 0.4);
    border-color: #f87171;
  }
}

.node-error {
  animation: pulseGlowRed 1.5s ease-in-out infinite;
}
```

### 5.4 Packet Travel Animations
Dual-particle SVG geometry anchored to dynamic cubic Bézier midpoints:
- **Outer Particle (Energy Dispersion):** `<circle cx="50%" cy="16" r="5" fill="#93C5FD" className="animate-pulse" />`
- **Core Nucleus (High-Density Payload):** `<circle cx="50%" cy="16" r="3" fill="#3B82F6" />`
- **Vertical Drop Ping:** `<circle cx="16" cy="32" r="4" fill="#60A5FA" className="animate-ping" />`

---

## 6. Component Token Bindings Matrix

| Component | State | Background Token | Border Token | Typography Token | Animation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NodeBox** | Standby / Idle | `#131C2E` (`bg-cardbg`) | `#1E293B` (2px solid) | `text-slate-100`, `text-slate-400` | None |
| **NodeBox** | Processing | `#132822` (`bg-[#132822]`) | `#4ADE80` (2px solid) | `text-lightgreen` | `pulseGlowGreen` (1.8s) |
| **NodeBox** | Completed | `#131C2E` (`bg-cardbg`) | `#10B981` (`border-emerald-500`) | `text-emerald-400` | None |
| **NodeBox** | Error / Fault | `#2A1318` (`bg-[#2a1318]`) | `#EF4444` (2px solid) | `text-alertred` | `pulseGlowRed` (1.5s) |
| **NodeBox** | Offline | `#0F172A` (opacity 60%) | `#334155` (2px dashed) | `text-slate-500` | None |
| **MeshConnector**| Idle | Transparent | `#475569` (2px dashed) | `text-slate-400` | None |
| **MeshConnector**| Active Transit| Transparent | `#3B82F6` (3px solid + glow) | `text-blue-400` | `flowDash` (0.8s) + packet |
| **MeshConnector**| Interrupted | Transparent | `#EF4444` (3.5px dashed + red glow)| `text-red-400` | Static red glow |
| **Telemetry** | Event Stream | `#090D16` | `#1E293B` | `JetBrains Mono` 11px | Live scroll on event |
| **ControlBar** | Ready / Armed | `#101726` | `#1E293B` | `Inter` 13px + `JetBrains Mono` | Smooth hover lifts |
