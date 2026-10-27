import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
});
