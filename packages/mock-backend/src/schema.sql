-- Zisti Mobile App Relational Database Schema
-- Covers Scratch & Win Rewards, Meal Pass Wallet Ledger, and Food Packages

CREATE TABLE IF NOT EXISTS scratch_progress (
  customer_id VARCHAR(64) PRIMARY KEY,
  completed_orders_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scratch_cards (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  card_number INTEGER NOT NULL,
  pieces_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (pieces_unlocked >= 0 AND pieces_unlocked <= 4),
  status VARCHAR(32) NOT NULL CHECK (status IN ('LOCKED', 'READY_TO_SCRATCH', 'AVAILABLE', 'REDEEMED')),
  completed_at TIMESTAMP NULL,
  scratched_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (customer_id, card_number)
);

CREATE TABLE IF NOT EXISTS qualifying_orders (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL UNIQUE,
  customer_id VARCHAR(64) NOT NULL,
  order_amount NUMERIC(10, 2) NOT NULL CHECK (order_amount >= 200),
  order_status VARCHAR(32) NOT NULL CHECK (order_status IN ('DELIVERED', 'COMPLETED')),
  scratch_card_id VARCHAR(64) NOT NULL REFERENCES scratch_cards(id),
  piece_number INTEGER NOT NULL CHECK (piece_number BETWEEN 1 AND 4),
  qualified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reward_codes (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  scratch_card_id VARCHAR(64) NOT NULL UNIQUE REFERENCES scratch_cards(id),
  customer_id VARCHAR(64) NOT NULL,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 100,
  min_order_value NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'USED')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reward_redemptions (
  id VARCHAR(64) PRIMARY KEY,
  reward_code_id VARCHAR(64) NOT NULL UNIQUE REFERENCES reward_codes(id),
  code VARCHAR(32) NOT NULL UNIQUE,
  scratch_card_id VARCHAR(64) NOT NULL UNIQUE REFERENCES scratch_cards(id),
  customer_id VARCHAR(64) NOT NULL,
  order_reference VARCHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'USED',
  redeemed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallet_accounts (
  customer_id VARCHAR(64) PRIMARY KEY,
  deposited_balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (deposited_balance >= 0),
  bonus_balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (bonus_balance >= 0),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL REFERENCES wallet_accounts(customer_id),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  payment_reference VARCHAR(128) NOT NULL UNIQUE,
  type VARCHAR(32) NOT NULL CHECK (type IN ('DEPOSIT', 'BONUS_10_PERCENT', 'ORDER_DEBIT')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  bonus_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  status VARCHAR(24) NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED')),
  description TEXT NOT NULL,
  order_reference VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS monthly_lunch_subscriptions (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  plan_id VARCHAR(64) NOT NULL,
  plan_name VARCHAR(128) NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  duration_days INTEGER NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED')),
  delivery_address TEXT NOT NULL,
  meal_preference VARCHAR(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mini_party_orders (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  package_id VARCHAR(64) NOT NULL,
  package_name VARCHAR(128) NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 10 AND 20),
  event_date DATE NOT NULL,
  delivery_time VARCHAR(32) NOT NULL,
  delivery_address TEXT NOT NULL,
  special_instructions TEXT NULL,
  total_price NUMERIC(10, 2) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS school_office_lunch_orders (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  plan_id VARCHAR(64) NOT NULL,
  plan_name VARCHAR(128) NOT NULL,
  category VARCHAR(16) NOT NULL CHECK (category IN ('SCHOOL', 'OFFICE')),
  frequency VARCHAR(16) NOT NULL CHECK (frequency IN ('DAILY', 'RECURRING')),
  recurring_days INTEGER NULL,
  organization_name VARCHAR(128) NOT NULL,
  delivery_location TEXT NOT NULL,
  box_count INTEGER NOT NULL CHECK (box_count >= 1),
  delivery_date DATE NOT NULL,
  delivery_time VARCHAR(32) NOT NULL,
  total_price NUMERIC(10, 2) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sunday_family_orders (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,
  package_id VARCHAR(64) NOT NULL,
  package_name VARCHAR(128) NOT NULL,
  sunday_date DATE NOT NULL,
  food_preference VARCHAR(32) NOT NULL,
  special_instructions TEXT NULL,
  delivery_address TEXT NOT NULL,
  total_price NUMERIC(10, 2) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
