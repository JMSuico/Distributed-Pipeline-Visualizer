import React, { useMemo } from 'react';
import {
  generateDynamicNxMMesh,
  calculateStrokeDashoffset,
  calculateMeshCentroid,
  BezierMeshPath,
  evaluateCubicBezier,
} from '../utils/bezierMeshMath.js';
import { PercentagePill } from './PercentagePill.js';

export interface DynamicBezierMeshProps {
  sourceCount: number;
  targetCount: number;
  width?: number;
  height?: number;
  progressPercent: number; // 0 to 100
  isActive?: boolean;
  isCompleted?: boolean;
  isFault?: boolean;
  faultSourceIndex?: number;
  faultTargetIndex?: number;
  channelLabel?: string;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
  sourceOffsets?: Array<{ x: number; y: number }>;
  targetOffsets?: Array<{ x: number; y: number }>;
}

/**
 * Dynamic Multi-Point Bézier Mesh Component with Fluid Piping & Liquid Animations.
 *
 * Implements:
 * 1. N x M Cubic Bézier dynamic generation across arbitrarily scaled layers:
 *    - Layer 0 (1) -> Layer 1 (3..6 clones)
 *    - Layer 1 (3..6) -> Layer 2 (4..8 clones)
 *    - Layer 2 (4..8) -> Layer 3 (5..10 clones)
 *    - Layer 3 (5..10) -> Layer 4 (1 output node)
 * 2. Fluid liquid piping with accurate strokeDashoffset mapping to progress percentage.
 * 3. Linear Gradient flow (#2563EB -> #7C3AED -> #C084FC) and fault interruption routing (#EF4444).
 * 4. Leading Meniscus glow particle following the parametric wavefront.
 * 5. Centered Glassmorphic Percentage Pill HUD.
 * 6. UI transition glow wave reaching the next layer ingress boundary.
 */
