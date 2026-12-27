import { contextBridge, ipcRenderer } from 'electron';
import type { UpdaterStatus } from './main';

contextBridge.exposeInMainWorld('storage', {
  save: (key: string, data: unknown) => ipcRenderer.invoke('storage:save', key, data),
  load: (key: string) => ipcRenderer.invoke('storage:load', key)
});

contextBridge.exposeInMainWorld('appInfo', {
  getVersion: (): Promise<string> => ipcRenderer.invoke('app:getVersion'),
  // Fires repeatedly over the app's lifetime (checking → available/not-available →
  // downloading → downloaded, or error at any point) - the version banner just always
  // renders whatever the latest status was.
  onUpdaterStatus: (callback: (status: UpdaterStatus) => void) => {
    const listener = (_event: unknown, status: UpdaterStatus) => callback(status);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  }
});
