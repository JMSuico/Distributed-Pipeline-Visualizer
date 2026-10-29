import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import { ConnectorState, ExtractedPackage, NodeStatus, PackagedResult, TransformedPackage } from '../../shared/types.js';

export interface PipelineEventNotifier {
  broadcast: (type: string, data: any) => void;
  log: (source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM', level: 'info' | 'warn' | 'error' | 'success', message: string) => void;
}

export class PipelineRunner {
  private worker1Url: string;
  private worker2Url: string;
  private worker3Url: string;
  private notifier: PipelineEventNotifier;

  constructor(notifier: PipelineEventNotifier, config?: { w1?: string; w2?: string; w3?: string }) {
    this.notifier = notifier;
    this.worker1Url = config?.w1 || process.env.WORKER1_URL || 'http://localhost:5051';
    this.worker2Url = config?.w2 || process.env.WORKER2_URL || 'http://localhost:5052';
    this.worker3Url = config?.w3 || process.env.WORKER3_URL || 'http://localhost:5053';
  }

  async runPipeline(params: {
    jobId: string;
    zipBase64?: string;
    zipFilePath?: string;
    speedMultiplier?: number;
    injectFailure?: boolean;
    originalFileName?: string;
    originalSizeBytes?: number;
  }): Promise<{ success: boolean; result?: PackagedResult; error?: string }> {
    const { jobId, zipBase64, zipFilePath, speedMultiplier = 1, injectFailure = false, originalFileName = 'upload.zip', originalSizeBytes = 10485760 } = params;
    const startTimeMs = Date.now();

    this.notifier.log('ORCHESTRATOR', 'info', `Initialized 4-Layer distributed pipeline execution for Job [${jobId}] (Speed: ${speedMultiplier}x)`);

    // Reset connectors and nodes
    this.resetAllStates();
    this.setLayer0To1Connectors('active');

    const transitDelay = Math.max(300, Math.floor(1000 / speedMultiplier));

    try {
      // PHASE 1: TRANSIT TO LAYER 1 (2 CLONES)
      this.notifier.log('SYSTEM', 'info', `Transmitting payload partitions across network to Layer 1 (Clone 1A & Clone 1B) (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 1: 2 CLONES INGEST & EXTRACTION
      this.setLayer0To1Connectors('idle');
      this.setLayer1Nodes('processing');
      this.notifier.log('WORKER_1', 'info', `Layer 1 Clones (Port 5051) active: Clone 1A & 1B partitioning payload, computing SHA-256 hashes...`);

      const w1Response = await fetch(`${this.worker1Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, zipBase64, zipFilePath, originalFileName, speedMultiplier }),
      });

      if (!w1Response.ok) {
        const errData = await w1Response.json().catch(() => ({ error: 'Worker 1 network failure' }));
        this.setLayer1Nodes('error');
        throw new Error(`Layer 1 Worker halted: ${errData.error || w1Response.statusText}`);
      }

      const w1Data = await w1Response.json();
      const extractedPackage: ExtractedPackage = w1Data.data;
      this.setLayer1Nodes('completed');
      this.notifier.log('WORKER_1', 'success', `Layer 1 Clones completed: ${extractedPackage.totalFiles} files audited and partitioned across Clone 1A & 1B.`);

