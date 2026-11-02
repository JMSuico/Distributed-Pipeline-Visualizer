/**
 * Mathematical & Geometric Engine for Dynamic Multi-Point Bézier Meshes
 * and Fluid Piping Animation in the Distributed Pipeline Visualizer.
 *
 * Implements:
 * - Dynamic N x M cross-mesh curve generation with cubic Hermite/Bézier tangency
 * - Arc length approximation for exact strokeDashoffset fluid filling
 * - Dynamic anchor positioning for 1 -> N, N x M, and N -> 1 layer transitions
 * - Meniscus particle position computation at progress parameter t
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface NodeAnchor {
  id: string;
  index: number;
  x: number;
  y: number;
  label?: string;
}

export interface BezierMeshPath {
  id: string;
  sourceId: string;
  targetId: string;
  sourceIndex: number;
  targetIndex: number;
  d: string;
  startPoint: Point2D;
  endPoint: Point2D;
  cp1: Point2D;
  cp2: Point2D;
  approxLength: number;
  midpoint: Point2D;
  tangentAngleMidDeg: number;
}

/**
 * Distribute node anchor points vertically across a given container height.
 * Supports symmetric centering with configurable padding.
 */
export function generateLayerAnchors(
  count: number,
  width: number,
  height: number,
  isSource: boolean,
  padding: number = 32,
  orientation: 'horizontal' | 'vertical' = 'horizontal'
): NodeAnchor[] {
  const safeCount = Math.max(1, count);

  if (orientation === 'vertical') {
    const y = isSource ? 0 : height;
    const availableWidth = width - padding * 2;
    if (safeCount === 1) {
      return [{ id: isSource ? 'src-0' : 'tgt-0', index: 0, x: width / 2, y, label: isSource ? 'Node 0' : 'Target 0' }];
    }
    const step = availableWidth / (safeCount - 1);
    const anchors: NodeAnchor[] = [];
    for (let i = 0; i < safeCount; i++) {
      anchors.push({
        id: isSource ? `src-${i}` : `tgt-${i}`,
        index: i,
        x: padding + i * step,
        y,
        label: isSource ? `Clone S${i + 1}` : `Clone T${i + 1}`,
      });
    }
    return anchors;
  }

  const x = isSource ? 0 : width;
  const availableHeight = height - padding * 2;

  if (safeCount === 1) {
    return [
      {
        id: isSource ? 'src-0' : 'tgt-0',
        index: 0,
        x,
        y: height / 2,
        label: isSource ? 'Node 0' : 'Target 0',
      },
    ];
  }

  const step = availableHeight / (safeCount - 1);
  const anchors: NodeAnchor[] = [];

  for (let i = 0; i < safeCount; i++) {
    anchors.push({
      id: isSource ? `src-${i}` : `tgt-${i}`,
      index: i,
      x,
      y: padding + i * step,
      label: isSource ? `Clone S${i + 1}` : `Clone T${i + 1}`,
    });
  }

  return anchors;
}

/**
 * Evaluates a cubic Bézier curve at parameter t in [0, 1].
 */
export function evaluateCubicBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number
): Point2D {
  const clampedT = Math.max(0, Math.min(1, t));
  const u = 1 - clampedT;
  const tt = clampedT * clampedT;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * clampedT;

  const x = uuu * p0.x + 3 * uu * clampedT * p1.x + 3 * u * tt * p2.x + ttt * p3.x;
  const y = uuu * p0.y + 3 * uu * clampedT * p1.y + 3 * u * tt * p2.y + ttt * p3.y;

  return { x, y };
}

/**
 * Calculates the first derivative (velocity vector) of cubic Bézier at parameter t.
 */
export function evaluateCubicBezierDerivative(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number
): Point2D {
  const clampedT = Math.max(0, Math.min(1, t));
  const u = 1 - clampedT;

  const dx = 3 * u * u * (p1.x - p0.x) + 6 * u * clampedT * (p2.x - p1.x) + 3 * clampedT * clampedT * (p3.x - p2.x);
  const dy = 3 * u * u * (p1.y - p0.y) + 6 * u * clampedT * (p2.y - p1.y) + 3 * clampedT * clampedT * (p3.y - p2.y);

  return { x: dx, y: dy };
}

/**
 * Calculates the arc length of a cubic Bézier curve using a 16-step numerical integration.
 */
export function calculateCubicBezierLength(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  steps: number = 16
): number {
  let length = 0;
  let prev = p0;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const curr = evaluateCubicBezier(p0, p1, p2, p3, t);
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    length += dist;
    prev = curr;
  }

  return length;
}

/**
 * Computes a single cubic Bézier path object connecting source (p0) to target (p3).
 * Tension controls the horizontal elongation of control points (default 0.5).
 */
