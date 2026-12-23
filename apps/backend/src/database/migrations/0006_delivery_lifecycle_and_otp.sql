-- Zisti Delivery Lifecycle, Stage Timestamps & OTP Verification Extensions
-- Executed transactionally by src/database/migrator.ts

ALTER TABLE delivery_assignments
  ADD COLUMN IF NOT EXISTS arrived_pickup_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS picked_up_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS en_route_drop_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS arrived_dropoff_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS otp_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_location_recorded_at TIMESTAMPTZ;
