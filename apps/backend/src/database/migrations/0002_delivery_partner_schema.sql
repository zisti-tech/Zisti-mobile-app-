-- Zisti Delivery Partner Backend Schema (Delivery Partner entities only)
-- Executed transactionally by src/database/migrator.ts

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Delivery Partners
CREATE TABLE IF NOT EXISTS partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(255),
  dob VARCHAR(20),
  residential_address TEXT,
  city VARCHAR(80),
  state VARCHAR(80),
  pincode VARCHAR(10),
  account_status VARCHAR(32) NOT NULL DEFAULT 'REGISTERED'
    CHECK (account_status IN ('REGISTERED', 'DOCUMENTS_PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  bank_name VARCHAR(120),
  bank_account_encrypted TEXT,
  bank_account_last4 VARCHAR(4),
  bank_ifsc VARCHAR(11),
  bank_verification_status VARCHAR(24) NOT NULL DEFAULT 'UNCONFIGURED'
    CHECK (bank_verification_status IN ('UNCONFIGURED', 'PENDING', 'VERIFIED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partners_phone ON partners (phone);
CREATE INDEX IF NOT EXISTS idx_partners_status_online ON partners (account_status, is_online);

-- 2. Partner Auth Sessions (refresh token hashes only, never plaintext tokens)
CREATE TABLE IF NOT EXISTS partner_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_sessions_partner_active
  ON partner_sessions (partner_id, revoked_at);

-- 3. Partner Vehicles
CREATE TABLE IF NOT EXISTS partner_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL UNIQUE REFERENCES partners(id) ON DELETE CASCADE,
  vehicle_type VARCHAR(24) NOT NULL
    CHECK (vehicle_type IN ('MOTORCYCLE', 'SCOOTER', 'BICYCLE', 'OTHER')),
  registration_number VARCHAR(32),
  manufacturer VARCHAR(80),
  model VARCHAR(80),
  color VARCHAR(40),
  verification_status VARCHAR(24) NOT NULL DEFAULT 'NOT_UPLOADED'
    CHECK (verification_status IN ('NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Partner KYC & Vehicle Documents (private storage object keys only)
CREATE TABLE IF NOT EXISTS partner_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  slot_key VARCHAR(40) NOT NULL
    CHECK (slot_key IN ('dlFront', 'dlBack', 'vehicleRc', 'vehicleInsurance', 'vehiclePermit', 'profilePhoto')),
  storage_object_key TEXT NOT NULL,
  mime_type VARCHAR(64) NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  status VARCHAR(24) NOT NULL DEFAULT 'UPLOADED'
    CHECK (status IN ('NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED')),
  expiry_date DATE,
  rejection_reason TEXT,
  reviewed_by_admin_id UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (partner_id, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_partner_documents_status
  ON partner_documents (status);

-- 5. Delivery Assignments (stores external Customer/Restaurant reference IDs only)
CREATE TABLE IF NOT EXISTS delivery_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_order_id VARCHAR(80) NOT NULL UNIQUE,
  external_restaurant_id VARCHAR(80) NOT NULL,
  partner_id UUID REFERENCES partners(id) ON DELETE SET NULL,
  pickup_name VARCHAR(160) NOT NULL,
  pickup_address TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION,
  pickup_lng DOUBLE PRECISION,
  drop_address TEXT NOT NULL,
  drop_lat DOUBLE PRECISION,
  drop_lng DOUBLE PRECISION,
  payout_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (payout_amount >= 0),
  status VARCHAR(32) NOT NULL DEFAULT 'OFFERED'
    CHECK (status IN ('OFFERED', 'EN_ROUTE_PICKUP', 'AT_RESTAURANT', 'PICKED_UP', 'EN_ROUTE_DROP', 'ARRIVED', 'DELIVERED', 'CANCELLED')),
  offer_expires_at TIMESTAMPTZ,
  delivery_otp_hash TEXT,
  delivery_otp_expires_at TIMESTAMPTZ,
  assigned_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_assignments_partner_status
  ON delivery_assignments (partner_id, status);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_external_order
  ON delivery_assignments (external_order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_status
  ON delivery_assignments (status);

-- 6. Delivery GPS Location History
CREATE TABLE IF NOT EXISTS delivery_location_history (
  id BIGSERIAL PRIMARY KEY,
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_meters DOUBLE PRECISION CHECK (accuracy_meters IS NULL OR accuracy_meters >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_location_assignment_time
  ON delivery_location_history (assignment_id, recorded_at DESC);

-- 7. Delivery Lifecycle & Audit Events
CREATE TABLE IF NOT EXISTS delivery_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
  actor_type VARCHAR(16) NOT NULL CHECK (actor_type IN ('PARTNER', 'SYSTEM', 'ADMIN')),
  actor_id VARCHAR(80),
  event_type VARCHAR(64) NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_events_assignment_time
  ON delivery_events (assignment_id, created_at DESC);

-- 8. Delivery OTP Verification Attempts
CREATE TABLE IF NOT EXISTS delivery_otp_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_otp_attempts_assignment_time
  ON delivery_otp_attempts (assignment_id, attempted_at DESC);

-- 9. Partner Payouts
CREATE TABLE IF NOT EXISTS partner_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PROCESSING', 'PAID', 'FAILED')),
  utr_reference VARCHAR(120),
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_partner_payouts_partner_initiated
  ON partner_payouts (partner_id, initiated_at DESC);

-- 10. Partner Earnings Ledger
CREATE TABLE IF NOT EXISTS partner_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL UNIQUE REFERENCES delivery_assignments(id) ON DELETE RESTRICT,
  base_pay NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (base_pay >= 0),
  distance_pay NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (distance_pay >= 0),
  incentives NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (incentives >= 0),
  bonuses NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (bonuses >= 0),
  adjustments NUMERIC(10, 2) NOT NULL DEFAULT 0,
  deductions NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  total_payable NUMERIC(10, 2) NOT NULL CHECK (total_payable >= 0),
  payout_id UUID REFERENCES partner_payouts(id) ON DELETE SET NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_earnings_partner_earned
  ON partner_earnings (partner_id, earned_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_earnings_payout
  ON partner_earnings (payout_id);
