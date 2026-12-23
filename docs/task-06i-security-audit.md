# Zisti Task 06I — Delivery Partner Backend Security Audit

> **Scope:** Read-only audit of `apps/backend`, `apps/delivery-app` API services/stores, `packages/mock-backend` (legacy conflict check), and `docs/` after Tasks 06A–06H.  
> **Verification Boundary:** Automated test suites in `apps/backend` (21/21 passing) use **mocked repositories**; live PostgreSQL, SMS gateway, and private object storage integrations have **not** been executed against external infrastructure.

---

## 1. Authentication & Authorization Audit

- **Partner OTP & Session Revocation (`partnerAuthService.ts`, `partnerAuthMiddleware.ts`):**
  - 4-digit CSPRNG OTPs are scrypt-hashed (`salt:hash`) in `partner_otp_challenges` with 120s TTL, 30s resend cooldown, 5-attempt lockout, and 5-requests/15-min rate limit (`partnerAuthService.ts:15-20`, `112-198`).
  - Refresh tokens are 48-byte `base64url` secrets stored as SHA-256 hashes in `partner_sessions` with single-use rotation (`/refresh`) and immediate revocation (`/logout`).
  - `createPartnerAuthMiddleware` (`partnerAuthMiddleware.ts:20-58`) validates HS256 JWT signature, checks `partner_sessions.revoked_at` and `expires_at`, and rejects `SUSPENDED` (and `REJECTED` unless `allowRejected: true` on onboarding routes).
- **Admin Identity & Privilege Escalation Prevention (`adminAuthMiddleware.ts`, `adminService.ts`):**
  - `admin_users`, `admin_sessions`, and `admin_audit_logs` (`0007_admin_auth_and_audit.sql`) are strictly separated from `partners` and `partner_sessions`.
  - `createAdminAuthMiddleware` (`adminAuthMiddleware.ts:20-73`) enforces `claims.role === 'ADMIN'`, logs `UNAUTHORIZED_ADMIN_ACCESS` when a `PARTNER` token or anonymous caller hits `/api/v1/admin/*`, and verifies `admin_sessions` + `admin_users.is_active`.
  - `AdminService.provisionAdminAccount` (`adminService.ts:62-104`) fails closed with `503 PROVISIONING_UNAVAILABLE` or `403 FORBIDDEN` without a trusted external authority; no hardcoded admin credentials or public admin registration exist.
- **Finding [HIGH] — Legacy Admin Routes on `partnerOnboardingRoutes.ts` (`partnerOnboardingRoutes.ts:233-276`):**
  - `/api/v1/partner/onboarding/admin/pending`, `/admin/:partnerId/approve`, and `/admin/:partnerId/reject` still use `createPartnerAuthMiddleware` + `requireAdminRole` instead of `createAdminAuthMiddleware`. Because `createPartnerAuthMiddleware` queries `partners` and `partner_sessions`, a real admin authenticated via `admin_users` / `admin_sessions` will be rejected on those legacy paths. **Recommendation:** Remove or migrate those 3 legacy routes to `createAdminAuthMiddleware` (the canonical admin endpoints live under `/api/v1/admin/partners/*`).

---

## 2. Delivery Lifecycle & Dispatch Audit

- **Concurrency & Single Active Assignment (`partnerDispatchRepository.ts`, `0005_delivery_dispatch_fields.sql`):**
  - `acceptOfferAtomically` (`partnerDispatchRepository.ts:206-273`) runs inside a PostgreSQL transaction with `SELECT ... FOR UPDATE` on active assignments and the target offer row, checking `ACTIVE_ASSIGNMENT_EXISTS`, `OFFER_ALREADY_CLAIMED` (`status !== 'OFFERED'`), and `OFFER_EXPIRED`.
  - Enforced at the DB layer by partial unique index `idx_delivery_assignments_one_active_per_partner`.
