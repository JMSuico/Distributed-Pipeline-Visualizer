import { describe, it, expect } from 'vitest';
import {
  generateLayerAnchors,
  calculateCubicBezierLength,
  calculateCubicBezierPath,
  generateDynamicNxMMesh,
  calculateStrokeDashoffset,
  calculateMeshCentroid,
} from '../src/frontend/utils/bezierMeshMath.js';

describe('Bézier Mesh & Fluid Piping Mathematical Engine', () => {
  it('generates centered anchor for single node and evenly distributes multi-clone anchors', () => {
    const singleAnchor = generateLayerAnchors(1, 100, 400, true, 30);
    expect(singleAnchor.length).toBe(1);
    expect(singleAnchor[0].x).toBe(0);
    expect(singleAnchor[0].y).toBe(200);

    const targetAnchors = generateLayerAnchors(4, 100, 400, false, 20);
    expect(targetAnchors.length).toBe(4);
    expect(targetAnchors[0].x).toBe(100);
    expect(targetAnchors[0].y).toBe(20);
    expect(targetAnchors[3].y).toBe(380);
  });

  it('correctly calculates arc length of cubic Bézier curve', () => {
    const p0 = { x: 0, y: 100 };
    const p3 = { x: 100, y: 100 };
    const path = calculateCubicBezierPath(p0, p3, 'test-path', 's0', 't0', 0, 0, 0.5);

    // Straight horizontal line of deltaX=100 should have length approximately 100
    expect(path.approxLength).toBeGreaterThanOrEqual(100);
    expect(path.approxLength).toBeLessThan(105);
    expect(path.midpoint.x).toBeCloseTo(50, 1);
    expect(path.midpoint.y).toBeCloseTo(100, 1);
  });

  it('generates dynamic multi-point Bézier meshes across all specified layer boundaries', () => {
    // 1. Layer 0 (1 node) -> Layer 1 (4 clones): 1 x 4 = 4 paths
    const mesh01 = generateDynamicNxMMesh(1, 4, 120, 360);
    expect(mesh01.length).toBe(4);

    // 2. Layer 1 (4 clones) -> Layer 2 (6 clones): 4 x 6 = 24 paths
    const mesh12 = generateDynamicNxMMesh(4, 6, 150, 420);
    expect(mesh12.length).toBe(24);

    // 3. Layer 2 (6 clones) -> Layer 3 (8 clones): 6 x 8 = 48 paths
    const mesh23 = generateDynamicNxMMesh(6, 8, 160, 460);
    expect(mesh23.length).toBe(48);

    // 4. Layer 3 (8 clones) -> Layer 4 (1 output node): 8 x 1 = 8 paths
    const mesh34 = generateDynamicNxMMesh(8, 1, 120, 360);
    expect(mesh34.length).toBe(8);
  });

  it('algorithmically calculates accurate strokeDashoffset for fluid loading', () => {
    const length = 200;

    // 0% progress: completely empty pipe
    expect(calculateStrokeDashoffset(0, length)).toBe(200);

    // 38% progress: 62% offset remaining
    expect(calculateStrokeDashoffset(38, length)).toBeCloseTo(124, 1);

    // 74% progress: 26% offset remaining
    expect(calculateStrokeDashoffset(74, length)).toBeCloseTo(52, 1);

    // 100% progress: 0 offset (completely filled pipe)
    expect(calculateStrokeDashoffset(100, length)).toBe(0);

    // Bounds clamping
    expect(calculateStrokeDashoffset(-10, length)).toBe(200);
    expect(calculateStrokeDashoffset(120, length)).toBe(0);
  });

  it('computes accurate geometric centroid for centering percentage pill HUD', () => {
    const mesh = generateDynamicNxMMesh(2, 3, 100, 300);
    const centroid = calculateMeshCentroid(mesh, 100, 300);
    expect(centroid.x).toBeCloseTo(50, 1);
    expect(centroid.y).toBeCloseTo(150, 1);
  });
});
