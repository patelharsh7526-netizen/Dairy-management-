'use strict';

const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { URL } = require('url');
const { SqliteStore } = require('./database/sqlite-store');
const {
  exportBackupJson,
  importBackupJson,
  exportSqliteFile,
  restoreSqliteFile
} = require('./database/backup');
const { SupabaseClient } = require('./cloud/supabase-client');
const { SyncEngine } = require('./cloud/sync-engine');

let mainWindow = null;
let store = null;
let supabaseClient = null;
let syncEngine = null;

function parseEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function getCloudConfigPath() {
  return path.join(app.getPath('userData'), 'cloud-config.json');
}

function getCloudSessionPath() {
  return path.join(app.getPath('userData'), 'cloud-session.json');
}

function loadCloudConfig() {
  const envFromApp = parseEnvFile(path.join(app.getAppPath(), '.env'));
  const envFromUser = parseEnvFile(path.join(app.getPath('userData'), '.env'));
  let saved = {};
  const cfgPath = getCloudConfigPath();
  if (fs.existsSync(cfgPath)) {
    try { saved = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch (_) {}
  }
  return {
    url: saved.url || envFromUser.SUPABASE_URL || envFromApp.SUPABASE_URL || process.env.SUPABASE_URL || 'https://wsuyzeaxozegeqjdfbvb.supabase.co',
    anonKey: saved.anonKey || envFromUser.SUPABASE_ANON_KEY || envFromApp.SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_QzY18wmGFDWMEX7E0TAv8g_WNJW1eF1'
  };
}

function saveCloudConfig(cfg) {
  fs.writeFileSync(getCloudConfigPath(), JSON.stringify({ url: cfg.url || '', anonKey: cfg.anonKey || '' }, null, 2), 'utf8');
}

function loadCloudSession() {
  const sessPath = getCloudSessionPath();
  if (!fs.existsSync(sessPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(sessPath, 'utf8'));
  } catch (_) {
    return null;
  }
}

function saveCloudSession(session) {
  const sessPath = getCloudSessionPath();
  if (!session) {
    if (fs.existsSync(sessPath)) fs.unlinkSync(sessPath);
    return;
  }
  fs.writeFileSync(sessPath, JSON.stringify(session, null, 2), 'utf8');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 680,
    title: 'Dairy Manager • વાસણા (બો) દુધ ઉ.સ.મં.લિ.',
    icon: path.join(__dirname, 'src', 'assets', 'icon.png'),
    backgroundColor: '#f1f5f9',
    minimizable: true,
    maximizable: true,
    resizable: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:get-info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    arch: process.arch,
    platform: process.platform,
    userDataDir: app.getPath('userData'),
    dbPath: store ? store.dbPath : null
  }));

  ipcMain.handle('db:load', () => {
    if (!store) throw new Error('SQLite store not initialized');
    return store.getSnapshot();
  });

  ipcMain.handle('db:save', (_event, snapshot) => {
    if (!store) throw new Error('SQLite store not initialized');
    return store.saveSnapshot(snapshot, { queueSync: true });
  });

  ipcMain.on('db:save-sync', (event, snapshot) => {
    try {
      if (!store) throw new Error('SQLite store not initialized');
      event.returnValue = store.saveSnapshot(snapshot, { queueSync: true });
    } catch (err) {
      event.returnValue = { ok: false, error: err.message };
    }
  });

  ipcMain.handle('db:reset', (_event, defaultSnapshot) => {
    if (!store) throw new Error('SQLite store not initialized');
    return store.resetDatabase(defaultSnapshot);
  });

  ipcMain.handle('db:open-auto-backups', async () => {
    if (!store) return { ok: false };
    const dir = store.getAutoBackupDir();
    fs.mkdirSync(dir, { recursive: true });
    await shell.openPath(dir);
    return { ok: true, path: dir };
  });

  ipcMain.handle('db:export-json', async () => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Unified Database Backup (.json)',
      defaultPath: `vasna_dairy_unified_backup_${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    return exportBackupJson(store, res.filePath);
  });

  ipcMain.handle('db:export-sqlite', async () => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export SQLite Database (.sqlite)',
      defaultPath: `vasna_dairy_${new Date().toISOString().slice(0, 10)}.sqlite`,
      filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    return exportSqliteFile(store, res.filePath);
  });

  ipcMain.handle('db:restore-sqlite', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore SQLite Database (.sqlite)',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
    });
    if (res.canceled || !res.filePaths || !res.filePaths.length) return { canceled: true };
    return restoreSqliteFile(store, res.filePaths[0]);
  });

  ipcMain.handle('print:silent', (event, opts) => {
    if (opts && opts.html) {
      return new Promise((resolve) => {
        let printWindow = null;
        let completed = false;
        const complete = (result) => {
          if (completed) return;
          completed = true;
          if (printWindow && !printWindow.isDestroyed()) printWindow.close();
          resolve(result);
        };
        const cssVars = opts.cssVars && typeof opts.cssVars === 'object' ? opts.cssVars : {};
        const slipWidth = Math.min(Number(cssVars.w) || 66, 66);
        const cssValue = (name, fallback) => {
          const raw = cssVars[name];
          if (raw === undefined || raw === null || raw === '') return fallback;
          const value = Number(raw);
          return Number.isFinite(value) ? value : fallback;
        };
        const fallbackToDialog = (failureReason) => {
          if (!printWindow || printWindow.isDestroyed()) {
            complete({ ok: false, silent: true, error: failureReason || 'Print window was closed' });
            return;
          }
          try {
            printWindow.webContents.print(
              { silent: false, printBackground: false, margins: { marginType: 'none' } },
              (ok, reason) => {
                complete({ ok, silent: false, error: ok ? null : (reason || failureReason) });
              }
            );
          } catch (err) {
            complete({ ok: false, silent: false, error: err.message || failureReason });
          }
        };

        try {
          const documentHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
@page{size:80mm auto;margin:0;}
html,body{background:#fff!important;color:#000!important;margin:0!important;padding:0!important}
#pos-print-area{display:block;width:100%;box-sizing:border-box;padding:1mm 2mm 2mm;background:#fff;color:#000;--w:${slipWidth};--sn:${cssValue('sn', 15)}px;--sa:${cssValue('sa', 46)}px;--sl:${cssValue('sl', 22)}px;--wl:${cssValue('wl', 700)};--sd:${cssValue('sd', 12)}px}
.pos-slip-box,.pos-rec-box{width:calc(var(--w)*1mm);max-width:66mm;box-sizing:border-box;margin:0 auto;border:2px solid #000;padding:2.5mm;color:#000;font-family:"Noto Sans Gujarati","Inter",sans-serif;text-align:center}
.pos-slip-box .pn{font-size:var(--sn);font-weight:700;border-bottom:1.5px solid #000;padding-bottom:2mm;margin-bottom:2mm}
.pos-slip-box .pam{display:flex;align-items:center;justify-content:center;gap:4px;font-size:var(--sa);font-weight:800;line-height:1.1;margin:2mm 0 1mm}
.pos-slip-box .pl{font-size:var(--sl);font-weight:var(--wl);margin:1.5mm 0 2.5mm}
.pos-slip-box .pd{display:flex;justify-content:space-between;font-size:var(--sd);font-weight:600;border-top:1.5px solid #000;padding-top:2mm}
.pos-rec-box{text-align:left}
.pos-rec-box .rt{text-align:center;font-weight:800;font-size:var(--sn);border-bottom:2px solid #000;padding-bottom:2mm;margin-bottom:2mm}
.pos-rec-box .rw{display:flex;justify-content:space-between;font-size:14px;padding:1mm 0}
.pos-rec-box .rw.tot{border-top:2px solid #000;margin-top:2mm;padding-top:2mm;font-weight:800;font-size:16px}
</style>
</head>
<body><div id="pos-print-area">${opts.html}</div></body>
</html>`;
          printWindow = new BrowserWindow({
            show: false,
            width: 320,
            height: 480,
            backgroundColor: '#ffffff',
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: false
            }
          });
          printWindow.webContents.once('did-finish-load', () => {
            try {
              printWindow.webContents.print(
                { silent: true, printBackground: false, margins: { marginType: 'none' } },
                (success, failureReason) => {
                  if (success) {
                    complete({ ok: true, silent: true });
                  } else {
                    fallbackToDialog(failureReason);
                  }
                }
              );
            } catch (err) {
              fallbackToDialog(err.message);
            }
          });
          printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(documentHtml)}`)
            .catch((err) => complete({ ok: false, error: err.message }));
        } catch (err) {
          complete({ ok: false, error: err.message });
        }
      });
    }

    return new Promise((resolve) => {
      try {
        event.sender.print(
          { silent: true, printBackground: true },
          (success, failureReason) => {
            if (success) {
              resolve({ ok: true, silent: true });
            } else {
              // Fallback to standard print dialog if no default silent printer is configured
              event.sender.print({ silent: false, printBackground: true }, (ok2, reason2) => {
                resolve({ ok: ok2, silent: false, error: ok2 ? null : (reason2 || failureReason) });
              });
            }
          }
        );
      } catch (err) {
        resolve({ ok: false, error: err.message });
      }
    });
  });

  ipcMain.handle('cloud:get-status', () => {
    return {
      ...syncEngine.getStatus(),
      url: supabaseClient.url || '',
      hasAnonKey: Boolean(supabaseClient.anonKey)
    };
  });

  ipcMain.handle('cloud:test-connection', async (_event, cfg) => {
    if (cfg && cfg.url) {
      const temp = new SupabaseClient({ url: cfg.url, anonKey: cfg.anonKey || supabaseClient.anonKey });
      return temp.testConnection();
    }
    return supabaseClient.testConnection();
  });

  ipcMain.handle('cloud:configure', (_event, { url, anonKey }) => {
    supabaseClient.configure({ url, anonKey });
    saveCloudConfig({ url: supabaseClient.url, anonKey: supabaseClient.anonKey });
    return syncEngine.getStatus();
  });

  ipcMain.handle('cloud:sign-in', async (_event, { email, password }) => {
    const session = await supabaseClient.signInWithPassword(email, password);
    saveCloudSession(session);
    const syncRes = await syncEngine.syncNow({ reason: 'sign-in' });
    return { ok: true, status: syncEngine.getStatus(), sync: syncRes };
  });

  ipcMain.handle('cloud:sign-out', async () => {
    await supabaseClient.signOut();
    saveCloudSession(null);
    return { ok: true, status: syncEngine.getStatus() };
  });

  ipcMain.handle('email:send-webhook', async (_event, { url, payload }) => {
    if (!url || !/^https:\/\//i.test(url)) {
      throw new Error('Google Apps Script URL must start with https://');
    }
    const bodyStr = JSON.stringify(payload || {});
    const postWithRedirects = (targetUrl, method, body, redirectsLeft = 5) =>
      new Promise((resolve, reject) => {
        const u = new URL(targetUrl);
        const headers = method === 'POST'
          ? { 'Content-Type': 'text/plain;charset=utf-8', 'Content-Length': Buffer.byteLength(body, 'utf8') }
          : {};
        const req = https.request(
          {
            protocol: u.protocol,
            hostname: u.hostname,
            port: u.port || 443,
            path: u.pathname + u.search,
            method,
            headers,
            rejectUnauthorized: true
          },
          (res) => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirectsLeft > 0) {
              res.resume();
              const nextMethod = res.statusCode === 307 || res.statusCode === 308 ? method : 'GET';
              const nextBody = nextMethod === 'POST' ? body : null;
              return resolve(postWithRedirects(res.headers.location, nextMethod, nextBody, redirectsLeft - 1));
            }
            const chunks = [];
            res.on('data', (d) => chunks.push(d));
            res.on('end', () => {
              const raw = Buffer.concat(chunks).toString('utf8');
              if (res.statusCode >= 200 && res.statusCode < 400) {
                resolve({ ok: true, status: res.statusCode, response: raw });
              } else {
                reject(new Error(`HTTP ${res.statusCode}: ${raw.slice(0, 160)}`));
              }
            });
          }
        );
        req.setTimeout(30000, () => req.destroy(new Error('Email request timed out after 30s')));
        req.on('error', reject);
        if (method === 'POST' && body) req.write(body);
        req.end();
      });
    return postWithRedirects(url, 'POST', bodyStr);
  });

  ipcMain.handle('cloud:sync-now', async () => {
    const res = await syncEngine.syncNow({ reason: 'manual' });
    if (supabaseClient.session) saveCloudSession(supabaseClient.session);
    return res;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    store = new SqliteStore({ userDataDir: app.getPath('userData') });
    await store.init();

    const cloudCfg = loadCloudConfig();
    const cloudSession = loadCloudSession();
    supabaseClient = new SupabaseClient({
      url: cloudCfg.url,
      anonKey: cloudCfg.anonKey,
      session: cloudSession
    });

    syncEngine = new SyncEngine({
      store,
      client: supabaseClient,
      onStatusChange: (status) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('cloud:status-changed', status);
        }
      }
    });

    registerIpcHandlers();
    createWindow();
    syncEngine.startAutoSync(60000);
  });

  app.on('window-all-closed', () => {
    try {
      if (syncEngine) syncEngine.stopAutoSync();
    } catch (err) {
      console.error('Failed to stop automatic sync on app close:', err);
    }
    try {
      if (store) store.close();
    } catch (err) {
      console.error('Failed to close database store on app close:', err);
    }
    if (process.platform !== 'darwin') app.quit();
  });
}
