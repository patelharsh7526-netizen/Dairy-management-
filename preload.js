'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  loadDB: () => ipcRenderer.invoke('db:load'),
  saveDB: (snapshot) => ipcRenderer.invoke('db:save', snapshot),
  saveDBSync: (snapshot) => ipcRenderer.sendSync('db:save-sync', snapshot),
  resetDB: (defaultSnapshot) => ipcRenderer.invoke('db:reset', defaultSnapshot),
  openAutoBackupFolder: () => ipcRenderer.invoke('db:open-auto-backups'),
  exportBackupJson: () => ipcRenderer.invoke('db:export-json'),
  exportSqliteFile: () => ipcRenderer.invoke('db:export-sqlite'),
  restoreSqliteFile: () => ipcRenderer.invoke('db:restore-sqlite'),
  printSilent: (opts) => ipcRenderer.invoke('print:silent', opts),
  sendEmailWebhook: (data) => ipcRenderer.invoke('email:send-webhook', data),
  cloud: {
    getStatus: () => ipcRenderer.invoke('cloud:get-status'),
    configure: (cfg) => ipcRenderer.invoke('cloud:configure', cfg),
    testConnection: (cfg) => ipcRenderer.invoke('cloud:test-connection', cfg),
    signIn: (creds) => ipcRenderer.invoke('cloud:sign-in', creds),
    signOut: () => ipcRenderer.invoke('cloud:sign-out'),
    syncNow: () => ipcRenderer.invoke('cloud:sync-now'),
    onStatusChanged: (cb) => {
      const listener = (_evt, status) => cb(status);
      ipcRenderer.on('cloud:status-changed', listener);
      return () => ipcRenderer.removeListener('cloud:status-changed', listener);
    }
  }
});