export function calculateCubicBezierPath(
  p0: Point2D,
  p3: Point2D,
  id: string,
  sourceId: string,
  targetId: string,
  sourceIndex: number,
  targetIndex: number,
  tension: number = 0.5,
  orientation: 'horizontal' | 'vertical' = 'horizontal'
): BezierMeshPath {
  const deltaX = p3.x - p0.x;
  const deltaY = p3.y - p0.y;
  
  let cp1: Point2D;
  let cp2: Point2D;

  if (orientation === 'vertical') {
    cp1 = { x: p0.x, y: p0.y + deltaY * tension };
    cp2 = { x: p3.x, y: p3.y - deltaY * tension };
  } else {
    cp1 = { x: p0.x + deltaX * tension, y: p0.y };
    cp2 = { x: p3.x - deltaX * tension, y: p3.y };
  }

  const d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${cp1.x.toFixed(1)} ${cp1.y.toFixed(1)}, ${cp2.x.toFixed(1)} ${cp2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;

  const approxLength = calculateCubicBezierLength(p0, cp1, cp2, p3, 16);
  const midpoint = evaluateCubicBezier(p0, cp1, cp2, p3, 0.5);
  const derivMid = evaluateCubicBezierDerivative(p0, cp1, cp2, p3, 0.5);
  const tangentAngleMidDeg = (Math.atan2(derivMid.y, derivMid.x) * 180) / Math.PI;

  return {
    id,
    sourceId,
    targetId,
    sourceIndex,
    targetIndex,
    d,
    startPoint: p0,
    endPoint: p3,
    cp1,
    cp2,
    approxLength,
    midpoint,
    tangentAngleMidDeg,
  };
}

/**
 * Dynamic Multi-Point Bézier Mesh Generator.
 * Connects any N source nodes to any M target nodes.
 *
 * Supported topologies:
 * - Layer 0 (1 node) -> Layer 1 (3 to 6 clones)
 * - Layer 1 (3 to 6 clones) -> Layer 2 (4 to 8 clones) (Dynamic N x M mesh)
 * - Layer 2 (4 to 8 clones) -> Layer 3 (5 to 10 clones) (Dynamic N x M mesh)
 * - Layer 3 (5 to 10 clones) -> Layer 4 (1 output node) (N to 1 convergence)
 */
export function generateDynamicNxMMesh(
  sourceCount: number,
  targetCount: number,
  width: number,
  height: number,
  tension: number = 0.5,
  padding: number = 32,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  sourceOffsets: Point2D[] = [],
  targetOffsets: Point2D[] = []
): BezierMeshPath[] {
  const sourceAnchors = generateLayerAnchors(sourceCount, width, height, true, padding, orientation);
  const targetAnchors = generateLayerAnchors(targetCount, width, height, false, padding, orientation);

  const paths: BezierMeshPath[] = [];

  for (let s = 0; s < sourceAnchors.length; s++) {
    const src = sourceAnchors[s];
    const srcOffset = sourceOffsets[s] || { x: 0, y: 0 };
    for (let t = 0; t < targetAnchors.length; t++) {
      const tgt = targetAnchors[t];
      const tgtOffset = targetOffsets[t] || { x: 0, y: 0 };
      const pathId = `mesh-path-s${s}-t${t}`;
      paths.push(
        calculateCubicBezierPath(
          { x: src.x + srcOffset.x, y: src.y + srcOffset.y },
          { x: tgt.x + tgtOffset.x, y: tgt.y + tgtOffset.y },
          pathId,
          src.id,
          tgt.id,
          s,
          t,
          tension,
          orientation
        )
      );
    }
  }

  return paths;
}

/**
 * Calculates strokeDashoffset for fluid liquid piping based on completion percentage.
 * At 0% progress: offset = length (pipe is completely empty)
 * At 100% progress: offset = 0 (pipe is completely filled)
 */
export function calculateStrokeDashoffset(progressPercent: number, pathLength: number): number {
  const clamped = Math.max(0, Math.min(100, progressPercent));
  return pathLength * (1 - clamped / 100);
}

/**
 * Calculates the geometric centroid (pill center) for an entire channel mesh.
 */
export function calculateMeshCentroid(paths: BezierMeshPath[], fallbackWidth: number, fallbackHeight: number): Point2D {
  if (paths.length === 0) {
    return { x: fallbackWidth / 2, y: fallbackHeight / 2 };
  }

  let totalX = 0;
  let totalY = 0;

  for (const p of paths) {
    totalX += p.midpoint.x;
    totalY += p.midpoint.y;
  }

  return {
    x: totalX / paths.length,
    y: totalY / paths.length,
  };
}

/**
 * Computes fluid flow speed multiplier adjusted for physical channel length.
 * Shorter paths complete smoothly without visual distortion.
 */
export function computeFluidSpeedScale(baseSpeed: number, length: number, referenceLength: number = 200): number {
  const ratio = length / referenceLength;
  return Math.max(0.5, Math.min(2.0, baseSpeed * (1 / Math.sqrt(ratio))));
}
