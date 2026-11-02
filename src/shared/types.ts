export type NodeStatus = 'idle' | 'processing' | 'completed' | 'error' | 'offline';

export type OutputMode = 'SEPARATE_ZIPS' | 'SINGLE_ZIP';

export type ConnectorState = 'idle' | 'active' | 'error';

export type PipelineStage = 'upload' | 'worker1' | 'worker2' | 'worker3' | 'output';

export type PipelineNodeId =
  | 'upload'
  | 'worker1'
  | 'worker1a'
  | 'worker1b'
  | 'worker2'
  | 'worker2a'
  | 'worker2b'
  | 'worker2c'
  | 'worker3'
  | 'output';

export type ConnectorId =
  | 'connector-upload-l1a'
  | 'connector-upload-l1b'
  | 'connector-l1a-l2a'
  | 'connector-l1a-l2b'
  | 'connector-l1a-l2c'
  | 'connector-l1b-l2a'
  | 'connector-l1b-l2b'
  | 'connector-l1b-l2c'
  | 'connector-l2a-output'
  | 'connector-l2b-output'
  | 'connector-l2c-output'
  | 'connector-upload-w1'
  | 'connector-w1-w2'
  | 'connector-w2-w3'
  | 'connector-w3-output';

export interface FileManifestItem {
  name: string;
  size: number;
  checksum: string;
  type: string;
  lastModified?: string;
}

export interface ExtractedPackage {
  jobId: string;
  originalFileName: string;
  originalSizeBytes: number;
  totalFiles: number;
  files: FileManifestItem[];
  extractedPath: string;
  extractedAt: number;
}

export interface TransformedPackage {
  jobId: string;
  processedCount: number;
  categories: {
    images: number;
    documents: number;
    dataFiles: number;
    others: number;
    code?: number;
    media?: number;
    [key: string]: number | undefined;
  };
  metadataIndex: {
    totalEntities: number;
    avgFileSizeKb: number;
    checksumTreeRoot: string;
    keywordsCount: number;
  };
  transformedPath: string;
  transformedAt: number;
}

export interface PackagedResult {
  jobId: string;
  outputFileName: string;
  originalSizeBytes: number;
  outputSizeBytes: number;
  compressionRatioPercent: number;
  filesProcessedCount: number;
  elapsedMs: number;
  outputFilePath: string;
  downloadUrl: string;
  completedAt: number;
  outputMode?: OutputMode;
  categoricalOutputs?: string[];
}

export interface WorkerHeartbeat {
  nodeId: string;
  name: string;
  port: number;
  status: NodeStatus;
  memoryMb: number;
  uptimeSeconds: number;
  activeJobId?: string | null;
}

export interface ChunkRow {
  id: string;
  name: string;
  stage: string;
  worker: string;
  hash: string;
  size: string;
  status: string;
  port: string;
  latency: string;
  layer: 'L0' | 'L1' | 'L2' | 'L3';
  isTarget2b?: boolean;
}

export type TelemetryType = 
  | 'NODE_STATUS_CHANGE'
  | 'CONNECTOR_STATUS_CHANGE'
  | 'PIPELINE_EVENT'
  | 'CONSOLE_LOG'
  | 'JOB_COMPLETED'
  | 'JOB_FAILED'
  | 'RESET_STATE'
  | 'HEARTBEAT_BATCH'
  | 'STAGE_PROGRESS'
  | 'CHUNK_UPDATE'
  | 'CONNECTOR_UPDATE'
  | 'NODE_UPDATE';

export interface TelemetryMessage {
  type: TelemetryType;
  timestamp: number;
  data: any;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM' | 'CLIENT';
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}
