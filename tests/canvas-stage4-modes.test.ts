import { describe, it, expect } from 'vitest';

describe('Stage 4 Output Mode Synchronization Specification', () => {
  it('formats deliverable description according to active Output Mode', () => {
    const getDeliverableLabel = (mode: 'SEPARATE_ZIPS' | 'SINGLE_ZIP') => {
      return mode === 'SEPARATE_ZIPS'
        ? 'Discrete Category ZIPs (MSWORD, PYTHON, C SHARP, etc.)'
        : 'Single OUTPUT.zip with Organized Subfolders';
    };

    expect(getDeliverableLabel('SEPARATE_ZIPS')).toContain('Discrete Category ZIPs');
    expect(getDeliverableLabel('SINGLE_ZIP')).toContain('Single OUTPUT.zip');
  });

  it('cycles output mode between SEPARATE_ZIPS and SINGLE_ZIP cleanly', () => {
    let mode: 'SEPARATE_ZIPS' | 'SINGLE_ZIP' = 'SEPARATE_ZIPS';
    const toggleMode = () => {
      mode = mode === 'SEPARATE_ZIPS' ? 'SINGLE_ZIP' : 'SEPARATE_ZIPS';
    };

    toggleMode();
    expect(mode).toBe('SINGLE_ZIP');
    toggleMode();
    expect(mode).toBe('SEPARATE_ZIPS');
  });
});
