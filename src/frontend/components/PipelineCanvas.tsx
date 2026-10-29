import React from 'react';
import { ConnectorState, NodeStatus } from '../../shared/types.js';
import { NodeBox } from './NodeBox.js';
import { MeshConnector } from './MeshConnector.js';

interface PipelineCanvasProps {
  nodeStates: {
    upload: NodeStatus;
    worker1?: NodeStatus;
    worker1a?: NodeStatus;
    worker1b?: NodeStatus;
    worker2?: NodeStatus;
    worker2a?: NodeStatus;
    worker2b?: NodeStatus;
    worker2c?: NodeStatus;
    worker3?: NodeStatus;
    output: NodeStatus;
  };
  connectorStates: {
    'connector-upload-l1a'?: ConnectorState;
    'connector-upload-l1b'?: ConnectorState;
    'connector-l1a-l2a'?: ConnectorState;
    'connector-l1a-l2b'?: ConnectorState;
    'connector-l1a-l2c'?: ConnectorState;
    'connector-l1b-l2a'?: ConnectorState;
    'connector-l1b-l2b'?: ConnectorState;
    'connector-l1b-l2c'?: ConnectorState;
    'connector-l2a-output'?: ConnectorState;
    'connector-l2b-output'?: ConnectorState;
    'connector-l2c-output'?: ConnectorState;
    'connector-upload-w1'?: ConnectorState;
    'connector-w1-w2'?: ConnectorState;
    'connector-w2-w3'?: ConnectorState;
    'connector-w3-output'?: ConnectorState;
  };
  metrics?: {
    worker1Memory?: number;
    worker2Memory?: number;
    worker3Memory?: number;
    extractedCount?: number;
    transformedCount?: number;
  };
}

