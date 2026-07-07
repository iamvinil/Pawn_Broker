import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'pawn_broker.sqlite');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  initSchema(_db);
  return _db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    -- Customers
    CREATE TABLE IF NOT EXISTS customers (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT    NOT NULL,
      phone     TEXT,
      created_at TEXT   NOT NULL DEFAULT (datetime('now'))
    );

    -- Chart of Accounts
    CREATE TABLE IF NOT EXISTS accounts (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT    NOT NULL UNIQUE,
      name TEXT    NOT NULL,
      type TEXT    NOT NULL CHECK(type IN ('Asset','Liability','Income','Expense'))
    );

    -- Loans
    CREATE TABLE IF NOT EXISTS loans (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id           INTEGER NOT NULL REFERENCES customers(id),
      loan_date             TEXT    NOT NULL,
      loan_amount           REAL    NOT NULL,
      interest_rate_per_month REAL  NOT NULL,
      payment_mode          TEXT    NOT NULL CHECK(payment_mode IN ('Cash','Bank')),
      status                TEXT    NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','CLOSED')),
      created_at            TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Pledged Items (1-to-1 with loans)
    CREATE TABLE IF NOT EXISTS pledged_items (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id         INTEGER NOT NULL UNIQUE REFERENCES loans(id),
      item_name       TEXT    NOT NULL,
      gross_weight    REAL    NOT NULL,
      stone_weight    REAL    NOT NULL DEFAULT 0,
      net_weight      REAL    NOT NULL,
      estimated_value REAL    NOT NULL
    );

    -- Vouchers
    CREATE TABLE IF NOT EXISTS vouchers (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_no   TEXT    NOT NULL UNIQUE,
      voucher_date TEXT    NOT NULL,
      type         TEXT    NOT NULL CHECK(type IN ('LOAN','PAYMENT')),
      reference_id INTEGER NOT NULL,
      narration    TEXT,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Journal Entries (double-entry lines)
    CREATE TABLE IF NOT EXISTS journal_entries (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_id INTEGER NOT NULL REFERENCES vouchers(id),
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      debit      REAL    NOT NULL DEFAULT 0,
      credit     REAL    NOT NULL DEFAULT 0,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    -- Payments
    CREATE TABLE IF NOT EXISTS payments (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id           INTEGER NOT NULL REFERENCES loans(id),
      payment_date      TEXT    NOT NULL,
      amount_paid       REAL    NOT NULL,
      interest_portion  REAL    NOT NULL DEFAULT 0,
      principal_portion REAL    NOT NULL DEFAULT 0,
      voucher_id        INTEGER REFERENCES vouchers(id),
      created_at        TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed accounts if not already present
  const count = (db.prepare('SELECT COUNT(*) as c FROM accounts').get() as { c: number }).c;
  if (count === 0) {
    const insertAccount = db.prepare(
      'INSERT INTO accounts (code, name, type) VALUES (?, ?, ?)'
    );
    const seedAccounts = db.transaction(() => {
      insertAccount.run('1001', 'Cash', 'Asset');
      insertAccount.run('1002', 'Bank', 'Asset');
      insertAccount.run('1003', 'Loan Receivable', 'Asset');
      insertAccount.run('4001', 'Interest Income', 'Income');
    });
    seedAccounts();
  }
}
