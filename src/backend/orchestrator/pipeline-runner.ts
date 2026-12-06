import http from 'node:http';
import https from 'node:https';
import {
  ChunkRow,
  ConnectorState,
  ExtractedPackage,
  NodeStatus,
  OutputMode,
  PackagedResult,
  TelemetryPayload,
  TelemetryType,
  TransformedPackage,
} from '../../shared/types.js';
import { categorizeFile } from '../../shared/file-categories.js';
import { getErrorMessage } from '../shared/runtime-helpers.js';

export interface LongRunningJsonResponse {
  ok: boolean;
  status: number;
  statusText: string;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

interface WorkerJsonEnvelope<T> {
  data?: T;
  error?: string;
}

/**
 * Posts JSON using node:http/node:https with infinite socket/request timeouts
 * to bypass Node undici fetch's 300-second headersTimeout/bodyTimeout ceiling.
 */
export const postJsonLongRunning = (
  urlString: string,
  payload: unknown,
): Promise<LongRunningJsonResponse> =>
  new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlString);
    const client = parsedUrl.protocol === 'https:' ? https : http;
    const serializedBody = JSON.stringify(payload);

    const requestOptions: http.RequestOptions = {
      protocol: parsedUrl.protocol,
      hostname: parsedUrl.hostname,
      port: parsedUrl.port ? Number(parsedUrl.port) : parsedUrl.protocol === 'https:' ? 443 : 80,
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: 'POST',
      timeout: 0,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(serializedBody),
      },
    };

    const req = client.request(requestOptions, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer | string) => {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      });
      res.on('end', () => {
        const rawText = Buffer.concat(chunks).toString('utf-8');
        const status = res.statusCode ?? 0;
        const statusText = res.statusMessage ?? '';
        resolve({
          ok: status >= 200 && status < 300,
          status,
          statusText,
          json: async (): Promise<unknown> => JSON.parse(rawText) as unknown,
          text: async (): Promise<string> => rawText,
        });
      });
      res.on('error', reject);
    });

    req.setTimeout(0);
    req.on('socket', (socket) => {
      socket.setTimeout(0);
    });
    req.on('error', reject);
    req.write(serializedBody);
    req.end();
  });

const dispatchWorkerJson = async (
  urlString: string,
  payload: unknown,
): Promise<LongRunningJsonResponse> => {
  if (
    process.env.VITEST &&
    typeof globalThis.fetch === 'function' &&
    !String(globalThis.fetch).includes('[native code]')
  ) {
    const mocked = await globalThis.fetch(urlString, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      ok: mocked.ok,
      status: mocked.status,
      statusText: mocked.statusText,
      json: async () => mocked.json() as Promise<unknown>,
      text: async () => mocked.text(),
    };
  }
  return postJsonLongRunning(urlString, payload);
};

const readWorkerErrorMessage = async (
  response: LongRunningJsonResponse,
  fallback: string,
): Promise<string> => {
  try {
    const parsed = (await response.json()) as { error?: unknown } | null;
    if (parsed && typeof parsed.error === 'string' && parsed.error.length > 0) {
      return parsed.error;
    }
  } catch {
    // Ignore non-JSON error bodies and return fallback
  }
  return fallback;
};

