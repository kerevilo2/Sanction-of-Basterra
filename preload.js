const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('SANCTION_APP', { quit: () => ipcRenderer.send('quit'), full: on => ipcRenderer.send('full', on), isFull: () => ipcRenderer.invoke('isFull') });
