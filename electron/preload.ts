import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('storage', {
  save: (key: string, data: unknown) => ipcRenderer.invoke('storage:save', key, data),
  load: (key: string) => ipcRenderer.invoke('storage:load', key)
});
