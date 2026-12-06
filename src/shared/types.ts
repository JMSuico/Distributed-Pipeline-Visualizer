import type { OutputMode as SharedOutputMode, ZipAnalysisResult } from './file-categories.js';

export type NodeStatus = 'idle' | 'processing' | 'completed' | 'error' | 'offline';

export type OutputMode = SharedOutputMode;

export interface StagedUploadPayload {
  base64?: string;
  filePath?: string;
  filePaths?: string[];
  files?: File[];
  fileName?: string;
  sizeBytes?: number;
  analysis?: ZipAnalysisResult;
}

export interface PipelineJobRequest {
  zipBase64?: string;
  zipFilePath?: string;
  zipFilePaths?: string[];
  originalFileName?: string;
  originalSizeBytes?: number;
  speedMultiplier?: number;
  injectFailure?: boolean;
  outputMode?: OutputMode;
}

export interface UploadStreamResponse {
  success: boolean;
  files: SelectedUploadFileInfo[];
  filePaths: string[];
  primaryFilePath: string;
  totalBytes: number;
  analysis?: ZipAnalysisResult;
  error?: string;
}

export interface ZipEndMetadata {
  isZip64: boolean;
  centralDirOffset?: number;
  centralDirSize?: number;
  totalEntries?: number;
  eocdOffset?: number;
}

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
  | 'NODE_UPDATE'
  | 'DESTINATION_EXPORTED'
  | 'EXPLORER_REVEALED';

export interface TelemetryDataObject {
  id?: string;
  source?: LogEntry['source'];
  level?: LogEntry['level'];
  message?: string;
  connectorId?: string;
  state?: ConnectorState;
  nodeId?: string;
  status?: NodeStatus;
  stage?: 'IDLE' | 'L0' | 'CH01' | 'L1' | 'CH12' | 'L2' | 'CH23' | 'L3' | 'CH34';
  progress?: number;
  metricText?: string;
  error?: string;
  jobId?: string;
  outputFileName?: string;
  outputSizeBytes?: number;
  originalSizeBytes?: number;
  compressionRatioPercent?: number;
  filesProcessedCount?: number;
  elapsedMs?: number;
  outputFilePath?: string;
  downloadUrl?: string;
  completedAt?: number;
  outputMode?: OutputMode;
  categoricalOutputs?: string[];
  destinationPath?: string;
  copiedFiles?: string[];
  filePath?: string;
  timestamp?: number | string;
}

export type TelemetryPayload = TelemetryDataObject | WorkerHeartbeat[] | ChunkRow[];

export interface TelemetryMessage {
  type: TelemetryType;
  timestamp: number;
  data: TelemetryPayload;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  source: 'ORCHESTRATOR' | 'WORKER_1' | 'WORKER_2' | 'WORKER_3' | 'SYSTEM' | 'CLIENT';
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface SystemInfoResult {
  platform: string;
  arch: string;
  nodeVersion: string;
}

export interface DirectorySelectResult {
  canceled: boolean;
  path: string | null;
}

export interface SelectedUploadFileInfo {
  filePath: string;
  fileName: string;
  sizeBytes: number;
}

export interface SelectUploadFilesResult {
  canceled: boolean;
  files: SelectedUploadFileInfo[];
  totalBytes: number;
  isLimitExceeded: boolean;
  maxLimitBytes?: number;
}

export interface ExportArchivePayload {
  jobId?: string;
  destinationDir?: string;
  targetPath?: string;
}

export interface ExportArchiveResult {
  success: boolean;
  destinationDir: string;
  copiedFiles: string[];
}

export interface RevealExplorerResult {
  success: boolean;
  targetPath: string;
}

export interface ElectronAPI {
  platform: string;
  getSystemInfo: () => Promise<SystemInfoResult>;
  selectDestinationDirectory: () => Promise<DirectorySelectResult>;
  selectExportDirectory: () => Promise<DirectorySelectResult>;
  getDefaultExportPath: () => Promise<string>;
  selectUploadFiles: () => Promise<SelectUploadFilesResult>;
  getPathForFile: (file: File) => string;
  revealInExplorer: (targetPath: string) => Promise<RevealExplorerResult>;
  exportJobArtifact: (jobId: string, destinationDir: string) => Promise<ExportArchiveResult>;
  exportArchiveBundle: (payload: ExportArchivePayload) => Promise<ExportArchiveResult>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
