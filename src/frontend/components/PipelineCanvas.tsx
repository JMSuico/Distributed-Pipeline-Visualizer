import React from 'react';
import { ConnectorState, NodeStatus } from '../../shared/types.js';
import { NodeBox } from './NodeBox.js';
import { ConnectorLine } from './ConnectorLine.js';

interface PipelineCanvasProps {
  nodeStates: {
    upload: NodeStatus;
    worker1: NodeStatus;
    worker2: NodeStatus;
    worker3: NodeStatus;
    output: NodeStatus;
  };
  connectorStates: {
    'connector-upload-w1': ConnectorState;
    'connector-w1-w2': ConnectorState;
    'connector-w2-w3': ConnectorState;
    'connector-w3-output': ConnectorState;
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
  return (
    <div className="w-full bg-[#0d1424] border border-slate-800/80 rounded-2xl p-6 shadow-2xl overflow-x-auto">
      {/* Legend Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-100 tracking-wide flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            Distributed Pipeline Process Flow
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time inter-process data exchange across isolated microservices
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
            <span className="text-red-400 font-semibold">Red: No Progress / Failed</span>
          </div>
        </div>
      </div>

      {/* Main Flowchart Row */}
      <div className="flex items-center justify-between min-w-[1100px] py-4 px-2">
        {/* Stage 0: Client Upload */}
        <NodeBox
          id="upload"
          stageNumber={0}
          title="Client Upload Ingestion"
          subtitle="File Source Buffer"
          status={nodeStates.upload}
          iconType="upload"
          details="Receives 10MB ZIP Payload"
        />

        {/* Connector 1: Client -> Worker 1 */}
        <ConnectorLine
          id="connector-upload-w1"
          state={connectorStates['connector-upload-w1']}
          label="Pass to L1"
        />

        {/* Stage 1: Worker 1 */}
        <NodeBox
          id="worker1"
          stageNumber={1}
          title="Ingestion & Extraction"
          subtitle="Worker Node 1"
          port={5001}
          status={nodeStates.worker1}
          iconType="extract"
          details={metrics?.extractedCount ? `${metrics.extractedCount} files audited` : 'SHA-256 & Unpacker'}
          metrics={{ memoryMb: metrics?.worker1Memory }}
        />

        {/* Connector 2: Worker 1 -> Worker 2 */}
        <ConnectorLine
          id="connector-w1-w2"
          state={connectorStates['connector-w1-w2']}
          label="Pass to L2"
        />

        {/* Stage 2: Worker 2 */}
        <NodeBox
          id="worker2"
          stageNumber={2}
          title="Transform & Analytics"
          subtitle="Worker Node 2"
          port={5002}
          status={nodeStates.worker2}
          iconType="transform"
          details={metrics?.transformedCount ? `${metrics.transformedCount} items analyzed` : 'Merkle & Media Parser'}
          metrics={{ memoryMb: metrics?.worker2Memory }}
        />

        {/* Connector 3: Worker 2 -> Worker 3 */}
        <ConnectorLine
          id="connector-w2-w3"
          state={connectorStates['connector-w2-w3']}
          label="Pass to L3"
        />

        {/* Stage 3: Worker 3 */}
        <NodeBox
          id="worker3"
          stageNumber={3}
          title="Packaging & Output"
          subtitle="Worker Node 3"
          port={5003}
          status={nodeStates.worker3}
          iconType="package"
          details="Optimized Bundler & Report"
          metrics={{ memoryMb: metrics?.worker3Memory }}
        />

        {/* Connector 4: Worker 3 -> Final Output */}
        <ConnectorLine
          id="connector-w3-output"
          state={connectorStates['connector-w3-output']}
          label="Deliver"
        />

        {/* Stage 4: Output Deliverable */}
        <NodeBox
          id="output"
          stageNumber={4}
          title="Output Deliverable"
          subtitle="Artifact Repository"
          status={nodeStates.output}
          iconType="output"
          details="Verified Distributed Package"
        />
      </div>
    </div>
  );
};