export const PipelineCanvas: React.FC<PipelineCanvasProps> = ({
  nodeStates,
  connectorStates,
  metrics,
}) => {
  // Layer 1 Clones
  const w1aStatus = nodeStates.worker1a ?? nodeStates.worker1 ?? 'idle';
  const w1bStatus = nodeStates.worker1b ?? nodeStates.worker1 ?? 'idle';

  // Layer 2 Clones
  const w2aStatus = nodeStates.worker2a ?? nodeStates.worker2 ?? 'idle';
  const w2bStatus = nodeStates.worker2b ?? nodeStates.worker2 ?? 'idle';
  const w2cStatus = nodeStates.worker2c ?? nodeStates.worker2 ?? 'idle';

  // Output
  const outputStatus = nodeStates.output ?? 'idle';

  // Connectors L0 -> L1
  const c_up_l1a = connectorStates['connector-upload-l1a'] ?? connectorStates['connector-upload-w1'] ?? 'idle';
  const c_up_l1b = connectorStates['connector-upload-l1b'] ?? connectorStates['connector-upload-w1'] ?? 'idle';

  // Connectors L1 -> L2 (2 Clones each pointing to 3 Clones)
  const c_l1a_l2a = connectorStates['connector-l1a-l2a'] ?? connectorStates['connector-w1-w2'] ?? 'idle';
  const c_l1a_l2b = connectorStates['connector-l1a-l2b'] ?? connectorStates['connector-w1-w2'] ?? 'idle';
  const c_l1a_l2c = connectorStates['connector-l1a-l2c'] ?? connectorStates['connector-w1-w2'] ?? 'idle';
  const c_l1b_l2a = connectorStates['connector-l1b-l2a'] ?? connectorStates['connector-w1-w2'] ?? 'idle';
  const c_l1b_l2b = connectorStates['connector-l1b-l2b'] ?? connectorStates['connector-w1-w2'] ?? 'idle';
  const c_l1b_l2c = connectorStates['connector-l1b-l2c'] ?? connectorStates['connector-w1-w2'] ?? 'idle';

  // Connectors L2 -> L3 (3 Clones converge into 1 Output)
  const c_l2a_out = connectorStates['connector-l2a-output'] ?? connectorStates['connector-w2-w3'] ?? connectorStates['connector-w3-output'] ?? 'idle';
  const c_l2b_out = connectorStates['connector-l2b-output'] ?? connectorStates['connector-w2-w3'] ?? connectorStates['connector-w3-output'] ?? 'idle';
  const c_l2c_out = connectorStates['connector-l2c-output'] ?? connectorStates['connector-w2-w3'] ?? connectorStates['connector-w3-output'] ?? 'idle';

  return (
    <div className="w-full bg-[#0d1424] border border-slate-800/80 rounded-2xl p-6 shadow-2xl overflow-x-auto">
      {/* Legend & Topology Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-100 tracking-wide flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            4-Layer Distributed Pipeline Process Topology
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Layer 0 (Upload) → Layer 1 (2 Clones) → Layer 2 (3 Clones Cross-Mesh) → Layer 3 (Single Output)
          </p>
        </div>

        {/* Color State Legend */}
        <div className="flex items-center gap-3 text-xs font-mono bg-slate-900/80 px-3.5 py-1.5 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
            <span className="text-slate-300">Blue: Passing Line</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
            <span className="text-slate-400">Grey: Idle Line</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-lightgreen shadow-[0_0_8px_#4ade80]"></span>
            <span className="text-emerald-300 font-semibold">Light Green: Layer Processing</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-alertred shadow-[0_0_8px_#ef4444]"></span>
            <span className="text-red-400 font-semibold">Red: Fault / Interrupted</span>
          </div>
        </div>
      </div>

      {/* Main Flowchart Grid */}
      <div className="flex items-center justify-between min-w-[1240px] py-4 px-2 min-h-[480px]">
        {/* Layer 0: Client Upload Ingestion (1 Single Node) */}
        <div className="flex flex-col items-center justify-center h-full">
          <div className="text-[10px] font-mono text-slate-400 font-bold mb-2 uppercase tracking-wider text-center bg-slate-900/60 px-2 py-0.5 rounded border border-slate-800">
            Layer 0: Source
          </div>
          <NodeBox
            id="upload"
            stageNumber={0}
            title="Client Upload Ingestion"
            subtitle="Source Payload Buffer"
            status={nodeStates.upload}
            iconType="upload"
            details="Receives 10MB ZIP Payload"
            className="w-56 min-h-[160px]"
          />
        </div>

        {/* Connectors L0 -> L1 (1 to 2 Branching) */}
        <MeshConnector
          type="one-to-two"
          badgeLabel="Pass to L1"
          widthClass="w-28"
          lines={[
            { id: 'conn-l0-l1a', sourceY: 50, targetY: 26, state: c_up_l1a },
            { id: 'conn-l0-l1b', sourceY: 50, targetY: 74, state: c_up_l1b },
          ]}
        />

        {/* Layer 1: First Layer (2 Clone Square Parts) */}
        <div className="flex flex-col justify-around items-center h-full min-h-[440px] gap-4">
          <div className="text-[10px] font-mono text-blue-400 font-bold mb-1 uppercase tracking-wider text-center bg-blue-950/40 px-2.5 py-0.5 rounded border border-blue-900/60">
            Layer 1: Partition Extraction (2 Clones)
          </div>
          <NodeBox
            id="worker1a"
            stageNumber={1}
            title="Extraction Clone 1A"
            subtitle="Worker Node 1A"
            port={5051}
            status={w1aStatus}
            iconType="extract"
            details={metrics?.extractedCount ? `${Math.ceil(metrics.extractedCount / 2)} files audited` : 'Partition A (SHA-256)'}
            metrics={{ memoryMb: metrics?.worker1Memory }}
            className="w-56 min-h-[150px]"
          />
          <NodeBox
            id="worker1b"
            stageNumber={1}
            title="Extraction Clone 1B"
            subtitle="Worker Node 1B"
            port={5051}
            status={w1bStatus}
            iconType="extract"
            details={metrics?.extractedCount ? `${Math.floor(metrics.extractedCount / 2)} files audited` : 'Partition B (SHA-256)'}
            metrics={{ memoryMb: metrics?.worker1Memory }}
            className="w-56 min-h-[150px]"
          />
        </div>

        {/* Connectors L1 -> L2 (2 Clones each pointing to 3 Clones = 6 Cross Mesh Lines) */}
        <MeshConnector
          type="two-to-three"
          badgeLabel="Cross-Mesh (2x3)"
          widthClass="w-32"
          lines={[
            // From Clone 1A (top) to 2A, 2B, 2C
            { id: 'conn-l1a-l2a', sourceY: 26, targetY: 16, state: c_l1a_l2a },
            { id: 'conn-l1a-l2b', sourceY: 26, targetY: 50, state: c_l1a_l2b },
            { id: 'conn-l1a-l2c', sourceY: 26, targetY: 84, state: c_l1a_l2c },
            // From Clone 1B (bottom) to 2A, 2B, 2C
            { id: 'conn-l1b-l2a', sourceY: 74, targetY: 16, state: c_l1b_l2a },
            { id: 'conn-l1b-l2b', sourceY: 74, targetY: 50, state: c_l1b_l2b },
            { id: 'conn-l1b-l2c', sourceY: 74, targetY: 84, state: c_l1b_l2c },
          ]}
        />

        {/* Layer 2: Second Layer (3 Clone Square Parts) */}
        <div className="flex flex-col justify-between items-center h-full min-h-[460px] gap-2">
          <div className="text-[10px] font-mono text-purple-400 font-bold mb-1 uppercase tracking-wider text-center bg-purple-950/40 px-2.5 py-0.5 rounded border border-purple-900/60">
            Layer 2: Content Transformation (3 Clones)
          </div>
          <NodeBox
            id="worker2a"
            stageNumber={2}
            title="Analytics Clone 2A"
            subtitle="Worker Node 2A"
            port={5052}
            status={w2aStatus}
            iconType="transform"
            details="Media & Binary Indexing"
            metrics={{ memoryMb: metrics?.worker2Memory }}
            className="w-56 min-h-[135px]"
          />
          <NodeBox
            id="worker2b"
            stageNumber={2}
            title="Analytics Clone 2B"
            subtitle="Worker Node 2B"
            port={5052}
            status={w2bStatus}
            iconType="transform"
            details="Merkle Tree Root Engine"
            metrics={{ memoryMb: metrics?.worker2Memory }}
            className="w-56 min-h-[135px]"
          />
          <NodeBox
            id="worker2c"
            stageNumber={2}
            title="Analytics Clone 2C"
            subtitle="Worker Node 2C"
            port={5052}
            status={w2cStatus}
            iconType="transform"
            details="Data Ledgers & CSV Digest"
            metrics={{ memoryMb: metrics?.worker2Memory }}
            className="w-56 min-h-[135px]"
          />
        </div>

        {/* Connectors L2 -> L3 (3 to 1 Converging Lines) */}
        <MeshConnector
          type="three-to-one"
          badgeLabel="Converge to L3"
          widthClass="w-28"
          lines={[
            { id: 'conn-l2a-out', sourceY: 16, targetY: 50, state: c_l2a_out },
            { id: 'conn-l2b-out', sourceY: 50, targetY: 50, state: c_l2b_out },
            { id: 'conn-l2c-out', sourceY: 84, targetY: 50, state: c_l2c_out },
          ]}
        />

        {/* Layer 3: Output Deliverable (ONLY ONE Single Node) */}
        <div className="flex flex-col items-center justify-center h-full">
          <div className="text-[10px] font-mono text-emerald-400 font-bold mb-2 uppercase tracking-wider text-center bg-emerald-950/40 px-2.5 py-0.5 rounded border border-emerald-900/60">
            Layer 3: Output Deliverable
          </div>
          <NodeBox
            id="output"
            stageNumber={3}
            title="Output Deliverable"
            subtitle="Single Final Aggregator"
            port={5053}
            status={outputStatus}
            iconType="output"
            details="Verified Distributed Package"
            className="w-56 min-h-[160px]"
          />
        </div>
      </div>
    </div>
  );
};
