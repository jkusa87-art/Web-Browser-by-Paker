'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', {
  call: (cmd, ...a) => ipcRenderer.invoke('ui', cmd, ...a),
  on: (f) => ipcRenderer.on('ui', (e, name, data) => f(name, data)),
});
contextBridge.exposeInMainWorld('paker', { openUrl: (u) => { ipcRenderer.invoke('ui', 'open', String(u)); } });
contextBridge.exposeInMainWorld('pakerFolder', (a) => ipcRenderer.invoke('paker-folder', a));
