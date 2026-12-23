-- Zisti Delivery Partner Onboarding Extensions
-- Executed transactionally by src/database/migrator.ts

ALTER TABLE partners
  ADD COLUMN IF NOT EXISTS bank_account_holder_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS dl_number_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS dl_number_masked VARCHAR(24),
  ADD COLUMN IF NOT EXISTS dl_issuing_state VARCHAR(80),
  ADD COLUMN IF NOT EXISTS dl_expiry_date VARCHAR(20),
  ADD COLUMN IF NOT EXISTS rejection_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS reviewed_by_admin_id UUID,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