- **Lifecycle, OTP & Completion Consistency (`deliveryLifecycleService.ts`, `deliveryLifecycleRepository.ts`):**
  - Sequential transitions (`EN_ROUTE_PICKUP -> AT_RESTAURANT -> PICKED_UP -> EN_ROUTE_DROP -> ARRIVED -> DELIVERED`) are enforced (`deliveryLifecycleService.ts:24-33`, `75-89`).
  - `advanceStage` blocks `DELIVERED` without `otpVerifiedAt` (`409 OTP_VERIFICATION_REQUIRED`).
  - `verifyDeliveryOtpAndComplete` (`deliveryLifecycleService.ts:212-278`) and `markOtpVerifiedAndDeliver` (`deliveryLifecycleRepository.ts:173-227`) atomically verify `delivery_otp_hash`, enforce `delivery_otp_expires_at` and 5-attempt lockout, set `otp_verified_at`, transition to `DELIVERED`, insert `partner_earnings` (`ON CONFLICT (assignment_id) DO NOTHING`), and record `OTP_VERIFIED` + `DELIVERED` events in one transaction. No conflicting or duplicate completion state transition is possible.
- **GPS Validation & Throttling (`deliveryLifecycleService.ts:99-174`):**
  - Validates lat/lng bounds, rejects `(0, 0)`, validates accuracy (`0..5000m`), rejects stale/future/out-of-order timestamps, throttles writes within `5000ms`, and restricts `GET /:assignmentId/location` to assigned partner or `ADMIN`.

---

## 3. Financial, KYC & Encryption Audit

- **Financial Integrity (`earningCalculator.ts`, `partnerEarningsService.ts`):**
  - Integer-paise arithmetic (`toPaise`, `fromPaise`, `sumPaiseAmounts`) prevents floating-point drift; PostgreSQL uses `NUMERIC(10, 2)` with `assignment_id UNIQUE`.
  - Non-`DELIVERED` assignments throw `409 EARNING_INELIGIBLE`.
  - Payouts never fabricate `PAID` transfers; `partnerEarningsService.ts:235-242` returns `maskedAccountNumber` (`•••••••• XXXX`) and never selects or returns `bank_account_encrypted`.
- **Finding [HIGH] — Bank/DL Encryption Key Coupled to `JWT_SECRET` (`bankCrypto.ts:4-15`, `partnerOnboardingService.ts:166,204`):**
  - `deriveAes256Key` currently derives the AES-256-GCM key from `config.jwtSecret`. Rotating `JWT_SECRET` in production would make previously encrypted `bank_account_encrypted` and `dl_number_encrypted` rows undecryptable. **Recommendation:** Add a dedicated `PARTNER_BANK_ENCRYPTION_KEY` in `env.ts` before storing live partner bank/DL records.
- **Private Storage (`privateStorage.ts:47-93`):**
  - Fails closed (`503 STORAGE_UNAVAILABLE`) when `PRIVATE_STORAGE_*` is unconfigured or transport is not wired; never stores or exposes public KYC URLs.
- **Finding [MEDIUM] — Client `deliveryStore.ts` Local Fallback vs Refresh Token Handling:**
  - `apps/delivery-app/services/partnerAuthService.ts:148` implements `refreshPartnerSession`, but `partnerAuthStore.ts` does not yet automatically invoke `/partner/auth/refresh` when an access token expires mid-session.
  - `apps/delivery-app/app/navigation.tsx` calls `uploadLocation` and `advanceStageRemote` cleanly without advancing local state on failure.
- **Legacy Conflict Check (`packages/mock-backend`):**
  - `packages/mock-backend/src/index.js` contains legacy mock `activeOrder` (`otp: '4821'`), which is completely isolated from `apps/backend` and unused by `apps/delivery-app`.

---

## 4. Database & Migration Audit (`0001`–`0007`)

- **Sequential & Transactional:** Files `0001` through `0007` are strictly ordered, contain zero `BEGIN`/`COMMIT` statements (matching `migrator.ts`), and have valid foreign-key creation order (`partner_payouts` before `partner_earnings`).
- **Finding [LOW] — Redundant Indexes in `0002_delivery_partner_schema.sql`:**
  - `partners.phone` has `UNIQUE` plus `idx_partners_phone` (`0002_delivery_partner_schema.sql:10,30`).
  - `delivery_assignments.external_order_id` has `UNIQUE` plus `idx_delivery_assignments_external_order` (`0002_delivery_partner_schema.sql:87,108`).
  - PostgreSQL already creates unique B-tree indexes for `UNIQUE` constraints; redundant indexes are harmless functionally but add minor write overhead.
- **Finding [HIGH] — Migrations `0002`–`0007` Not Yet Executed:**
  - Verified structurally and by `schema-migration.test.mjs`, but not yet executed against live PostgreSQL.
