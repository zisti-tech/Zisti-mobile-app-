-- Zisti Delivery Partner OTP Challenge Persistence
-- Executed transactionally by src/database/migrator.ts

CREATE TABLE IF NOT EXISTS partner_otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(20) NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  resend_available_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_otp_challenges_phone_created
  ON partner_otp_challenges (phone, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_partner_otp_challenges_expires
  ON partner_otp_challenges (expires_at);
