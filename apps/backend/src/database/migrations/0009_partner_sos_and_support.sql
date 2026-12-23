-- Zisti Delivery Partner SOS & Support Tickets
-- Executed transactionally by src/database/migrator.ts

CREATE TABLE IF NOT EXISTS partner_support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  category VARCHAR(32) NOT NULL
    CHECK (category IN ('ACCOUNT', 'KYC', 'PAYMENTS', 'DELIVERY', 'TECHNICAL_ISSUES', 'OTHER')),
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  assignment_id UUID REFERENCES delivery_assignments(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  admin_notes TEXT,
  reviewed_by_admin_id UUID,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_support_tickets_partner_created
  ON partner_support_tickets (partner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_support_tickets_status
  ON partner_support_tickets (status);

CREATE TABLE IF NOT EXISTS partner_sos_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES delivery_assignments(id) ON DELETE SET NULL,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  note TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'RECORDED_PENDING_DISPATCH'
    CHECK (status IN ('RECORDED_PENDING_DISPATCH', 'DISPATCHED', 'ACKNOWLEDGED', 'RESOLVED', 'CANCELLED')),
  provider_dispatched BOOLEAN NOT NULL DEFAULT FALSE,
  provider_reference VARCHAR(120),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_sos_one_active_per_partner
  ON partner_sos_requests (partner_id)
  WHERE status IN ('RECORDED_PENDING_DISPATCH', 'DISPATCHED', 'ACKNOWLEDGED');
