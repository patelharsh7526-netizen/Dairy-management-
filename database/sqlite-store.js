'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { runMigrations } = require('./migrations');

const fallbackIfNull = (value, fallback) => value === null || value === undefined ? fallback : value;

class SqliteStore {
  constructor(options = {}) {
    this.userDataDir = options.userDataDir || process.cwd();
    this.dbPath = path.join(this.userDataDir, 'vasna_dairy.sqlite');
    this.sqlJsFactory = options.sqlJsFactory || null;
    this.db = null;
    this.SQL = null;
    this._dirty = false;
  }

  async init() {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    if (!this.SQL) {
      if (this.sqlJsFactory) {
        this.SQL = await this.sqlJsFactory();
      } else {
        const initSqlJs = require('sql.js');
        const wasmDir = path.dirname(require.resolve('sql.js/dist/sql-wasm.wasm'));
        this.SQL = await initSqlJs({
          locateFile: (file) => path.join(wasmDir, file)
        });
      }
    }

    if (fs.existsSync(this.dbPath)) {
      const buf = fs.readFileSync(this.dbPath);
      this.db = new this.SQL.Database(buf);
    } else {
      this.db = new this.SQL.Database();
    }

    runMigrations(this.db);
    this._ensureSyncState();
    this.persist();
    return this;
  }

  _ensureSyncState() {
    const res = this.db.exec('SELECT device_id FROM sync_state WHERE id = 1;');
    if (!res.length || !res[0].values.length) {
      const deviceId = 'win32-' + crypto.randomBytes(6).toString('hex');
      this.db.run(
        `INSERT INTO sync_state (id, device_id, last_sync_at, last_pull_at, status) VALUES (1, ?, NULL, NULL, 'idle');`,
        [deviceId]
      );
    }
  }

  getAutoBackupDir() {
    return path.join(this.userDataDir, 'auto-backups');
  }

