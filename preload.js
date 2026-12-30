const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kcadNative', {
  saveFile: (name, text, b64) => ipcRenderer.invoke('kcad:save', name, text, b64),
  printPdf: (name, html) => ipcRenderer.invoke('kcad:pdf', name, html),
  listDir: kind => ipcRenderer.invoke('kcad:listdir', kind),
  readFile: p => ipcRenderer.invoke('kcad:readfile', p),
  winCtl: act => ipcRenderer.invoke('kcad:winctl', act),
  openBackup: () => ipcRenderer.invoke('kcad:openbackup'),
  packStatus: () => ipcRenderer.invoke('kcad:pack-status'),
  exportPack: () => ipcRenderer.invoke('kcad:pack-export'),
  importPack: () => ipcRenderer.invoke('kcad:pack-import'),
  cancelPack: () => ipcRenderer.invoke('kcad:pack-cancel'),
  onPackProgress: cb => ipcRenderer.on('kcad:pack-progress', (e, p) => cb(p)),
});
