# Zisti Task 06I — Delivery Partner Backend Production Readiness

> **Scope:** Prioritized production readiness assessment for `apps/backend` (Delivery Partner Backend only) and its integration with `apps/delivery-app`.

---

## 1. Prioritized Issues & Production Blockers

### CRITICAL (Must Complete Before Production Launch)
1. **Execute PostgreSQL Migrations `0002`–`0007` & Verify Live DB Connectivity:**
   - All 7 migration files exist and pass offline validation, but only `0001` has been part of prior DB setup. All repository tests (`21/21`) currently run against in-memory mocks.
2. **Wire Live SMS Provider Transport (`apps/backend/src/services/smsProvider.ts`):**
   - Currently fails closed (`503 SERVICE_UNAVAILABLE`) when `SMS_PROVIDER` / `SMS_PROVIDER_API_KEY` are unset or transport is unimplemented. Partners cannot receive live login OTPs without an approved SMS gateway.
3. **Wire Private Object Storage Transport (`apps/backend/src/services/privateStorage.ts`):**
   - Currently fails closed (`503 STORAGE_UNAVAILABLE`). Partners cannot upload KYC documents in production until `PRIVATE_STORAGE_*` credentials and S3-compatible upload/presigned-URL calls are enabled.
4. **External Customer/Restaurant Cloud Webhook & OTP Provisioning (`partnerDispatchService.ts`, `delivery_assignments`):**
   - `receiveExternalAssignment` is an internal boundary (`503 INTEGRATION_UNCONFIGURED`), and `delivery_otp_hash` / `delivery_otp_expires_at` must be provisioned when external orders are dispatched. No Customer/Restaurant cloud webhook endpoint or HMAC verification adapter is connected yet.

### HIGH (Fix Before Production Cutover)
5. **Migrate/Remove Legacy `/admin/*` Routes on `partnerOnboardingRoutes.ts` (`partnerOnboardingRoutes.ts:233-276`):**
   - Switch or remove `/api/v1/partner/onboarding/admin/*` so all admin operations exclusively use `createAdminAuthMiddleware` (`/api/v1/admin/*`).
6. **Separate Encryption Key From `JWT_SECRET` (`bankCrypto.ts:4-15`, `env.ts`):**
   - Introduce `PARTNER_BANK_ENCRYPTION_KEY` in `env.ts` so `JWT_SECRET` rotation never breaks decryption of `partners.bank_account_encrypted` or `dl_number_encrypted`.
7. **Admin Bootstrap CLI / Out-of-Band Provisioning:**
   - `AdminService.provisionAdminAccount` fails closed until an authorized bootstrap script or internal IAM mechanism provisions initial production admin accounts.
8. **Commercial Earning Rate Rules & Payout Gateway Integration (`earningCalculator.ts`, `partnerPayoutRoutes.ts`):**
   - Earning calculator currently uses `assignment.payoutAmount` as `basePay` (0 for distance/incentives unless supplied); payout initiation/settlement webhook integration with a payment provider is not yet configured.

### MEDIUM (Recommended Before Scale)
9. **Client Access Token Auto-Refresh (`apps/delivery-app/store/partnerAuthStore.ts`):**
   - `partnerAuthService.refreshPartnerSession` is implemented, but `partnerAuthStore.ts` should automatically refresh 15-minute access tokens on `401` before prompting re-login.
10. **HTTP Rate-Limiting Middleware:**
    - OTP send and admin login have per-account/per-phone rate limits and lockouts in service logic; adding IP/edge rate limiting (e.g., reverse proxy / gateway) is recommended before public exposure.

### LOW (Cleanup)
11. **Redundant B-Tree Indexes (`0002_delivery_partner_schema.sql:30,108`):**
    - `idx_partners_phone` and `idx_delivery_assignments_external_order` duplicate the implicit `UNIQUE` indexes on `partners(phone)` and `delivery_assignments(external_order_id)`.

---

## 2. Verified Implementation vs Mocked / Pending Infrastructure

| Area | Implemented & Verified (Code + Mocked Unit/HTTP Tests) | Mocked / Pending External Infrastructure |
| --- | --- | --- |
| **Core Express & Env** | `app.ts`, `env.ts`, `errorHandler.ts`, `/health` (`foundation.test.mjs`) | Production `.env` secrets & TLS reverse proxy |
| **DB Schema (`0001`–`0007`)** | Sequential SQL migrations & offline validation (`schema-migration.test.mjs`) | Live PostgreSQL execution (`npm run migrate`) |
| **Partner Auth** | OTP hashing, expiry, cooldown, lockout, JWT + refresh rotation (`partner-auth.test.mjs`) | Live SMS gateway (`SMS_PROVIDER*`) |
| **Onboarding & KYC** | Validation, AES-256-GCM bank/DL encryption, masking, private storage guard (`partner-onboarding.test.mjs`) | Live private bucket (`PRIVATE_STORAGE_*`) & `PARTNER_BANK_ENCRYPTION_KEY` |
| **Availability & Dispatch** | Approval gating, `SELECT ... FOR UPDATE`, single active assignment, expiry (`partner-dispatch.test.mjs`) | Customer/Restaurant cloud webhook ingestion |
| **Lifecycle, GPS & OTP** | Sequential transitions, GPS validation/throttling, OTP completion + atomic earning (`delivery-lifecycle.test.mjs`) | External order `delivery_otp_hash` provisioning |
| **Earnings & Payouts** | Integer-paise precision, period filters, ownership, masked bank (`partner-earnings.test.mjs`) | Commercial rate table & payout gateway |
| **Admin Auth & Audit** | Separate `admin_users`/`admin_sessions`, lockout, RBAC, suspension/reinstatement, `admin_audit_logs` (`admin-management.test.mjs`) | Initial admin bootstrap script |

---

## 3. Production Environment Checklist (`apps/backend`)

Required before starting `apps/backend` in `NODE_ENV=production`:
- `DATABASE_URL` (PostgreSQL connection string)
- `JWT_SECRET` (minimum 32 characters)
- `PARTNER_BANK_ENCRYPTION_KEY` (recommended separate 32+ char key once added to `env.ts`)
- `CORS_ORIGINS` (explicit non-wildcard origins)
- `SMS_PROVIDER` and `SMS_PROVIDER_API_KEY`
- `PRIVATE_STORAGE_ENDPOINT`, `PRIVATE_STORAGE_BUCKET`, `PRIVATE_STORAGE_ACCESS_KEY`, `PRIVATE_STORAGE_SECRET_KEY`
- Mobile build env (`apps/delivery-app`): `EXPO_PUBLIC_PARTNER_AUTH_API_URL`, `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL`, `EXPO_PUBLIC_DELIVERY_API_URL` pointing to `https://<delivery-api-host>/api/v1`.
