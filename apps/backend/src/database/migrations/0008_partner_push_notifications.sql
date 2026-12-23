-- Zisti Delivery Partner Push Notifications & Offer Deduplication
-- Executed transactionally by src/database/migrator.ts

CREATE TABLE IF NOT EXISTS partner_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  push_token TEXT NOT NULL UNIQUE,
  platform VARCHAR(16) NOT NULL CHECK (platform IN ('ios', 'android')),
  device_id VARCHAR(120),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_push_tokens_partner_active
  ON partner_push_tokens (partner_id, is_active);

CREATE TABLE IF NOT EXISTS partner_offer_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES delivery_assignments(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assignment_id, partner_id)
);

CREATE INDEX IF NOT EXISTS idx_partner_offer_notifications_assignment
  ON partner_offer_notifications (assignment_id);
