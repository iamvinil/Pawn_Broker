-- Run the following commands in your Supabase SQL Editor:

-- 1. Create Customers Table
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Create Accounts Table (Chart of Accounts)
CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('Asset','Liability','Income','Expense'))
);

-- 3. Create Loans Table
CREATE TABLE IF NOT EXISTS loans (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  loan_date DATE NOT NULL,
  loan_amount NUMERIC(15, 2) NOT NULL,
  interest_rate_per_month NUMERIC(5, 2) NOT NULL,
  payment_mode TEXT NOT NULL CHECK(payment_mode IN ('Cash','Bank')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id TEXT NOT NULL
);

-- 4. Create Pledged Items Table (1-to-1 with loan)
CREATE TABLE IF NOT EXISTS pledged_items (
  id SERIAL PRIMARY KEY,
  loan_id INTEGER NOT NULL UNIQUE REFERENCES loans(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  gross_weight NUMERIC(10, 3) NOT NULL,
  stone_weight NUMERIC(10, 3) NOT NULL DEFAULT 0,
  net_weight NUMERIC(10, 3) NOT NULL,
  estimated_value NUMERIC(15, 2) NOT NULL
);

-- 5. Create Vouchers Table
CREATE TABLE IF NOT EXISTS vouchers (
  id SERIAL PRIMARY KEY,
  voucher_no TEXT NOT NULL UNIQUE,
  voucher_date DATE NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('LOAN','PAYMENT')),
  reference_id INTEGER NOT NULL,
  narration TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id TEXT NOT NULL
);

-- 6. Create Journal Entries Table (Double-entry journal lines)
CREATE TABLE IF NOT EXISTS journal_entries (
  id SERIAL PRIMARY KEY,
  voucher_id INTEGER NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  debit NUMERIC(15, 2) NOT NULL DEFAULT 0,
  credit NUMERIC(15, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Create Payments Table
CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  loan_id INTEGER NOT NULL REFERENCES loans(id),
  payment_date DATE NOT NULL,
  amount_paid NUMERIC(15, 2) NOT NULL,
  interest_portion NUMERIC(15, 2) NOT NULL DEFAULT 0,
  principal_portion NUMERIC(15, 2) NOT NULL DEFAULT 0,
  voucher_id INTEGER REFERENCES vouchers(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Seed the base Chart of Accounts
INSERT INTO accounts (code, name, type) VALUES
('1001', 'Cash', 'Asset'),
('1002', 'Bank', 'Asset'),
('1003', 'Loan Receivable', 'Asset'),
('4001', 'Interest Income', 'Income')
ON CONFLICT (code) DO NOTHING;
