-- Vasna Dairy Unified — SQLite Schema (v2)
-- Stored in Electron app.getPath('userData')/vasna_dairy.sqlite

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY,
  order_no INTEGER NOT NULL,
  name_gu TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  bank_account_no TEXT NOT NULL DEFAULT '',
  salary_json TEXT NOT NULL,
  bonus_amount REAL NOT NULL DEFAULT 0,
  leave_json TEXT NOT NULL,
  pf_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pf_years (
  year TEXT PRIMARY KEY,
  records_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sign_register_records (
  id TEXT PRIMARY KEY,
  serial_no INTEGER NOT NULL,
  account_no TEXT NOT NULL DEFAULT '',
  member_code TEXT NOT NULL DEFAULT '',
  farmer_name TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  withdraw_amount TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pos_slips (
  id TEXT PRIMARY KEY,
  slip_no INTEGER NOT NULL DEFAULT 1,
  slip_date TEXT NOT NULL,
  slip_date_on TEXT NOT NULL DEFAULT '',
  time TEXT NOT NULL,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pos_slips_date ON pos_slips(slip_date);

CREATE TABLE IF NOT EXISTS pos_milk_sales (
  id TEXT PRIMARY KEY,
  serial_no INTEGER NOT NULL DEFAULT 1,
  sale_date TEXT NOT NULL,
  time TEXT NOT NULL,
  type TEXT NOT NULL,
  pay TEXT NOT NULL,
  customer TEXT NOT NULL DEFAULT '',
  liters REAL NOT NULL DEFAULT 0,
  rate REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pos_milk_date ON pos_milk_sales(sale_date);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  entry_no INTEGER NOT NULL DEFAULT 1,
  tx_date TEXT NOT NULL,
  sabhasad_no INTEGER NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  fee REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(tx_date);
CREATE INDEX IF NOT EXISTS idx_tx_sabhasad ON transactions(sabhasad_no);

CREATE TABLE IF NOT EXISTS sync_queue (
  queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_uuid TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  device_id TEXT NOT NULL,
  last_sync_at TEXT,
  last_pull_at TEXT,
  status TEXT NOT NULL DEFAULT 'idle'
);