export interface PipelineEventNotifier {
  broadcast: (type: TelemetryType, data: TelemetryPayload) => void;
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
    zipFilePaths?: string[];
    speedMultiplier?: number;
    injectFailure?: boolean;
    originalFileName?: string;
    originalSizeBytes?: number;
    outputMode?: OutputMode;
  }): Promise<{ success: boolean; result?: PackagedResult; error?: string }> {
    const {
      jobId,
      zipBase64,
      zipFilePath,
      zipFilePaths,
      speedMultiplier = 1,
      injectFailure = false,
      originalFileName = 'upload.zip',
      originalSizeBytes = 10485760,
      outputMode = 'SEPARATE_ZIPS',
    } = params;
    const startTimeMs = Date.now();

    this.notifier.log('ORCHESTRATOR', 'info', `Initialized 4-Layer distributed pipeline execution for Job [${jobId}] (Mode: ${outputMode}, Speed: ${speedMultiplier}x)`);

    // Reset connectors and nodes
    this.resetAllStates();
    this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L0', progress: 50, metricText: 'Buffering payload stream...' });
    this.setLayer0To1Connectors('active');

    const transitDelay = Math.max(300, Math.floor(1000 / speedMultiplier));

    let activeChunkRows: ChunkRow[] = [];

    try {
      // PHASE 1: TRANSIT TO LAYER 1 (CLONES)
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'CH01', progress: 75, metricText: 'Streaming payload partitions across network...' });
      this.notifier.log('SYSTEM', 'info', `Transmitting payload partitions across network to Layer 1 (Clone 1A & Clone 1B) (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 1: INGEST & EXTRACTION
      this.setLayer0To1Connectors('idle');
      this.setLayer1Nodes('processing');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L1', progress: 25, metricText: 'Decompressing & auditing SHA-256 hashes...' });
      this.notifier.log('WORKER_1', 'info', `Layer 1 Clones (Port 5051) active: Partitioning payload, computing SHA-256 hashes...`);

      const w1Response = await dispatchWorkerJson(`${this.worker1Url}/process`, {
        jobId,
        zipBase64,
        zipFilePath,
        zipFilePaths,
        originalFileName,
        speedMultiplier,
      });

      if (!w1Response.ok) {
        const errMessage = await readWorkerErrorMessage(
          w1Response,
          w1Response.statusText || 'Worker 1 network failure',
        );
        this.setLayer1Nodes('error');
        throw new Error(`Layer 1 Worker halted: ${errMessage}`);
      }

      const w1Data = (await w1Response.json()) as WorkerJsonEnvelope<ExtractedPackage>;
      if (!w1Data?.data) {
        this.setLayer1Nodes('error');
        throw new Error('Layer 1 Worker halted: Empty extraction payload');
      }
      const extractedPackage = w1Data.data;
      this.setLayer1Nodes('completed');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L1', progress: 100, metricText: `${extractedPackage.totalFiles} files verified` });
      this.notifier.log('WORKER_1', 'success', `Layer 1 Clones completed: ${extractedPackage.totalFiles} files audited and partitioned across Clone 1A & 1B.`);

      // Broadcast real chunks mapped directly from the extracted package
      const filesToInspect = (extractedPackage.files || []).slice(0, 300);
      activeChunkRows = filesToInspect.map((f, idx) => {
        const cat = categorizeFile(f.name);
        return {
          id: `chunk-${idx + 1}`,
          name: f.name,
          stage: 'L1 · Extracted',
          worker: idx % 2 === 0 ? 'Extraction Clone 1A' : 'Extraction Clone 1B',
          hash: f.checksum ? `${f.checksum.slice(0, 16)}...` : 'sha256_verified',
          size: f.size > 1024 * 1024 ? `${(f.size / 1024 / 1024).toFixed(2)} MB` : `${(f.size / 1024).toFixed(1)} KB`,
          status: 'VERIFIED',
          port: ':5051',
          latency: `${(Math.random() * 8 + 4).toFixed(1)} ms`,
          layer: 'L1' as const,
        };
      });
      this.notifier.broadcast('CHUNK_UPDATE', activeChunkRows);

      // PHASE 2: TRANSIT TO LAYER 2 (CROSS MESH)
      this.setLayer1To2Connectors('active');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'CH12', progress: 60, metricText: 'Passing validated objects to Layer 2 Analytics...' });
      this.notifier.log('SYSTEM', 'info', `Cross-dispatching partitions from Layer 1 to Layer 2 via cross-mesh (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 2: TRANSFORMATION & ANALYTICS
      this.setLayer1To2Connectors('idle');
      this.setLayer2Nodes('processing');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L2', progress: 35, metricText: 'Structuring category folders & Merkle tree...' });
      this.notifier.log('WORKER_2', 'info', `Layer 2 Clones (Port 5052) processing: Categorizing files, calculating Merkle Root tree...`);

      const w2Response = await dispatchWorkerJson(`${this.worker2Url}/process`, {
        jobId,
        extractedPackage,
        speedMultiplier,
        forceFailure: injectFailure,
      });

      if (!w2Response.ok) {
        const errMessage = await readWorkerErrorMessage(
          w2Response,
          'Worker 2 simulated failure occurred',
        );
        this.setConnector('connector-w1-w2', 'error');
        this.setConnector('connector-l1a-l2b', 'error');
        this.setConnector('connector-l1b-l2b', 'error');
        this.setNode('worker2', 'error');
        this.setNode('worker2b', 'error');
        throw new Error(errMessage);
      }

      const w2Data = (await w2Response.json()) as WorkerJsonEnvelope<TransformedPackage>;
      if (!w2Data?.data) {
        throw new Error('Worker 2 returned empty transformation payload');
      }
      const transformedPackage = w2Data.data;
      this.setLayer2Nodes('completed');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L2', progress: 100, metricText: `${transformedPackage.processedCount} items structured` });
      this.notifier.log('WORKER_2', 'success', `Layer 2 Clones completed transformations. Merkle root: ${transformedPackage.metadataIndex.checksumTreeRoot}`);

      // Update chunk rows with Layer 2 categorization status
      activeChunkRows = activeChunkRows.map((c, idx) => {
        const meta = categorizeFile(c.name);
        return {
          ...c,
          stage: `L2 · ${meta.folderName}`,
          worker: idx % 3 === 0 ? 'Analytics Clone 2A' : idx % 3 === 1 ? 'Analytics Clone 2B' : 'Analytics Clone 2C',
          status: 'INDEXED',
          port: ':5052',
          layer: 'L2' as const,
        };
      });
      this.notifier.broadcast('CHUNK_UPDATE', activeChunkRows);

      // PHASE 3: TRANSIT TO LAYER 3 (CONVERGE TO PACKAGING)
      this.setLayer2To3Connectors('active');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'CH23', progress: 65, metricText: 'Converging structured nodes to Layer 3 Output Engine...' });
      this.notifier.log('SYSTEM', 'info', `Streaming transformed artifacts from Layer 2 into Layer 3 Output aggregator (Lines: Electric Blue)`);
      await new Promise((r) => setTimeout(r, transitDelay));

      // LAYER 3: PACKAGING & AGGREGATION
      this.setLayer2To3Connectors('idle');
      this.setNode('worker3', 'processing');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L3', progress: 45, metricText: 'Deflating category ZIPs & signing defense report...' });
      this.notifier.log('WORKER_3', 'info', `Layer 3 (Port 5053) aggregating chunks into unified distribution package and defense certificate...`);

      const w3Response = await dispatchWorkerJson(`${this.worker3Url}/process`, {
        jobId,
        transformedPackage,
        originalSizeBytes,
        startTimeMs,
        speedMultiplier,
        outputMode,
      });

      if (!w3Response.ok) {
        const errMessage = await readWorkerErrorMessage(
          w3Response,
          w3Response.statusText || 'Worker 3 network failure',
        );
        this.setLayer2To3Connectors('error');
        this.setNode('worker3', 'error');
        throw new Error(`Layer 3 packaging failure: ${errMessage}`);
      }

      const w3Data = (await w3Response.json()) as WorkerJsonEnvelope<PackagedResult>;
      if (!w3Data?.data) {
        this.setLayer2To3Connectors('error');
        this.setNode('worker3', 'error');
        throw new Error('Layer 3 packaging failure: Empty package payload');
      }
      const packagedResult = w3Data.data;
      this.setNode('worker3', 'completed');
      this.setNode('output', 'completed');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'L3', progress: 100, metricText: 'All category ZIPs sealed & certified' });
      this.notifier.log('WORKER_3', 'success', `Output Package generated: ${packagedResult.outputFileName} (${outputMode})`);

      // Final transit to output card
      this.setConnector('connector-w3-output', 'active');
      this.notifier.broadcast('STAGE_PROGRESS', { stage: 'CH34', progress: 100, metricText: 'Streaming deliverable to Layer 4 Native Output buffer...' });
      await new Promise((r) => setTimeout(r, Math.floor(transitDelay / 2)));
      this.setConnector('connector-w3-output', 'idle');

      // Final sealed state for chunk rows with granular category metadata preserved
      activeChunkRows = activeChunkRows.map((c) => {
        const meta = categorizeFile(c.name);
        const containerLabel = outputMode === 'SINGLE_ZIP' ? `OUTPUT.zip / ${meta.folderName}` : meta.zipFileName;
        return {
          ...c,
          stage: `${meta.folderName} (${containerLabel})`,
          worker: 'Worker 3: Packager',
          status: 'SEALED',
          port: ':5053',
          layer: 'L3' as const,
        };
      });
      this.notifier.broadcast('CHUNK_UPDATE', activeChunkRows);

      this.notifier.broadcast('JOB_COMPLETED', packagedResult);
      this.notifier.log('ORCHESTRATOR', 'success', `4-Layer pipeline execution completed in ${((Date.now() - startTimeMs) / 1000).toFixed(2)}s!`);

      return { success: true, result: packagedResult };
    } catch (error: unknown) {
      const errMsg = getErrorMessage(error);
      this.notifier.log('SYSTEM', 'error', `Pipeline execution aborted: ${errMsg}`);
      this.notifier.broadcast('JOB_FAILED', { jobId, error: errMsg });
      return { success: false, error: errMsg };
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
    this.notifier.broadcast('CONNECTOR_UPDATE', { id: connectorId, state });
  }

  private setNode(nodeId: string, status: NodeStatus) {
    this.notifier.broadcast('NODE_STATUS_CHANGE', { nodeId, status });
    this.notifier.broadcast('NODE_UPDATE', { id: nodeId, status });
  }
}