  writeAutoBackup(snapshot, nowIso) {
    try {
      const dir = this.getAutoBackupDir();
      fs.mkdirSync(dir, { recursive: true });
      const day = String(nowIso || new Date().toISOString()).slice(0, 10);
      if (snapshot && snapshot.meta) {
        snapshot.meta.lastBackupAt = nowIso;
      }
      const payload = JSON.stringify(snapshot, null, 2);
      fs.writeFileSync(path.join(dir, 'latest_auto_backup.json'), payload, 'utf8');
      fs.writeFileSync(path.join(dir, `auto_backup_${day}.json`), payload, 'utf8');
      // Keep last 15 daily backup files
      const files = fs.readdirSync(dir).filter((f) => /^auto_backup_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
      while (files.length > 15) {
        const old = files.shift();
        try { fs.unlinkSync(path.join(dir, old)); } catch (_) {}
      }
    } catch (_) {}
  }

  persist() {
    if (!this.db) return;
    this._dirty = true;
    const data = this.db.export();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    fs.renameSync(tmpPath, this.dbPath);
    this._dirty = false;
  }

  _queryAll(sql, params = []) {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  _queryOne(sql, params = []) {
    const rows = this._queryAll(sql, params);
    return rows.length ? rows[0] : null;
  }

  hasSnapshot() {
    const row = this._queryOne('SELECT payload FROM settings WHERE id = 1;');
    return Boolean(row && row.payload);
  }

  getMeta(key) {
    const row = this._queryOne('SELECT value FROM app_meta WHERE key = ?;', [key]);
    return row ? row.value : null;
  }

  setMeta(key, value) {
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
      [String(key), String(value), now]
    );
  }

  getSnapshot() {
    const settingsRow = this._queryOne('SELECT payload, updated_at FROM settings WHERE id = 1;');
    if (!settingsRow) return null;

    const settings = JSON.parse(settingsRow.payload);
    const empRows = this._queryAll('SELECT * FROM employees ORDER BY order_no ASC, id ASC;');
    const pfRows = this._queryAll('SELECT year, records_json FROM pf_years;');
    const srRows = this._queryAll('SELECT * FROM sign_register_records ORDER BY serial_no ASC;');
    const slipRows = this._queryAll('SELECT * FROM pos_slips ORDER BY id DESC;');
    const milkRows = this._queryAll('SELECT * FROM pos_milk_sales ORDER BY id DESC;');
    const txRows = this._queryAll('SELECT * FROM transactions ORDER BY tx_date DESC, id DESC;');

    const pfYears = {};
    for (const r of pfRows) {
      pfYears[r.year] = JSON.parse(r.records_json);
    }

    const employees = empRows.map((r) => ({
      id: r.id,
      orderNo: r.order_no,
      nameGu: r.name_gu,
      nameEn: r.name_en,
      bankAccountNo: r.bank_account_no,
      salary: JSON.parse(r.salary_json),
      bonusAmount: r.bonus_amount,
      leave: JSON.parse(r.leave_json),
      pf: JSON.parse(r.pf_json)
    }));

    const signRegisterRecords = srRows.map((r) => ({
      id: r.id,
      serialNo: r.serial_no,
      accountNo: r.account_no,
      memberCode: r.member_code,
      farmerName: r.farmer_name,
      amount: r.amount,
      withdrawAmount: r.withdraw_amount === '' ? '' : Number(r.withdraw_amount)
    }));

    const parseId = (v) => (/^\d+$/.test(String(v)) ? Number(v) : v);

    const slips = slipRows.map((r, idx) => ({
      id: parseId(r.id),
      slipNo: Number(r.slip_no) || (slipRows.length - idx),
      date: r.slip_date,
      slipDate: r.slip_date_on || r.slip_date,
      time: r.time,
      type: r.type,
      text: r.text,
      amount: Number(r.amount)
    })).sort((a, b) => Number(a.slipNo) - Number(b.slipNo));

    const milkSales = milkRows.map((r, idx) => ({
      id: parseId(r.id),
      serialNo: Number(r.serial_no) || (milkRows.length - idx),
      date: r.sale_date,
      time: r.time,
      milkType: r.type || 'ભેંસ',
      paymentType: r.pay || 'cash',
      customerName: r.customer || '',
      liters: Number(r.liters),
      rate: Number(r.rate),
      amount: Number(r.amount),
      isSample: Boolean(r.is_sample)
    })).sort((a, b) => Number(a.serialNo) - Number(b.serialNo));

    const txAsc = txRows.slice().sort((a, b) => String(a.tx_date).localeCompare(String(b.tx_date)) || Number(a.id) - Number(b.id));
    const dayCounts = {};
    const transactions = txAsc.map((r) => {
      const d = String(r.tx_date || '');
      dayCounts[d] = (dayCounts[d] || 0) + 1;
      return {
        id: parseId(r.id),
        entryNo: Number(r.entry_no) || dayCounts[d],
        date: d,
        sabhasadNo: Number(r.sabhasad_no),
        amount: Number(r.amount),
        fee: Number(r.fee)
      };
    });

    const leaveSlabRaw = this.getMeta('leaveSlabTemplate');
    const srRawLinesRaw = this.getMeta('signRegisterRawLines');
    const metaRaw = this.getMeta('metaJson');
    const yearlyRaw = this.getMeta('yearlySnapshots');
    const periodMetaRaw = this.getMeta('payrollPeriodMeta');
    const labelsRaw = this.getMeta('payrollLabels');
    const activePfRaw = this.getMeta('activePfYear');
    const pfInterestRaw = this.getMeta('pfShowInterestPanel');
    const posCountersRaw = this.getMeta('posCounters');
    const txNextIdRaw = this.getMeta('txNextId');
    const updatedAt = this.getMeta('snapshotUpdatedAt') || settingsRow.updated_at || new Date().toISOString();

    const meta = metaRaw ? JSON.parse(metaRaw) : { schema: 'vasna-dairy-unified', version: 2, updatedAt };
    const maxTxId = transactions.reduce((m, t) => Math.max(m, Number(t.id) || 0), 0);
    const maxSlipId = slips.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
    const maxMilkId = milkSales.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
    const posCounters = posCountersRaw ? JSON.parse(posCountersRaw) : { nextSlipNo: maxSlipId + 1, nextMilkNo: maxMilkId + 1, nextMealPassNo: 1 };

    return {
      schema: 'vasna-dairy-unified',
      version: 2,
      updatedAt,
      meta,
      settings,
      modules: {
        payroll: {
          activePfYear: activePfRaw ? Number(activePfRaw) : 2025,
          pfShowInterestPanel: pfInterestRaw === 'true',
          employees,
          pfYears,
          leaveSlabTemplate: leaveSlabRaw ? JSON.parse(leaveSlabRaw) : [],
          yearlySnapshots: yearlyRaw ? JSON.parse(yearlyRaw) : { salaries: {}, bonuses: {}, leaves: {} },
          ...(periodMetaRaw ? { periodMeta: JSON.parse(periodMetaRaw) } : {}),
          ...(labelsRaw ? { labels: JSON.parse(labelsRaw) } : {})
        },
        signRegister: {
          records: signRegisterRecords,
          rawLines: srRawLinesRaw ? JSON.parse(srRawLinesRaw) : []
        },
        pos: {
          counters: posCounters,
          slips,
          milkSales
        },
        transactions: {
          nextId: txNextIdRaw ? Number(txNextIdRaw) : maxTxId + 1,
          records: transactions
        }
      }
    };
  }

  saveSnapshot(snapshot, options = {}) {
    if (!snapshot || !snapshot.settings || !snapshot.modules) {
      throw new Error('Invalid snapshot payload');
    }
    const queueSync = options.queueSync !== false;
    const now = (snapshot.meta && snapshot.meta.updatedAt) || snapshot.updatedAt || new Date().toISOString();
    const m = snapshot.modules;
    const payroll = m.payroll || {};
    const sr = m.signRegister || {};
    const pos = m.pos || {};
    const tx = m.transactions || {};

    this.db.run('BEGIN IMMEDIATE;');
    try {
      this.db.run(
        `INSERT INTO settings (id, payload, updated_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at;`,
        [JSON.stringify(snapshot.settings), now]
      );

      this.db.run('DELETE FROM employees;');
      for (const e of (payroll.employees || [])) {
        this.db.run(
          `INSERT INTO employees (id, order_no, name_gu, name_en, bank_account_no, salary_json, bonus_amount, leave_json, pf_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            Number(e.id),
            Number(e.orderNo || e.id),
            String(e.nameGu || ''),
            String(e.nameEn || ''),
            String(e.bankAccountNo || ''),
            JSON.stringify(e.salary || {}),
            Number(e.bonusAmount || 0),
            JSON.stringify(e.leave || {}),
            JSON.stringify(e.pf || {}),
            now
          ]
        );
      }

      this.db.run('DELETE FROM pf_years;');
      for (const [yr, recs] of Object.entries(payroll.pfYears || {})) {
        this.db.run(
          `INSERT INTO pf_years (year, records_json, updated_at) VALUES (?, ?, ?);`,
          [String(yr), JSON.stringify(recs || {}), now]
        );
      }

      this.db.run('DELETE FROM sign_register_records;');
      for (const r of (sr.records || [])) {
        this.db.run(
          `INSERT INTO sign_register_records (id, serial_no, account_no, member_code, farmer_name, amount, withdraw_amount, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            String(r.id),
            Number(r.serialNo || 0),
            String(r.accountNo || ''),
            String(r.memberCode || ''),
            String(r.farmerName || ''),
            Number(r.amount || 0),
            r.withdrawAmount === '' || r.withdrawAmount == null ? '' : String(r.withdrawAmount),
            now
          ]
        );
      }

      this.db.run('DELETE FROM pos_slips;');
      (pos.slips || []).forEach((s, idx) => {
        this.db.run(
          `INSERT INTO pos_slips (id, slip_no, slip_date, slip_date_on, time, type, text, amount, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            String(s.id),
            Number(fallbackIfNull(s.slipNo, fallbackIfNull(s.no, idx + 1))),
            String(s.date || ''),
            String(s.slipDate || s.date || ''),
            String(s.time || ''),
            String(s.type || ''),
            String(s.text || ''),
            Number(s.amount || 0),
            now
          ]
        );
      });

      this.db.run('DELETE FROM pos_milk_sales;');
      (pos.milkSales || []).forEach((mk, idx) => {
        this.db.run(
          `INSERT INTO pos_milk_sales (id, serial_no, sale_date, time, type, pay, customer, liters, rate, amount, is_sample, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            String(mk.id),
            Number(fallbackIfNull(mk.serialNo, fallbackIfNull(mk.no, idx + 1))),
            String(mk.date || ''),
            String(mk.time || ''),
            String(fallbackIfNull(mk.milkType, fallbackIfNull(mk.type, 'ભેંસ'))),
            String(fallbackIfNull(mk.paymentType, fallbackIfNull(mk.pay, 'cash'))),
            String(fallbackIfNull(mk.customerName, fallbackIfNull(mk.customer, ''))),
            Number(mk.liters || 0),
            Number(mk.rate || 0),
            Number(mk.amount || 0),
            mk.isSample ? 1 : 0,
            now
          ]
        );
      });

      this.db.run('DELETE FROM transactions;');
      const dayCounter = {};
      const sortedTx = (tx.records || []).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || Number(a.entryNo || 0) - Number(b.entryNo || 0) || Number(a.id || 0) - Number(b.id || 0));
      for (const t of sortedTx) {
        const d = String(t.date || '');
        dayCounter[d] = (dayCounter[d] || 0) + 1;
        const eno = Number(t.entryNo) || dayCounter[d];
        t.entryNo = eno;
        this.db.run(
          `INSERT INTO transactions (id, entry_no, tx_date, sabhasad_no, amount, fee, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            String(t.id),
            eno,
            d,
            Number(t.sabhasadNo || 0),
            Number(t.amount || 0),
            Number(t.fee || 0),
            String(t.createdAt || now),
            now
          ]
        );
      }

      this.setMeta('leaveSlabTemplate', JSON.stringify(payroll.leaveSlabTemplate || []));
      this.setMeta('signRegisterRawLines', JSON.stringify(sr.rawLines || []));
      this.setMeta('metaJson', JSON.stringify(snapshot.meta || { schema: 'vasna-dairy-unified', version: 2, updatedAt: now }));
      this.setMeta('yearlySnapshots', JSON.stringify(payroll.yearlySnapshots || { salaries: {}, bonuses: {}, leaves: {} }));
      if (payroll.periodMeta) this.setMeta('payrollPeriodMeta', JSON.stringify(payroll.periodMeta));
      if (payroll.labels) this.setMeta('payrollLabels', JSON.stringify(payroll.labels));
      this.setMeta('activePfYear', String(payroll.activePfYear || 2025));
      this.setMeta('pfShowInterestPanel', String(Boolean(payroll.pfShowInterestPanel)));
      this.setMeta('posCounters', JSON.stringify(pos.counters || { nextSlipNo: 1, nextMilkNo: 1, nextMealPassNo: 1 }));
      this.setMeta('txNextId', String(tx.nextId || 1));
      this.setMeta('snapshotUpdatedAt', now);

      if (queueSync) {
        this._enqueueChangeInternal('snapshot', 'main', 'upsert', snapshot, now);
      }

      this.db.run('COMMIT;');
      this.persist();
      this.writeAutoBackup(snapshot, now);
      return { ok: true, updatedAt: now, autoBackupDir: this.getAutoBackupDir() };
    } catch (err) {
      try { this.db.run('ROLLBACK;'); } catch (_) {}
      throw err;
    }
  }

  _enqueueChangeInternal(entityType, entityId, op, payloadObj, updatedAt) {
    const payload = JSON.stringify(payloadObj);
    const hash = crypto
      .createHash('sha256')
      .update(`${entityType}:${entityId}:${op}:${payload}`)
      .digest('hex')
      .slice(0, 24);
    const clientUuid = `${entityType}-${entityId}-${hash}`;
    this.db.run(
      `INSERT OR IGNORE INTO sync_queue (client_uuid, entity_type, entity_id, op, payload, updated_at, retry_count, last_error)
       VALUES (?, ?, ?, ?, ?, ?, 0, NULL);`,
      [clientUuid, entityType, String(entityId), op, payload, updatedAt]
    );
  }

  getPendingSyncQueue(limit = 20) {
    return this._queryAll(
      'SELECT * FROM sync_queue ORDER BY queue_id ASC LIMIT ?;',
      [limit]
    );
  }

  markSynced(queueId) {
    this.db.run('DELETE FROM sync_queue WHERE queue_id = ?;', [queueId]);
    this.persist();
  }

  markSyncError(queueId, errorMsg) {
    this.db.run(
      'UPDATE sync_queue SET retry_count = retry_count + 1, last_error = ? WHERE queue_id = ?;',
      [String(errorMsg || 'Unknown error'), queueId]
    );
    this.persist();
  }

  getSyncState() {
    const row = this._queryOne('SELECT * FROM sync_state WHERE id = 1;');
    const pendingRow = this._queryOne('SELECT COUNT(*) AS cnt FROM sync_queue;');
    return {
      deviceId: row ? row.device_id : 'unknown',
      lastSyncAt: row ? row.last_sync_at : null,
      lastPullAt: row ? row.last_pull_at : null,
      status: row ? row.status : 'idle',
      pendingCount: pendingRow ? Number(pendingRow.cnt) : 0
    };
  }

  updateSyncState(patch = {}) {
    const cur = this.getSyncState();
    this.db.run(
      `UPDATE sync_state SET last_sync_at = ?, last_pull_at = ?, status = ? WHERE id = 1;`,
      [
        patch.lastSyncAt !== undefined ? patch.lastSyncAt : cur.lastSyncAt,
        patch.lastPullAt !== undefined ? patch.lastPullAt : cur.lastPullAt,
        patch.status !== undefined ? patch.status : cur.status
      ]
    );
    this.persist();
  }

  resetDatabase(defaultSnapshot) {
    this.db.run('DELETE FROM sync_queue;');
    return this.saveSnapshot(defaultSnapshot, { queueSync: true });
  }

  close() {
    if (this.db) {
      if (this._dirty) {
        try {
          this.persist();
        } catch (err) {
          console.error('Failed to persist SQLite database on close:', err);
        }
      }
      try {
        this.db.close();
      } catch (err) {
        console.error('Failed to close SQLite database:', err);
      }
      this.db = null;
      this._dirty = false;
    }
  }
}

module.exports = { SqliteStore };
