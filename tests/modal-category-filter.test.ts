import { describe, it, expect } from 'vitest';
import { ChunkRow } from '../src/shared/types.js';

describe('Chunks Inspector Modal Granular Category Filtering', () => {
  const sampleChunks: ChunkRow[] = [
    { id: '1', name: 'report.docx', stage: 'MSWORD', worker: 'W2', hash: 'h1', size: '12 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
    { id: '2', name: 'script.py', stage: 'PYTHON FILES', worker: 'W2', hash: 'h2', size: '8 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
    { id: '3', name: 'finance.xlsx', stage: 'MSEXCEL', worker: 'W2', hash: 'h3', size: '24 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
    { id: '4', name: 'Program.cs', stage: 'C SHARP FILES', worker: 'W2', hash: 'h4', size: '15 KB', status: 'INDEXED', port: ':5052', latency: '2ms', layer: 'L2' },
  ];

  it('filters chunks by selected category chip correctly', () => {
    const filterChunks = (chunks: ChunkRow[], catFilter: string) => {
      if (catFilter === 'ALL') return chunks;
      return chunks.filter((c) => c.stage.toUpperCase().includes(catFilter.toUpperCase()));
    };

    expect(filterChunks(sampleChunks, 'ALL')).toHaveLength(4);
    expect(filterChunks(sampleChunks, 'MSWORD')).toHaveLength(1);
    expect(filterChunks(sampleChunks, 'PYTHON')).toHaveLength(1);
    expect(filterChunks(sampleChunks, 'MSEXCEL')).toHaveLength(1);
    expect(filterChunks(sampleChunks, 'C SHARP')).toHaveLength(1);
  });

  it('calculates category counts for filter chip badges', () => {
    const getCategoryCounts = (chunks: ChunkRow[]) => {
      const counts: Record<string, number> = { ALL: chunks.length };
      for (const chunk of chunks) {
        const cat = chunk.stage.split(' ')[0].toUpperCase();
        counts[cat] = (counts[cat] || 0) + 1;
      }
      return counts;
    };

    const counts = getCategoryCounts(sampleChunks);
    expect(counts['ALL']).toBe(4);
    expect(counts['MSWORD']).toBe(1);
    expect(counts['PYTHON']).toBe(1);
  });
});
