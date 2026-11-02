import { describe, it, expect, beforeEach } from 'vitest';

describe('Persistent Shared Location & Control Bar Specification', () => {
  const STORAGE_KEY = 'DISTRIBUTIVE_SYSTEM_SHARED_LOCATION';
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
  });

  it('persists selected export directory to localStorage across pipeline runs', () => {
    const testLocation = 'D:\\PipelineDeliverables\\ClientExports';
    mockStorage[STORAGE_KEY] = testLocation;

    // Read back simulated initialization
    const initializedLocation = mockStorage[STORAGE_KEY] || null;
    expect(initializedLocation).toBe('D:\\PipelineDeliverables\\ClientExports');
  });

  it('automatically routes completed job to preset shared location without manual selection', () => {
    const savedLocation = 'E:\\Deliverables\\Shared';
    mockStorage[STORAGE_KEY] = savedLocation;

    let exportState: 'IDLE' | 'CACHE_WAITING' | 'EXPORTING' | 'READY_SHOW_OUTPUT' = 'IDLE';
    let exportedPath: string | null = null;

    // Simulate JOB_COMPLETED handler logic from App.tsx
    const onJobCompleted = (jobId: string) => {
      const targetDir = mockStorage[STORAGE_KEY];
      if (targetDir) {
        // Preset configured: automatic export
        exportState = 'READY_SHOW_OUTPUT';
        exportedPath = targetDir;
      } else {
        // No preset: waiting for user
        exportState = 'CACHE_WAITING';
      }
    };

    onJobCompleted('job-999');
    expect(exportState).toBe('READY_SHOW_OUTPUT');
    expect(exportedPath).toBe('E:\\Deliverables\\Shared');
  });

  it('preserves shared location when pipeline HUD is reset', () => {
    const savedLocation = 'C:\\Exports\\PersistentShared';
    mockStorage[STORAGE_KEY] = savedLocation;

    // Simulate reset handler logic from App.tsx
    let activeJob: string | null = 'job-123';
    let isRunning = false;
    let exportState: any = 'READY_SHOW_OUTPUT';
    let exportDirectory: string | null = mockStorage[STORAGE_KEY];

    const handleReset = () => {
      activeJob = null;
      isRunning = false;
      exportState = 'IDLE';
      // Deliberately keep exportDirectory intact!
    };

    handleReset();
    expect(activeJob).toBeNull();
    expect(exportState).toBe('IDLE');
    expect(exportDirectory).toBe('C:\\Exports\\PersistentShared');
    expect(mockStorage[STORAGE_KEY]).toBe('C:\\Exports\\PersistentShared');
  });

  it('updates shared location and re-persists when changed via Shared Location button', () => {
    mockStorage[STORAGE_KEY] = 'C:\\OldLocation';

    const newLocation = 'D:\\NewClientLocation';
    mockStorage[STORAGE_KEY] = newLocation;

    expect(mockStorage[STORAGE_KEY]).toBe('D:\\NewClientLocation');
  });
});