export const DynamicBezierMesh: React.FC<DynamicBezierMeshProps> = ({
  sourceCount,
  targetCount,
  width = 140,
  height = 360,
  progressPercent,
  isActive = false,
  isCompleted = false,
  isFault = false,
  faultSourceIndex,
  faultTargetIndex,
  channelLabel,
  className = '',
  orientation = 'horizontal',
  sourceOffsets = [],
  targetOffsets = [],
}) => {
  // Clamped progress percentage (0 - 100) or 100% on completion
  const clampedProgress = Math.max(0, Math.min(100, progressPercent));
  const effectiveProgress = isCompleted ? 100 : clampedProgress;
  const isMeshActive = isActive || isCompleted;

  // Generate the dynamic N x M Bézier mesh paths
  const meshPaths: BezierMeshPath[] = useMemo(() => {
    return generateDynamicNxMMesh(
      sourceCount,
      targetCount,
      width,
      height,
      0.5,
      32,
      orientation,
      sourceOffsets,
      targetOffsets
    );
  }, [sourceCount, targetCount, width, height, orientation, sourceOffsets, targetOffsets]);

  // Compute geometric centroid for centered percentage pill HUD
  const centroid = useMemo(() => {
    return calculateMeshCentroid(meshPaths, width, height);
  }, [meshPaths, width, height]);

  // Determine density-based stroke styling
  const totalCurves = meshPaths.length;
  const baseStrokeWidth = totalCurves > 30 ? 1.4 : totalCurves > 12 ? 1.8 : 2.4;
  const conduitStrokeWidth = baseStrokeWidth + 3.2;

  // Arrival glow threshold: triggers as fluid approaches target ingress (>= 85%) or completed
  const isTargetArriving = (isActive && clampedProgress >= 85) || isCompleted;

  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width, height }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
        fill="none"
      >
        {/* ============================================================== */}
        {/* LAYER 1: OUTER CONDUIT (Glass Pipe Infrastructure Tracks)      */}
        {/* ============================================================== */}
        <g id="conduit-tracks" opacity="0.7">
          {meshPaths.map((path) => (
            <path
              key={`conduit-${path.id}`}
              d={path.d}
              stroke="url(#conduit-glass-track)"
              strokeWidth={conduitStrokeWidth}
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </g>

        {/* ============================================================== */}
        {/* LAYER 2: IDLE BREADCRUMB GUIDES (Translucent Mesh Backbone)     */}
        {/* ============================================================== */}
        <g id="idle-traces" opacity="0.4">
          {meshPaths.map((path) => (
            <path
              key={`idle-${path.id}`}
              d={path.d}
              stroke="#334155"
              strokeWidth={baseStrokeWidth}
              strokeDasharray="3 4"
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </g>

        {/* ============================================================== */}
        {/* LAYER 3: FLUID LIQUID FILL (strokeDashoffset dynamic progress)  */}
        {/* ============================================================== */}
        {isMeshActive && (
          <g id="fluid-fills">
            {meshPaths.map((path) => {
              const isPathFault =
                isFault &&
                (faultSourceIndex === undefined || path.sourceIndex === faultSourceIndex) &&
                (faultTargetIndex === undefined || path.targetIndex === faultTargetIndex);

              const strokeColor = isPathFault
                ? 'url(#fluid-gradient-fault)'
                : isCompleted
                ? 'url(#emerald-completed-gradient)'
                : 'url(#fluid-gradient-active)';

              const strokeDashoffset = isCompleted
                ? 0
                : calculateStrokeDashoffset(clampedProgress, path.approxLength);

              return (
                <g key={`fluid-${path.id}`}>
                  {/* Glowing Underlayer Pipe Core */}
                  <path
                    d={path.d}
                    stroke={strokeColor}
                    strokeWidth={baseStrokeWidth + (isCompleted ? 1.8 : 1.2)}
                    strokeLinecap="round"
                    strokeDasharray={path.approxLength}
                    strokeDashoffset={strokeDashoffset}
                    filter={isCompleted ? 'url(#emerald-neon-glow)' : 'url(#fluid-neon-glow)'}
                    className="transition-[stroke-dashoffset] duration-150 ease-out"
                  />

                  {/* High-definition Core Liquid Line */}
                  <path
                    d={path.d}
                    stroke={strokeColor}
                    strokeWidth={baseStrokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={path.approxLength}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-[stroke-dashoffset] duration-150 ease-out"
                  />

                  {/* Internal Liquid Wave Turbulence (High-frequency pulses) */}
                  <path
                    d={path.d}
                    stroke="#FFFFFF"
                    strokeOpacity={isCompleted ? 0.6 : 0.4}
                    strokeWidth={baseStrokeWidth * 0.6}
                    strokeDasharray="8 16"
                    strokeLinecap="round"
                    strokeDashoffset={strokeDashoffset}
                    className="anim-fluid-wave"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* ============================================================== */}
        {/* LAYER 4: MENISCUS FLUID HEAD PARTICLES (Parametric Wavefront)   */}
        {/* ============================================================== */}
        {isActive && !isCompleted && clampedProgress > 2 && clampedProgress < 99 && (
          <g id="meniscus-particles">
            {meshPaths.map((path) => {
              const isPathFault =
                isFault &&
                (faultSourceIndex === undefined || path.sourceIndex === faultSourceIndex) &&
                (faultTargetIndex === undefined || path.targetIndex === faultTargetIndex);

              const t = clampedProgress / 100;
              const pos = evaluateCubicBezier(path.startPoint, path.cp1, path.cp2, path.endPoint, t);

              return (
                <g key={`meniscus-${path.id}`} transform={`translate(${pos.x}, ${pos.y})`}>
                  {/* Outward Luminescence Flare */}
                  <circle
                    r="6"
                    fill={isPathFault ? 'url(#fluid-fault-radial)' : 'url(#fluid-meniscus-radial)'}
                    className="animate-pulse"
                  />
                  {/* Core Particle Bullet */}
                  <circle
                    r="2.8"
                    fill={isPathFault ? '#F87171' : '#FFFFFF'}
                    className="anim-packet-core"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* ============================================================== */}
        {/* LAYER 5: UI TRANSITION GLOW / TARGET ARRIVAL SHOCKWAVE          */}
        {/* ============================================================== */}
        {isTargetArriving && (
          <g id="target-arrival-glow">
            {Array.from({ length: targetCount }).map((_, i) => {
              // Target ingress points
              const safeTgtCount = Math.max(1, targetCount);
              const availableH = height - 28 * 2;
              const tgtY =
                safeTgtCount === 1
                  ? height / 2
                  : 28 + (i * availableH) / (safeTgtCount - 1);

              return (
                <g key={`arrival-${i}`} transform={`translate(${width}, ${tgtY})`}>
                  <circle
                    r="10"
                    fill="none"
                    stroke={isCompleted ? '#10B981' : '#C084FC'}
                    strokeWidth="1.5"
                    className={isCompleted ? 'animate-pulse opacity-90' : 'animate-ping opacity-75'}
                  />
                  <circle
                    r="4"
                    fill={isCompleted ? '#10B981' : '#C084FC'}
                    filter={isCompleted ? 'url(#emerald-neon-glow)' : 'url(#fluid-neon-glow)'}
                    className="animate-pulse"
                  />
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* ============================================================== */}
      {/* LAYER 6: CENTERED PERCENTAGE PILL HUD                           */}
      {/* ============================================================== */}
      <div
        className="absolute z-20 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        style={{ left: centroid.x, top: centroid.y }}
      >
        <PercentagePill
          progress={effectiveProgress}
          label={isCompleted ? 'COMPLETED' : channelLabel}
          isActive={isMeshActive}
          isFault={isFault}
        />
      </div>
    </div>
  );
};
