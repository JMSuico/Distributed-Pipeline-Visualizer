import { contextBridge, ipcRenderer, webUtils } from 'electron';

interface ElectronExportPayload {
  jobId?: string;
  destinationDir?: string;
  targetPath?: string;
}

interface FileWithLegacyPath extends File {
  path?: string;
}

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  selectDestinationDirectory: () => ipcRenderer.invoke('select-destination-directory'),
  selectExportDirectory: () => ipcRenderer.invoke('select-export-directory'),
  getDefaultExportPath: () => ipcRenderer.invoke('get-default-export-path'),
  selectUploadFiles: () => ipcRenderer.invoke('select-upload-files'),
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return (file as FileWithLegacyPath).path || '';
    }
  },
  revealInExplorer: (targetPath: string) => ipcRenderer.invoke('reveal-in-explorer', targetPath),
  exportJobArtifact: (jobId: string, destinationDir: string) =>
    ipcRenderer.invoke('export-job-artifact', { jobId, destinationDir }),
  exportArchiveBundle: (payload: ElectronExportPayload) =>
    ipcRenderer.invoke('export-archive-bundle', payload),
});