      // PHASE 2: TRANSIT TO LAYER 2 (2 CLONES -> 3 CLONES CROSS MESH)
      this.setLayer1To2Connectors('active');
      this.notifier.log('SYSTEM', 'info', `Cross-dispatching partitions from Layer 1 (2 Clones) to Layer 2 (3 Clones) via 6-branch mesh (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 2: 3 CLONES TRANSFORMATION & ANALYTICS
      this.setLayer1To2Connectors('idle');
      this.setLayer2Nodes('processing');
      this.notifier.log('WORKER_2', 'info', `Layer 2 Clones (Port 5052) processing: Clone 2A (Media), Clone 2B (Merkle Tree), Clone 2C (Data Ledger)...`);

      const w2Response = await fetch(`${this.worker2Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, extractedPackage, speedMultiplier, forceFailure: injectFailure }),
      });

      if (!w2Response.ok) {
        const errData = await w2Response.json().catch(() => ({ error: 'Worker 2 network failure' }));
        this.setConnector('connector-w1-w2', 'error');
        this.setConnector('connector-l1a-l2b', 'error');
        this.setConnector('connector-l1b-l2b', 'error');
        this.setNode('worker2', 'error');
        this.setNode('worker2b', 'error');
        throw new Error(errData.error || 'Worker 2 simulated failure occurred');
      }

      const w2Data = await w2Response.json();
      const transformedPackage: TransformedPackage = w2Data.data;
      this.setLayer2Nodes('completed');
      this.notifier.log('WORKER_2', 'success', `Layer 2 Clones completed transformations. Merkle root: ${transformedPackage.metadataIndex.checksumTreeRoot}`);

      // PHASE 3: TRANSIT TO LAYER 3 (3 CLONES CONVERGE TO 1 OUTPUT)
      this.setLayer2To3Connectors('active');
      this.notifier.log('SYSTEM', 'info', `Streaming transformed artifacts from 3 Layer 2 Clones into single Layer 3 Output aggregator (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 3: PACKAGING & AGGREGATION (SINGLE OUTPUT)
      this.setLayer2To3Connectors('idle');
      this.setNode('worker3', 'processing');
      this.notifier.log('WORKER_3', 'info', `Layer 3 (Port 5053) aggregating chunks into unified distribution package and defense certificate...`);

      const w3Response = await fetch(`${this.worker3Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, transformedPackage, originalSizeBytes, startTimeMs, speedMultiplier }),
      });

      if (!w3Response.ok) {
        const errData = await w3Response.json().catch(() => ({ error: 'Worker 3 network failure' }));
        this.setLayer2To3Connectors('error');
        this.setNode('worker3', 'error');
        throw new Error(`Layer 3 packaging failure: ${errData.error || w3Response.statusText}`);
      }

      const w3Data = await w3Response.json();
      const packagedResult: PackagedResult = w3Data.data;
      this.setNode('worker3', 'completed');
      this.setNode('output', 'completed');
      this.notifier.log('WORKER_3', 'success', `Single Output Package generated: ${packagedResult.outputFileName}`);

      // Final transit to output card
      this.setConnector('connector-w3-output', 'active');
      await new Promise((r) => setTimeout(r, Math.floor(transitDelay / 2)));
      this.setConnector('connector-w3-output', 'idle');

      this.notifier.broadcast('JOB_COMPLETED', packagedResult);
      this.notifier.log('ORCHESTRATOR', 'success', `4-Layer pipeline execution completed in ${((Date.now() - startTimeMs) / 1000).toFixed(2)}s!`);

      return { success: true, result: packagedResult };
    } catch (error: any) {
      this.notifier.log('SYSTEM', 'error', `Pipeline execution aborted: ${error.message}`);
      this.notifier.broadcast('JOB_FAILED', { jobId, error: error.message });
      return { success: false, error: error.message };
    }
  }

  private resetAllStates() {
    // Reset nodes
    const nodes = ['upload', 'worker1', 'worker1a', 'worker1b', 'worker2', 'worker2a', 'worker2b', 'worker2c', 'worker3', 'output'];
    for (const n of nodes) {
      this.setNode(n, 'idle');
    }
    // Reset connectors
    const connectors = [
      'connector-upload-w1', 'connector-upload-l1a', 'connector-upload-l1b',
      'connector-w1-w2', 'connector-l1a-l2a', 'connector-l1a-l2b', 'connector-l1a-l2c',
      'connector-l1b-l2a', 'connector-l1b-l2b', 'connector-l1b-l2c',
      'connector-w2-w3', 'connector-w3-output',
      'connector-l2a-output', 'connector-l2b-output', 'connector-l2c-output',
    ];
    for (const c of connectors) {
      this.setConnector(c, 'idle');
    }
  }

  private setLayer0To1Connectors(state: ConnectorState) {
    this.setConnector('connector-upload-w1', state);
    this.setConnector('connector-upload-l1a', state);
    this.setConnector('connector-upload-l1b', state);
  }

  private setLayer1Nodes(status: NodeStatus) {
    this.setNode('worker1', status);
    this.setNode('worker1a', status);
    this.setNode('worker1b', status);
  }

  private setLayer1To2Connectors(state: ConnectorState) {
    this.setConnector('connector-w1-w2', state);
    this.setConnector('connector-l1a-l2a', state);
    this.setConnector('connector-l1a-l2b', state);
    this.setConnector('connector-l1a-l2c', state);
    this.setConnector('connector-l1b-l2a', state);
    this.setConnector('connector-l1b-l2b', state);
    this.setConnector('connector-l1b-l2c', state);
  }

  private setLayer2Nodes(status: NodeStatus) {
    this.setNode('worker2', status);
    this.setNode('worker2a', status);
    this.setNode('worker2b', status);
    this.setNode('worker2c', status);
  }

  private setLayer2To3Connectors(state: ConnectorState) {
    this.setConnector('connector-w2-w3', state);
    this.setConnector('connector-w3-output', state);
    this.setConnector('connector-l2a-output', state);
    this.setConnector('connector-l2b-output', state);
    this.setConnector('connector-l2c-output', state);
  }

  private setConnector(connectorId: string, state: ConnectorState) {
    this.notifier.broadcast('CONNECTOR_STATUS_CHANGE', { connectorId, state });
  }

  private setNode(nodeId: string, status: NodeStatus) {
    this.notifier.broadcast('NODE_STATUS_CHANGE', { nodeId, status });
  }
}
