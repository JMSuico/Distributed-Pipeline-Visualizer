import React from 'react';

/**
 * Global SVG Definitions for Fluid Piping & Dynamic Bézier Connectors.
 * Provides:
 * - Linear gradients (#2563EB -> #7C3AED -> #C084FC)
 * - Fault state gradients (#EF4444 -> #F87171)
 * - High-intensity radial glow for fluid meniscus particles
 * - Dual-layer drop-shadow and Gaussian blur glow filters
 * - Conduit tube glass reflection linear gradients
 */
export const FluidPipingDefs: React.FC = () => {
  return (
    <svg
      className="absolute w-0 h-0 pointer-events-none"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden="true"
    >
      <defs>
        {/* Core Fluid Flow Linear Gradient: Electric Blue -> Deep Violet -> Neon Purple */}
        <linearGradient id="fluid-gradient-active" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="1" />
          <stop offset="50%" stopColor="#7C3AED" stopOpacity="1" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="1" />
        </linearGradient>

        {/* Horizontal Flow Variant (for standard straight-channel projections) */}
        <linearGradient id="fluid-gradient-horizontal" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="48%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>

        {/* Fault & Interruption Linear Gradient */}
        <linearGradient id="fluid-gradient-fault" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="50%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#F87171" />
        </linearGradient>

        {/* Emerald Pipeline Completion Gradient (#10B981 -> #059669 -> #047857) */}
        <linearGradient id="emerald-completed-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="45%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="fluid-gradient-completed" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="1" />
          <stop offset="50%" stopColor="#10B981" stopOpacity="1" />
          <stop offset="100%" stopColor="#059669" stopOpacity="1" />
        </linearGradient>

        {/* Outer Conduit Glass Tube Gradient (Subtle 3D cylindrical reflection) */}
        <linearGradient id="conduit-glass-track" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#334155" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#1E293B" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.9" />
        </linearGradient>

        {/* High-Energy Meniscus Particle Radial Glow */}
        <radialGradient id="fluid-meniscus-radial" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="25%" stopColor="#E0E7FF" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#A855F7" stopOpacity="0.75" />
          <stop offset="85%" stopColor="#6366F1" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
        </radialGradient>

        {/* Fault Meniscus Radial Glow */}
        <radialGradient id="fluid-fault-radial" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="35%" stopColor="#FCA5A5" stopOpacity="0.9" />
          <stop offset="70%" stopColor="#EF4444" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#B91C1C" stopOpacity="0" />
        </radialGradient>

        {/* Emerald Completed Meniscus Radial Glow */}
        <radialGradient id="fluid-completed-radial" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="30%" stopColor="#A7F3D0" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#10B981" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#047857" stopOpacity="0" />
        </radialGradient>

        {/* Emerald Glow Filter */}
        <filter id="emerald-neon-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur1" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Deep Multi-Layer Neon Glow Filter */}
        <filter id="fluid-neon-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur1" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Soft Ambient Node Contact Filter */}
        <filter id="ambient-contact-bloom" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" result="bloom" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.48   0 0 0 0 0.23   0 0 0 0 0.98   0 0 0 0.65 0"
          />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
};
