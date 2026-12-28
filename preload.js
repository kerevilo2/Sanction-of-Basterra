const { contextBridge, ipcRenderer } = require('electron');
if (location.pathname === '/index.html') { const s = ipcRenderer.sendSync('save'); if (s) try { localStorage.setItem('sanction.v1', s); } catch { /* no storage */ } }
contextBridge.exposeInMainWorld('SANCTION_APP', { quit: () => ipcRenderer.send('quit'), mode: () => ipcRenderer.invoke('mode'), setMode: m => ipcRenderer.invoke('setMode', m), onMode: f => { ipcRenderer.on('mode', () => f()); }, browser: s => ipcRenderer.send('browser', s), back: () => ipcRenderer.send('back') });
