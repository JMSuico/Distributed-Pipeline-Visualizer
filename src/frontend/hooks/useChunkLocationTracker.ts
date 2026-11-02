import { useState, useEffect } from 'react';

export type PipelineStageKey =
  | 'IDLE'
  | 'L0_INGEST'
  | 'CH01_TRANSIT'
  | 'L1_EXTRACT'
  | 'CH12_MESH'
  | 'L2_ANALYTICS'
  | 'CH23_CONVERGE'
  | 'L3_OUTPUT';

export interface LiveChunkState {
  id: string;
  name: string;
  currentLocation: string;
  stageName: string;
  workerNode: string;
  status: 'PENDING' | 'IN_TRANSIT' | 'PROCESSING' | 'COMPLETED' | 'FAULT';
  progressPercent: number;
  port: string;
  latency: string;
  isFault?: boolean;
}

/**
 * Real-time Chunk Location State Tracker Hook.
 * Synchronizes the exact geographic processing location of chunks across the
 * distributed pipeline layers and dynamic Bézier mesh connectors.
 */
export function useChunkLocationTracker(
  stageKey: PipelineStageKey,
  progressPercent: number,
  isFaultArmed: boolean
): LiveChunkState[] {
  const [chunks, setChunks] = useState<LiveChunkState[]>([
    {
      id: 'r1',
      name: 'chunk_00_header',
      currentLocation: 'Hub Orchestrator Memory',
      stageName: 'L0 · Ingest Buffer',
      workerNode: 'Hub Orchestrator',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5050',
      latency: '1.2 ms',
    },
    {
      id: 'r2',
      name: 'chunk_01_manifest',
      currentLocation: 'Hub Orchestrator Memory',
      stageName: 'L0 · Ingest Buffer',
      workerNode: 'Hub Orchestrator',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5050',
      latency: '2.4 ms',
    },
    {
      id: 'r3',
      name: 'part_00_23_stream',
      currentLocation: 'Orchestrator Egress Socket',
      stageName: 'L1 · Extraction',
      workerNode: 'Extraction Clone 1A',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5051',
      latency: '14.8 ms',
    },
    {
      id: 'r4',
      name: 'part_24_47_stream',
      currentLocation: 'Orchestrator Egress Socket',
      stageName: 'L1 · Extraction',
      workerNode: 'Extraction Clone 1B',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5051',
      latency: '15.1 ms',
    },
    {
      id: 'r5',
      name: 'media_meta_index',
      currentLocation: 'Channel 1->2 Buffer',
      stageName: 'L2 · Analytics',
      workerNode: 'Analytics Clone 2A',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5052',
      latency: '32.6 ms',
    },
    {
      id: 'r6',
      name: 'merkle_root_tree',
      currentLocation: 'Channel 1->2 Buffer',
      stageName: 'L2 · Analytics',
      workerNode: 'Analytics Clone 2B',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5052',
      latency: '29.4 ms',
      isFault: false,
    },
    {
      id: 'r7',
      name: 'csv_digest_blocks',
      currentLocation: 'Channel 1->2 Buffer',
      stageName: 'L2 · Analytics',
      workerNode: 'Analytics Clone 2C',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5052',
      latency: '22.1 ms',
    },
    {
      id: 'r8',
      name: 'seal_manifest_sig',
      currentLocation: 'Convergence Egress Socket',
      stageName: 'L3 · Output Package',
      workerNode: 'Deliverable Worker',
      status: 'PENDING',
      progressPercent: 0,
      port: ':5053',
      latency: '41.9 ms',
    },
  ]);

  useEffect(() => {
    setChunks((prev) =>
      prev.map((chunk) => {
        // Evaluate dynamic location based on stageKey
        switch (stageKey) {
          case 'L0_INGEST': {
            if (chunk.id === 'r1' || chunk.id === 'r2') {
              return {
                ...chunk,
                currentLocation: `L0 Ingest Buffer (${progressPercent}%)`,
                status: 'PROCESSING',
                progressPercent,
              };
            }
            return chunk;
          }

          case 'CH01_TRANSIT': {
            if (chunk.id === 'r1' || chunk.id === 'r2') {
              return {
                ...chunk,
                currentLocation: 'Ingestion Stored (RAM)',
                status: 'COMPLETED',
                progressPercent: 100,
              };
            }
            if (chunk.id === 'r3' || chunk.id === 'r4') {
              return {
                ...chunk,
                currentLocation: `Bézier Channel 0->1 (${progressPercent}%)`,
                status: 'IN_TRANSIT',
                progressPercent,
              };
            }
            return chunk;
          }

          case 'L1_EXTRACT': {
            if (chunk.id === 'r3' || chunk.id === 'r4') {
              return {
                ...chunk,
                currentLocation: `L1 Extraction Core (SHA-256 Validated)`,
                status: 'PROCESSING',
                progressPercent: 100,
              };
            }
            return chunk;
          }

          case 'CH12_MESH': {
            if (chunk.id === 'r5' || chunk.id === 'r7') {
              return {
                ...chunk,
                currentLocation: `Dynamic Bézier 2x3 Cross-Mesh (${progressPercent}%)`,
                status: 'IN_TRANSIT',
                progressPercent,
              };
            }
            if (chunk.id === 'r6') {
              if (isFaultArmed) {
                return {
                  ...chunk,
                  currentLocation: `Mesh Route Disrupted -> Re-routing to 2A`,
                  status: 'FAULT',
                  progressPercent: 62,
                  isFault: true,
                };
              } else {
                return {
                  ...chunk,
                  currentLocation: `Dynamic Bézier 2x3 Cross-Mesh (${progressPercent}%)`,
                  status: 'IN_TRANSIT',
                  progressPercent,
                };
              }
            }
            return chunk;
          }

          case 'L2_ANALYTICS': {
            if (chunk.id === 'r5' || chunk.id === 'r7') {
              return {
                ...chunk,
                currentLocation: `Worker 2 Node Process`,
                status: 'PROCESSING',
                progressPercent: 100,
              };
            }
            if (chunk.id === 'r6') {
              if (isFaultArmed) {
                return {
                  ...chunk,
                  currentLocation: `Auto-healed on Clone 2A (Isolated from 2B)`,
                  workerNode: 'Analytics Clone 2A (Re-route)',
                  status: 'COMPLETED',
                  port: ':5052 (circuit-breaker)',
                  isFault: true,
                };
              } else {
                return {
                  ...chunk,
                  currentLocation: `Worker 2B Merkle Tree Computation`,
                  status: 'PROCESSING',
                  progressPercent: 100,
                };
              }
            }
            return chunk;
          }

          case 'CH23_CONVERGE': {
            if (chunk.id === 'r8') {
              return {
                ...chunk,
                currentLocation: `3-to-1 Convergence Bézier (${progressPercent}%)`,
                status: 'IN_TRANSIT',
                progressPercent,
              };
            }
            return chunk;
          }

          case 'L3_OUTPUT': {
            return {
              ...chunk,
              currentLocation: 'Sealed Distributed Package (Final Delivery)',
              status: 'COMPLETED',
              progressPercent: 100,
            };
          }

          default:
            return chunk;
        }
      })
    );
  }, [stageKey, progressPercent, isFaultArmed]);

  return chunks;
}
