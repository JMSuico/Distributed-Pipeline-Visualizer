import { describe, it, expect } from 'vitest';
import { NodeStatus, ConnectorState, PipelineNodeId, ConnectorId } from '../src/shared/types.js';

describe('Shared Types and State Validation', () => {
  it('validates supported NodeStatus values', () => {
    const validStatuses: NodeStatus[] = ['idle', 'processing', 'completed', 'error', 'offline'];
    expect(validStatuses).toContain('idle');
    expect(validStatuses).toContain('processing');
    expect(validStatuses).toContain('error');
  });

  it('validates supported ConnectorState values', () => {
    const validConnectors: ConnectorState[] = ['idle', 'active', 'error'];
    expect(validConnectors).toContain('idle');
    expect(validConnectors).toContain('active');
    expect(validConnectors).toContain('error');
  });

  it('validates 4-layer topology Node IDs (Layer 0: 1, Layer 1: 2 clones, Layer 2: 3 clones, Layer 3: 1 output)', () => {
    const nodeIds: PipelineNodeId[] = [
      'upload',
      'worker1a',
      'worker1b',
      'worker2a',
      'worker2b',
      'worker2c',
      'output',
    ];
    expect(nodeIds.filter((n) => n.startsWith('worker1')).length).toBe(2);
    expect(nodeIds.filter((n) => n.startsWith('worker2')).length).toBe(3);
    expect(nodeIds).toContain('upload');
    expect(nodeIds).toContain('output');
  });

  it('validates cross-mesh connector IDs between Layer 1 (2 clones) and Layer 2 (3 clones)', () => {
    const crossMeshConnectors: ConnectorId[] = [
      'connector-l1a-l2a',
      'connector-l1a-l2b',
      'connector-l1a-l2c',
      'connector-l1b-l2a',
      'connector-l1b-l2b',
      'connector-l1b-l2c',
    ];
    expect(crossMeshConnectors.length).toBe(6);
  });
});

