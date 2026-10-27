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

    this.notifier.log('ORCHESTRATOR', 'info', `Initialized distributed pipeline execution for Job [${jobId}] (Speed: ${speedMultiplier}x)`);

    // Reset connectors and nodes
    this.setConnector('connector-upload-w1', 'active');
    this.setNode('worker1', 'idle');
    this.setNode('worker2', 'idle');
    this.setNode('worker3', 'idle');

    const transitDelay = Math.max(300, Math.floor(1000 / speedMultiplier));

    try {
      // PHASE 1: TRANSIT TO WORKER 1
      this.notifier.log('SYSTEM', 'info', `Payload transmitting across network to Worker 1 on ${this.worker1Url} (Line: Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 1: WORKER 1 PROCESSING
      this.setConnector('connector-upload-w1', 'idle');
      this.setNode('worker1', 'processing');
      this.notifier.log('WORKER_1', 'info', `Worker 1 (Port 5001) received ZIP payload. Extracting files and computing SHA-256...`);

      const w1Response = await fetch(`${this.worker1Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, zipBase64, zipFilePath, originalFileName, speedMultiplier }),
      });

      if (!w1Response.ok) {
        const errData = await w1Response.json().catch(() => ({ error: 'Worker 1 network failure' }));
        throw new Error(`Worker 1 halted: ${errData.error || w1Response.statusText}`);
      }

      const w1Data = await w1Response.json();
      const extractedPackage: ExtractedPackage = w1Data.data;
      this.setNode('worker1', 'completed');
      this.notifier.log('WORKER_1', 'success', `Worker 1 completed extraction: ${extractedPackage.totalFiles} files cataloged.`);

      // PHASE 2: TRANSIT TO WORKER 2
      this.setConnector('connector-w1-w2', 'active');
      this.notifier.log('SYSTEM', 'info', `Dispatching extracted manifest to Worker 2 on ${this.worker2Url} (Line: Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 2: WORKER 2 PROCESSING
      this.setConnector('connector-w1-w2', 'idle');
      this.setNode('worker2', 'processing');
      this.notifier.log('WORKER_2', 'info', `Worker 2 (Port 5002) processing entities, generating Merkle root, indexing media...`);

      const w2Response = await fetch(`${this.worker2Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, extractedPackage, speedMultiplier, forceFailure: injectFailure }),
      });

      if (!w2Response.ok) {
        const errData = await w2Response.json().catch(() => ({ error: 'Worker 2 network failure' }));
        this.setConnector('connector-w1-w2', 'error');
        this.setNode('worker2', 'error');
        throw new Error(errData.error || 'Worker 2 simulated failure occurred');
      }

      const w2Data = await w2Response.json();
      const transformedPackage: TransformedPackage = w2Data.data;
      this.setNode('worker2', 'completed');
      this.notifier.log('WORKER_2', 'success', `Worker 2 completed transformations. Merkle root: ${transformedPackage.metadataIndex.checksumTreeRoot}`);

      // PHASE 3: TRANSIT TO WORKER 3
      this.setConnector('connector-w2-w3', 'active');
      this.notifier.log('SYSTEM', 'info', `Streaming transformed ledger to Worker 3 on ${this.worker3Url} (Line: Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 3: WORKER 3 PROCESSING
      this.setConnector('connector-w2-w3', 'idle');
      this.setNode('worker3', 'processing');
      this.notifier.log('WORKER_3', 'info', `Worker 3 (Port 5003) assembling final distribution bundle and defense audit report...`);

      const w3Response = await fetch(`${this.worker3Url}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, transformedPackage, originalSizeBytes, startTimeMs, speedMultiplier }),
      });

      if (!w3Response.ok) {
        const errData = await w3Response.json().catch(() => ({ error: 'Worker 3 network failure' }));
        this.setConnector('connector-w2-w3', 'error');
        this.setNode('worker3', 'error');
        throw new Error(`Worker 3 packaging failure: ${errData.error || w3Response.statusText}`);
      }

      const w3Data = await w3Response.json();
      const packagedResult: PackagedResult = w3Data.data;
      this.setNode('worker3', 'completed');
      this.notifier.log('WORKER_3', 'success', `Worker 3 produced distribution package: ${packagedResult.outputFileName}`);

      // PHASE 4: TRANSIT TO OUTPUT
      this.setConnector('connector-w3-output', 'active');
      await new Promise((r) => setTimeout(r, Math.floor(transitDelay / 2)));
      this.setConnector('connector-w3-output', 'idle');

      this.notifier.broadcast('JOB_COMPLETED', packagedResult);
      this.notifier.log('ORCHESTRATOR', 'success', `Pipeline completed in ${((Date.now() - startTimeMs) / 1000).toFixed(2)}s! Output ready.`);

      return { success: true, result: packagedResult };
    } catch (error: any) {
      this.notifier.log('SYSTEM', 'error', `Pipeline execution aborted: ${error.message}`);
      this.notifier.broadcast('JOB_FAILED', { jobId, error: error.message });
      return { success: false, error: error.message };
    }
  }

  private setConnector(connectorId: string, state: ConnectorState) {
    this.notifier.broadcast('CONNECTOR_STATUS_CHANGE', { connectorId, state });
  }

  private setNode(nodeId: string, status: NodeStatus) {
    this.notifier.broadcast('NODE_STATUS_CHANGE', { nodeId, status });
  }
}
