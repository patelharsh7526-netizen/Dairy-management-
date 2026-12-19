'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const EventEmitter = require('events');
const { SupabaseClient } = require('../cloud/supabase-client');
const { SyncEngine, resolveSnapshotConflict } = require('../cloud/sync-engine');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;

function test(name, fn) {
  try {
    const res = fn();
    if (res && typeof res.then === 'function') {
      return res.then(() => {
        console.log(`  [PASS] ${name}`);
        passed++;
      });
    }
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
  return Promise.resolve();
}

async function run() {
  console.log('=== Vasna Dairy Manager (Win7 32-bit Electron) Test Suite ===');

  await test('Project structure & required files exist', () => {
    const required = [
      'index.html',
      'main.js',
      'preload.js',
      'package.json',
      'package-lock.json',
      'README.md',
      'build/icon.ico',
      'src/assets/icon.png',
      'src/css/theme.css',
      'src/css/layout.css',
      'src/css/print.css',
      'src/js/core.js',
      'src/js/payroll.js',
      'src/js/sign-register.js',
      'src/js/pos.js',
      'src/js/transactions.js',
      'src/js/settings.js',
      'src/js/app.js',
      'database/schema.sql',
      'database/migrations.js',
      'database/sqlite-store.js',
      'database/backup.js',
      'cloud/supabase-client.js',
      'cloud/sync-engine.js',
      'cloud/supabase-schema.sql',
      '.github/workflows/build-win32.yml'
    ];
    for (const rel of required) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required file: ${rel}`);
    }
  });

  await test('package.json targets Windows 7 32-bit (ia32) ONLY with pinned Electron 22.3.27', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.devDependencies.electron, '22.3.27');
    assert.strictEqual(pkg.scripts['build:win32'], 'electron-builder --win nsis --ia32');
    assert.deepStrictEqual(pkg.build.win.target[0].arch, ['ia32']);
    assert.strictEqual(pkg.build.win.target[0].target, 'nsis');
    assert.strictEqual(pkg.build.nsis.artifactName, 'MyDesktopApp-Setup-Windows7-32bit.exe');
    assert.ok(!JSON.stringify(pkg.build).includes('x64'), 'Must not include x64 target');
  });

  await test('Security checks: contextIsolation, no nodeIntegration, HTTPS TLS enforced', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
    const preloadSrc = fs.readFileSync(path.join(ROOT, 'preload.js'), 'utf8');
    const supaSrc = fs.readFileSync(path.join(ROOT, 'cloud/supabase-client.js'), 'utf8');
    assert.ok(mainSrc.includes('contextIsolation: true'));
    assert.ok(mainSrc.includes('nodeIntegration: false'));
    assert.ok(mainSrc.includes('db:save-sync'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'src/js/core.js'), 'utf8').includes('window.electronAPI.saveDB(DB)'));
    assert.ok(fs.readFileSync(path.join(ROOT, 'src/js/sign-register.js'), 'utf8').includes('srOriginalFile=file;'));
    assert.ok(preloadSrc.includes('contextBridge.exposeInMainWorld'));
    assert.ok(!supaSrc.includes('rejectUnauthorized: false'), 'TLS validation must never be disabled');
    assert.ok(!supaSrc.includes('service_role'), 'Admin key must never appear in client code');
  });

  await test('Frontend calculations preserved: Salary, Leave Pay, Bonus, Sabhasad Fee', () => {
    const coreSrc = fs.readFileSync(path.join(ROOT, 'src/js/core.js'), 'utf8');
    const payrollSrc = fs.readFileSync(path.join(ROOT, 'src/js/payroll.js'), 'utf8');
    const posSrc = fs.readFileSync(path.join(ROOT, 'src/js/pos.js'), 'utf8');
    const srSrc = fs.readFileSync(path.join(ROOT, 'src/js/sign-register.js'), 'utf8');
    const txSrc = fs.readFileSync(path.join(ROOT, 'src/js/transactions.js'), 'utf8');
    const setSrc = fs.readFileSync(path.join(ROOT, 'src/js/settings.js'), 'utf8');

    // Minimal browser stub for core.js + payroll.js evaluation
    const sandbox = {
      window: {},
      document: { documentElement: { setAttribute() {}, style: { setProperty() {} } }, querySelectorAll: () => [], getElementById: () => null },
      localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } },
      console,
      Date,
      Math,
      JSON,
      Number,
      String,
      Array,
      Object,
      parseInt,
      parseFloat,
      isNaN,
      Blob: class Blob { constructor(a) { this.size = String(a[0]||'').length; } }
    };
    vm.createContext(sandbox);
    vm.runInContext(coreSrc, sandbox);
    vm.runInContext(payrollSrc, sandbox);
    vm.runInContext(posSrc, sandbox);
    vm.runInContext(srSrc, sandbox);
    vm.runInContext(txSrc, sandbox);
    vm.runInContext(setSrc, sandbox);
    const api = vm.runInContext("({ P, round2, calcSalary, calcLeave, calcTxFee, getEmpYearSal, salPeriodKey })", sandbox);

    // 1. Salary calculation
    const emp = api.P().employees[0];
    const sal = api.calcSalary(emp);
    assert.strictEqual(sal.gross, emp.salary.basic + emp.salary.allowance + emp.salary.bmc);
    assert.strictEqual(sal.pfE, api.round2((emp.salary.basic + emp.salary.allowance) * 12 / 100));
    assert.strictEqual(sal.net, sal.gross - emp.salary.loan - emp.salary.tax - sal.pfE);

    // 2. Leave calculation
    const lv = api.calcLeave(emp);
    const expectedTotal = emp.leave.periods.reduce((s, x) => s + Number(x.months) * (Number(x.basic) + Number(x.allowance)), 0);
    assert.strictEqual(lv.total, expectedTotal);
    assert.strictEqual(lv.daily, expectedTotal / 365);
    assert.strictEqual(lv.pay, lv.daily * emp.leave.days);

    // 3. Sabhasad Tx fee (0.5%, cap ₹20)
    assert.strictEqual(api.calcTxFee(0), 0);
    assert.strictEqual(api.calcTxFee(1000), 5);
    assert.strictEqual(api.calcTxFee(10000), 20);

    // 4. Year-by-year Salary Sheet isolation (editing 2027 must not overwrite 2026)
    const pObj = api.P();
    const base2026 = api.getEmpYearSal(emp.id, 2026).basic;
    pObj.yearlySnapshots.salaries['2027'] = { [String(emp.id)]: { ...api.getEmpYearSal(emp.id, 2026), basic: base2026 + 500 } };
    assert.strictEqual(api.getEmpYearSal(emp.id, 2026).basic, base2026);
    assert.strictEqual(api.getEmpYearSal(emp.id, 2027).basic, base2026 + 500);
    assert.strictEqual(api.calcSalary(emp, 2027).gross, api.calcSalary(emp, 2026).gross + 500);
    pObj.yearlySnapshots.salaries[api.salPeriodKey(2024, 0)] = { [String(emp.id)]: { ...api.getEmpYearSal(emp.id, 2024), basic: 3000 } };
    assert.strictEqual(api.getEmpYearSal(emp.id, 2024, 0).basic, 3000);
    assert.notStrictEqual(api.getEmpYearSal(emp.id, 2024, 1).basic, 3000);
    const views = vm.runInContext('({ vPayrollDash, vPayrollSalary, vPayrollLeave, vSignRegister, vPosSlips, vPosSummary, vTxEntry, vTxSummary, vSettings })', sandbox);
    Object.entries(views).forEach(([name, fn]) => {
      const out = fn();
      assert.ok(typeof out === 'string' && out.length > 50, `${name} failed to render`);
    });
    // 5. Sabhasad Transaction Register sorting (Ascending / Descending across views)
    const txSortTest = vm.runInContext(`(() => {
      txView = 'members'; txSort = 'amount'; txSortAsc = false;
      const htmlDesc = vTxSummary();
      txSort = 'sabhasadNo'; txSortAsc = true;
      const htmlAsc = vTxSummary();
      txView = 'daily'; txSort = 'default'; txSortAsc = true;
      return {
        hasDescBtn: htmlDesc.includes('▼ Descending'),
        hasAscBtn: htmlAsc.includes('▲ Ascending'),
        hasSortSelect: htmlDesc.includes('id="tx-sort"') && htmlDesc.includes('data-tx-sort="sabhasadNo"')
      };
    })()`, sandbox);
    assert.ok(txSortTest.hasDescBtn && txSortTest.hasAscBtn && txSortTest.hasSortSelect, 'Transaction sorting UI check failed');
  });

  await test('Cloud client rejects non-HTTPS URLs & SyncEngine resolves multi-device conflicts', () => {
    const client = new SupabaseClient();
    assert.throws(() => client.configure({ url: 'http://insecure.example.com', anonKey: 'abc' }), /HTTPS/i);
    client.configure({ url: 'https://demo.supabase.co', anonKey: 'anon-key' });
    assert.strictEqual(client.isConfigured(), true);

    const localSnap = {
      schema: 'vasna-dairy-unified',
      version: 2,
      updatedAt: '2026-11-23T05:00:00.000Z',
      settings: {},
      modules: {
        pos: { slips: [{ id: 's1', amount: 5 }], milkSales: [] },
        transactions: { records: [{ id: 't1', amount: 1000, createdAt: '2026-11-23T05:00:00.000Z' }] }
      }
    };
    const remoteSnap = {
      schema: 'vasna-dairy-unified',
      version: 2,
      updatedAt: '2026-11-23T06:00:00.000Z',
      settings: {},
      modules: {
        pos: { slips: [{ id: 's2', amount: 10 }], milkSales: [] },
        transactions: { records: [{ id: 't2', amount: 2000, createdAt: '2026-11-23T06:00:00.000Z' }] }
      }
    };
    const res = resolveSnapshotConflict(localSnap, remoteSnap);
    assert.strictEqual(res.winner, 'remote-merged');
    assert.strictEqual(res.merged.modules.pos.slips.length, 2);
    assert.strictEqual(res.merged.modules.transactions.records.length, 2);
  });

  await test('Supabase publishable keys omit anon Bearer auth while snapshot calls use the session token', async () => {
    const requests = [];
    const transport = (options, callback) => {
      requests.push(options);
      const req = new EventEmitter();
      req.setTimeout = () => {};
      req.write = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        callback(res);
        const body = options.path.indexOf('/token?') !== -1
          ? JSON.stringify({ access_token: 'session-token', refresh_token: 'refresh-token', user: { id: 'user-1' } })
          : options.path.indexOf('/dairy_snapshots') !== -1 && options.method === 'GET' ? '[]' : '{}';
        process.nextTick(() => {
          res.emit('data', Buffer.from(body));
          res.emit('end');
        });
      };
      req.destroy = (err) => req.emit('error', err);
      return req;
    };
    const client = new SupabaseClient({
      url: 'https://demo.supabase.co',
      anonKey: 'sb_publishable_example',
      session: { access_token: 'old-session-token', user: { id: 'user-1' } },
      transport
    });

    await client.testConnection();
    assert.strictEqual(requests[0].headers.apikey, 'sb_publishable_example');
    assert.strictEqual(requests[0].headers.Authorization, undefined);

    await client.signInWithPassword('operator@example.com', 'password');
    assert.strictEqual(requests[1].headers.apikey, 'sb_publishable_example');
    assert.strictEqual(requests[1].headers.Authorization, undefined);

    await client.refreshSession();
    assert.strictEqual(requests[2].headers.apikey, 'sb_publishable_example');
    assert.strictEqual(requests[2].headers.Authorization, undefined);

    await client.fetchLatestSnapshot('user-1');
    assert.strictEqual(requests[3].headers.Authorization, 'Bearer session-token');

    await client.upsertSnapshot({
      userId: 'user-1',
      deviceId: 'device-1',
      clientUuid: 'client-1',
      updatedAt: new Date().toISOString(),
      snapshot: {}
    });
    assert.strictEqual(requests[4].headers.Authorization, 'Bearer session-token');

    const jwtClient = new SupabaseClient({
      url: 'https://demo.supabase.co',
      anonKey: 'eyJhbGciOi_example',
      transport
    });
    await jwtClient.testConnection();
    assert.strictEqual(requests[5].headers.Authorization, 'Bearer eyJhbGciOi_example');
  });

  await test('SQLite store & SyncEngine integration (sql.js when installed)', async () => {
    let hasSqlJs = false;
    try {
      require.resolve('sql.js');
      hasSqlJs = true;
    } catch (_) {}

    if (!hasSqlJs) {
      console.log('    (Note: sql.js not installed in offline sandbox; skipping live WASM DB write test—will run in GitHub Actions after npm install)');
      return;
    }

    const os = require('os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vasna-db-test-'));
    const { SqliteStore } = require('../database/sqlite-store');
    const store = new SqliteStore({ userDataDir: tmpDir });
    await store.init();

    const snap = {
      schema: 'vasna-dairy-unified',
      version: 2,
      updatedAt: new Date().toISOString(),
      settings: { society: { nameEn: 'VASNA' } },
      modules: {
        payroll: { employees: [{ id: 1, orderNo: 1, nameGu: 'Test', salary: { basic: 1000 } }], pfYears: {}, leaveSlabTemplate: [] },
        signRegister: { records: [], rawLines: [] },
        pos: { counters: { nextSlipNo: 2, nextMilkNo: 2, nextMealPassNo: 1 }, slips: [{ id: 101, slipNo: 1, date: '2026-11-23', slipDate: '2026-11-23', time: '10:00', type: 'Slip 1', text: 'Test', amount: 5 }], milkSales: [{ id: 201, serialNo: 1, date: '2026-11-23', time: '08:00', milkType: 'ભેંસ', paymentType: 'cash', customerName: '', liters: 2.5, rate: 90, amount: 225, isSample: false }] },
        transactions: { nextId: 2, records: [{ id: 1, date: '2026-11-23', sabhasadNo: 1, amount: 1000, fee: 5, createdAt: '2026-11-23T10:00:00Z' }] }
      }
    };

    store.saveSnapshot(snap);
    store.close();
    const reopened = new SqliteStore({ userDataDir: tmpDir });
    await reopened.init();
    const loaded = reopened.getSnapshot();
    assert.strictEqual(loaded.modules.transactions.records.length, 1);
    assert.strictEqual(loaded.modules.transactions.records[0].id, 1);
    assert.strictEqual(loaded.modules.pos.slips[0].slipNo, 1);
    assert.strictEqual(loaded.modules.pos.milkSales[0].serialNo, 1);
    assert.strictEqual(loaded.modules.pos.milkSales[0].milkType, 'ભેંસ');
    assert.strictEqual(loaded.modules.pos.milkSales[0].paymentType, 'cash');
    assert.strictEqual(reopened.getPendingSyncQueue().length, 1);
    reopened.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await test('SQLite store skips clean close export and writes typed-array views correctly', () => {
    const os = require('os');
    const { SqliteStore } = require('../database/sqlite-store');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vasna-close-test-'));
    try {
      const store = new SqliteStore({ userDataDir: tmpDir });
      let exportCalls = 0;
      let closeCalls = 0;
      store.db = {
        export() {
          exportCalls++;
          return new Uint8Array([90, 1, 2, 91]).subarray(1, 3);
        },
        close() { closeCalls++; }
      };

      store.close();
      assert.strictEqual(exportCalls, 0, 'A clean database should not be exported on close');
      assert.strictEqual(closeCalls, 1);
      assert.strictEqual(store.db, null);

      store.db = {
        export() {
          exportCalls++;
          return new Uint8Array([90, 1, 2, 91]).subarray(1, 3);
        },
        close() { closeCalls++; }
      };
      store._dirty = true;
      store.close();
      assert.strictEqual(exportCalls, 1, 'A dirty database should be exported once on close');
      assert.strictEqual(closeCalls, 2);
      assert.deepStrictEqual(Array.from(fs.readFileSync(store.dbPath)), [1, 2]);
      assert.strictEqual(store._dirty, false);
    } finally {
      const dbPath = path.join(tmpDir, 'vasna_dairy.sqlite');
      if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
      fs.rmdirSync(tmpDir);
    }
  });

  console.log(`\nCompleted: ${passed} test(s) passed.`);
  if (process.exitCode) process.exit(process.exitCode);
}

run();
