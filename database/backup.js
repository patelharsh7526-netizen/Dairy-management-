'use strict';

const fs = require('fs');

function exportBackupJson(store, destPath) {
  const snapshot = store.getSnapshot();
  if (!snapshot) throw new Error('No database snapshot available to export.');
  const payload = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(destPath, payload, 'utf8');
  return { ok: true, path: destPath, bytes: Buffer.byteLength(payload, 'utf8') };
}

function importBackupJson(store, srcPath, normalizeFn) {
  const rawText = fs.readFileSync(srcPath, 'utf8');
  const rawObj = JSON.parse(rawText);
  const normalized = typeof normalizeFn === 'function' ? normalizeFn(rawObj) : rawObj;
  store.saveSnapshot(normalized, { queueSync: true });
  return { ok: true, snapshot: normalized };
}

function exportSqliteFile(store, destPath) {
  store.persist();
  if (!fs.existsSync(store.dbPath)) {
    throw new Error('SQLite database file not found.');
  }
  fs.copyFileSync(store.dbPath, destPath);
  return { ok: true, path: destPath };
}

async function restoreSqliteFile(store, srcPath) {
  if (!fs.existsSync(srcPath)) {
    throw new Error('Selected SQLite backup file does not exist.');
  }
  const buf = fs.readFileSync(srcPath);
  if (buf.slice(0, 15).toString('utf8') !== 'SQLite format 3') {
    throw new Error('Invalid SQLite file header.');
  }
  const tmpRestore = `${store.dbPath}.restore_tmp`;
  fs.writeFileSync(tmpRestore, buf);
  fs.renameSync(tmpRestore, store.dbPath);
  if (store.db) {
    store.db.close();
    store.db = null;
  }
  await store.init();
  return { ok: true, snapshot: store.getSnapshot() };
}

module.exports = {
  exportBackupJson,
  importBackupJson,
  exportSqliteFile,
  restoreSqliteFile
};
