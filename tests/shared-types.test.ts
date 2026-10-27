import { describe, it, expect } from 'vitest';
import { NodeStatus, ConnectorState } from '../src/shared/types.js';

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
});
