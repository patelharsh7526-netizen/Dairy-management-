'use strict';

const fs = require('fs');
const path = require('path');

const CURRENT_SCHEMA_VERSION = 4;

function getUserVersion(db) {
  const res = db.exec('PRAGMA user_version;');
  if (!res.length || !res[0].values.length) return 0;
  return Number(res[0].values[0][0]) || 0;
}

function addColumnIfMissing(db, table, colDef) {
  const colName = colDef.trim().split(/\s+/)[0];
  const info = db.exec(`PRAGMA table_info(${table});`);
  const cols = info.length ? info[0].values.map((r) => String(r[1])) : [];
  if (!cols.includes(colName)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${colDef};`);
  }
}

function runMigrations(db) {
  const current = getUserVersion(db);
  if (current >= CURRENT_SCHEMA_VERSION) {
    return { from: current, to: current, migrated: false };
  }

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  db.run('BEGIN IMMEDIATE;');
  try {
    if (current < 1) {
      db.run(schemaSql);
    }
    if (current < 2) {
      db.run(schemaSql);
      db.run(
        `INSERT OR IGNORE INTO app_meta (key, value, updated_at) VALUES ('schema', 'vasna-dairy-unified', datetime('now'))`
      );
      db.run(
        `INSERT OR IGNORE INTO app_meta (key, value, updated_at) VALUES ('version', '2', datetime('now'))`
      );
    }
    if (current < 3) {
      addColumnIfMissing(db, 'pos_slips', 'slip_no INTEGER NOT NULL DEFAULT 1');
      addColumnIfMissing(db, 'pos_slips', "slip_date_on TEXT NOT NULL DEFAULT ''");
      addColumnIfMissing(db, 'pos_milk_sales', 'serial_no INTEGER NOT NULL DEFAULT 1');
      addColumnIfMissing(db, 'pos_milk_sales', 'is_sample INTEGER NOT NULL DEFAULT 0');
    }
    if (current < 4) {
      addColumnIfMissing(db, 'transactions', 'entry_no INTEGER NOT NULL DEFAULT 1');
    }
    db.run(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};`);
    db.run('COMMIT;');
    return { from: current, to: CURRENT_SCHEMA_VERSION, migrated: true };
  } catch (err) {
    try { db.run('ROLLBACK;'); } catch (_) {}
    throw err;
  }
}

module.exports = {
  CURRENT_SCHEMA_VERSION,
  getUserVersion,
  runMigrations
};
