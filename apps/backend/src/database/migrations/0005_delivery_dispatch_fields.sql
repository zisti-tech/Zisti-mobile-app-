-- Zisti Delivery Partner Availability & Dispatch Extensions
-- Executed transactionally by src/database/migrator.ts

ALTER TABLE delivery_assignments
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;

-- Prevent a single partner from holding multiple active delivery assignments simultaneously
CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_assignments_one_active_per_partner
  ON delivery_assignments (partner_id)
  WHERE partner_id IS NOT NULL
    AND status IN ('EN_ROUTE_PICKUP', 'AT_RESTAURANT', 'PICKED_UP', 'EN_ROUTE_DROP', 'ARRIVED');
