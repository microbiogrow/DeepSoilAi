import { contextBridge, ipcRenderer } from 'electron';

// Expose a limited API to the renderer process
contextBridge.exposeInMainWorld('electron', {
  // App info API
  appInfo: {
    getInfo: () => ipcRenderer.invoke('get-app-info')
  },
  // Add other APIs as needed
});
