import { contextBridge, ipcRenderer, webUtils } from 'electron';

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
      return (file as any).path || '';
    }
  },
  revealInExplorer: (targetPath: string) => ipcRenderer.invoke('reveal-in-explorer', targetPath),
  exportJobArtifact: (jobId: string, destinationDir: string) =>
    ipcRenderer.invoke('export-job-artifact', { jobId, destinationDir }),
  exportArchiveBundle: (payload: any) => ipcRenderer.invoke('export-archive-bundle', payload),
});
