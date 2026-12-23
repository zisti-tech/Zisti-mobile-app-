# Zisti Task 06P — Delivery Partner App & Backend Final Functional Audit

> **Scope:** Strictly read-only audit of `apps/delivery-app` and `apps/backend`.  
> **Verification Boundary:** All automated tests run against mocked repositories and mocked external providers; live cloud PostgreSQL, SMS, S3 object storage, APNs/FCM push, and physical-device tests were **not** executed.

---

## Executive Verification Summary

- **Backend Build (`cd apps/backend && npm run build`):** Passed (0 errors).
- **Backend Automated Tests (`npm test`):** **27 / 27 passed, 0 failed** across 10 suites (`foundation`, `schema-migration`, `partner-auth`, `partner-onboarding`, `partner-dispatch`, `delivery-lifecycle`, `partner-earnings`, `admin-management`, `partner-notifications`, `partner-support-sos`).
- **Delivery App TypeScript (`npx tsc -p apps/delivery-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **Delivery App Automated Tests (`node --test` across 10 suites):** **45 / 45 passed, 0 failed**.

---

## 1. Fully Implemented and Locally Tested

- **Core Express & Security Foundation (`apps/backend/src/app.ts`, `env.ts`, `errorHandler.ts`):** `helmet`, strict production `CORS_ORIGINS`, `zod` env validation (including `JWT_SECRET` >= 32 chars and `PARTNER_BANK_ENCRYPTION_KEY` 32-byte validation), standardized error envelope, and `/health` + `/api/v1/health`.
- **PostgreSQL Schema Migrations (`0001`–`0009`):** Transactional sequential SQL migrations covering all Delivery Partner, Admin, Audit, Push Notification, and Support/SOS tables.
- **Partner Authentication & SecureStore (`partnerAuthService.ts`, `partnerAuthStore.ts`, `partnerSessionStorage.ts`, `apiClient.ts`):** Indian mobile validation, scrypt OTP hashing, 120s expiry, 30s cooldown, 5-attempt lockout, 15m JWT + 30d hashed refresh token rotation, logout revocation, SecureStore persistence, and single-flight `GET` refresh on `401`.
- **Availability & Atomic Dispatch (`partnerDispatchService.ts`, `partnerDispatchRepository.ts`):** `APPROVED`-only duty toggle, `SELECT ... FOR UPDATE` + partial unique index `idx_delivery_assignments_one_active_per_partner`, offer expiry (`410`), rejection event logging, and idempotent external assignment ingestion boundary.
- **Delivery Lifecycle, GPS Validation & Customer OTP (`deliveryLifecycleService.ts`, `deliveryLifecycleRepository.ts`, `complete.tsx`):** Sequential stage transitions, coordinate/accuracy/staleness checks, 5s server-side GPS throttling, OTP scrypt verification + 5-attempt lockout, and atomic `DELIVERED` + `partner_earnings` creation.
- **Earnings, Payouts & Bank Masking (`earningCalculator.ts`, `partnerEarningsService.ts`, `earnings.tsx`, `BankAccountCard.tsx`):** Integer-paise precision, `TODAY`/`WEEK`/`MONTH` filtering without multipliers, AES-256-GCM bank encryption at rest, `•••••••• XXXX` masking, and distinct `EMPTY` vs `UNAVAILABLE` UI states.
- **Admin Auth & Partner Management (`adminService.ts`, `adminAuthMiddleware.ts`, `adminRoutes.ts`):** Separate `admin_users`/`admin_sessions`, 5-attempt lockout, `PARTNER` escalation blocking + `admin_audit_logs`, self-approval prevention, and `approve`/`reject`/`suspend`/`reinstate` with mandatory KYC checks.
- **Support Tickets & SOS Foundation (`partnerSupportService.ts`, `support.tsx`, `sos.tsx`):** Ticket categories/rate-limiting/ownership, admin ticket status transitions, SOS GPS validation, single-active-SOS guard, and honest `providerDispatched: false` reporting.

---

## 2. Implemented but Requires Cloud Configuration

- **PostgreSQL Database (`DATABASE_URL` + Migrations `0002`–`0009`):**
  - **Severity:** Critical
  - **Relevant Files:** `apps/backend/.env` (missing), `apps/backend/src/database/migrations/0002`–`0009`
  - **Reason:** Local `.env` is absent and cloud PostgreSQL is unavailable; all backend tests currently run against in-memory repositories.
  - **Recommended Action:** Configure `DATABASE_URL`, `JWT_SECRET`, `PARTNER_BANK_ENCRYPTION_KEY`, and `CORS_ORIGINS` in `apps/backend/.env`, take a DB backup, and execute `npm run migrate`.
- **Mobile Environment URLs (`apps/delivery-app/.env`):**
  - **Severity:** Critical
  - **Relevant Files:** `apps/delivery-app/services/partnerAuthService.ts`, `onboardingService.ts`, `deliveryDispatchService.ts`, `partnerEarningsService.ts`
  - **Reason:** No `.env` exists in `apps/delivery-app`, causing `EXPO_PUBLIC_*` base URLs to evaluate to `""` and display `"Partner authentication service is not configured yet."`
  - **Recommended Action:** Set `EXPO_PUBLIC_DELIVERY_API_URL`, `EXPO_PUBLIC_PARTNER_AUTH_API_URL`, and `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL` to the reachable backend `/api/v1` URL (LAN IP for Expo Go or HTTPS domain for EAS builds).
- **SMS Gateway Transport (`SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`):**
  - **Severity:** Critical
  - **Relevant File:** `apps/backend/src/services/smsProvider.ts`
  - **Reason:** Fails closed (`503 SERVICE_UNAVAILABLE`) until approved SMS provider credentials and HTTP transport are wired.
  - **Recommended Action:** Provision SMS gateway credentials and implement provider HTTP dispatch in `smsProvider.ts`.
- **Private KYC Object Storage (`PRIVATE_STORAGE_*`):**
  - **Severity:** Critical
  - **Relevant File:** `apps/backend/src/services/privateStorage.ts`
  - **Reason:** Fails closed (`503 STORAGE_UNAVAILABLE`) until S3-compatible bucket credentials and upload/presigned-URL calls are enabled.
  - **Recommended Action:** Provision private bucket credentials and implement S3-compatible PUT/signed-GET transport.
- **Customer & Restaurant Cloud Webhook + Delivery OTP Provisioning:**
  - **Severity:** Critical
  - **Relevant Files:** `apps/backend/src/modules/partnerDispatch/partnerDispatchService.ts`, `partnerDispatchRepository.ts`
  - **Reason:** `receiveExternalAssignment` is an internal boundary (`503 INTEGRATION_UNCONFIGURED`) and `delivery_otp_hash` / `delivery_otp_expires_at` are not yet populated by external order dispatch.
  - **Recommended Action:** Wire authenticated HMAC webhook endpoints once Customer/Restaurant cloud payload specs are provided.
- **Expo Push API Credentials (`EXPO_PUSH_ACCESS_TOKEN`):**
  - **Severity:** High
  - **Relevant Files:** `apps/backend/src/services/pushProvider.ts`, `apps/delivery-app/app.json`
  - **Reason:** Backend push provider fails closed (`PUSH_PROVIDER_UNCONFIGURED`) without `EXPO_PUSH_ACCESS_TOKEN`, and standalone builds need FCM/APNs credentials.
  - **Recommended Action:** Provision `EXPO_PUSH_ACCESS_TOKEN` and configure EAS FCM/APNs credentials.
- **Emergency SOS Provider (`SOS_PROVIDER_URL`, `SOS_PROVIDER_API_KEY`) & Admin Bootstrap CLI:**
  - **Severity:** High
  - **Relevant Files:** `apps/backend/src/services/sosDispatchProvider.ts`, `apps/backend/src/modules/admin/adminService.ts`
  - **Reason:** SOS requests are recorded with `providerDispatched: false`, and no initial admin user exists until provisioned via trusted bootstrap authority.
  - **Recommended Action:** Add an authenticated out-of-band admin bootstrap CLI and connect emergency dispatch provider when approved.

---

## 3. Implemented but Requires Physical-Device Testing

- **Background GPS Tracking (`apps/delivery-app/services/backgroundLocationService.ts`, `app.json`):** Requires physical Android/iOS hardware with a standalone/dev build to verify OS background location prompts, Android foreground-service notification, and OS battery throttling.
- **Expo Push Permissions, Token Issuance & Cold-Start Notification Tap (`pushNotificationService.ts`):** Requires physical Android/iOS hardware (simulators cannot receive live APNs/FCM push tokens).
- **Camera/Document Picker & External Maps Intent (`onboarding.tsx`, `navigation.tsx`):** Requires physical device verification for camera permissions and native Google/Apple Maps deep linking.

---

## 4. Partially Implemented

- **Onboarding Draft Recovery on Screen Mount:**
  - **Severity:** Medium
  - **Relevant File:** `apps/delivery-app/app/(auth)/onboarding.tsx`
  - **Reason:** Backend `GET /api/v1/partner/onboarding` and `onboardingService.fetchOnboardingProfile` exist, but `onboarding.tsx` initializes local `useState` fields to empty strings instead of hydrating saved draft progress on mount.
  - **Recommended Action:** Call `onboardingService.fetchOnboardingProfile` on mount in `onboarding.tsx` when authenticated to prefill saved personal/vehicle/document progress.
- **Account Recovery Endpoint (`POST /partner/auth/recovery`):**
  - **Severity:** Medium
  - **Relevant Files:** `apps/delivery-app/services/partnerAuthService.ts`, `apps/backend/src/routes/partnerAuthRoutes.ts`
  - **Reason:** `partnerAuthService.requestPartnerRecovery` posts to `/partner/auth/recovery`, which is not implemented in `partnerAuthRoutes.ts` (returns `404`).
  - **Recommended Action:** Implement `POST /api/v1/partner/auth/recovery` in `partnerAuthRoutes.ts` or update `recovery.tsx` to use OTP login directly.

---

## 5. Not Implemented

- **Payout Transfer Initiation & Payment Gateway Webhooks:** `apps/backend/src/routes/partnerPayoutRoutes.ts` is read-only (`GET` only); automated bank payout transfers are intentionally omitted until a payment provider is approved.
- **Commercial Earning Rate Tables:** `earningCalculator.ts` uses assignment `payoutAmount` as `basePay` rather than computing distance/surge/incentive tiers.
- **Partner Insurance Policy API:** `profile.tsx` displays an honest unavailable alert for Partner Insurance (no insurance backend exists).

---

## 6. Bugs or Architectural Inconsistencies

- **Orders History Derived From Earnings Endpoint Instead of Delivery Records:**
  - **Severity:** High
  - **Relevant Files:** `apps/delivery-app/app/(tabs)/orders.tsx` (lines 45–61), `apps/backend/src/routes/partnerDispatchRoutes.ts`
  - **Reason:** `orders.tsx` fetches completed deliveries from `partnerEarningsService.fetchEarningsDashboard({ period: 'MONTH' })` (`GET /api/v1/earnings`) and hardcodes `drop: 'Delivered'`, because `partnerDispatchRoutes.ts` does not yet implement `GET /api/v1/deliveries/history`. As a result, `CANCELLED` deliveries and real `dropAddress` values are not returned to the Deliveries tab from `delivery_assignments`.
  - **Recommended Action:** Implement `GET /api/v1/deliveries/history` in `partnerDispatchRoutes.ts` querying `delivery_assignments` (`DELIVERED` & `CANCELLED` with `pickup_name`, `drop_address`, `payout_amount`, `status`, timestamps) and point `orders.tsx` to it.
- **Redundant Unique Indexes in `0002_delivery_partner_schema.sql`:**
  - **Severity:** Low
  - **Relevant File:** `apps/backend/src/database/migrations/0002_delivery_partner_schema.sql` (lines 30, 108)
  - **Reason:** `idx_partners_phone` and `idx_delivery_assignments_external_order` duplicate implicit B-tree indexes created by `UNIQUE` constraints.
  - **Recommended Action:** Leave historical `0002` untouched and optionally drop redundant indexes in a future cleanup migration if desired.

---

## 7. Production Blockers (Prioritized)

1. **[Critical]** Configure `apps/backend/.env` and execute migrations `0002`–`0009` on PostgreSQL (`npm run migrate`) + run live PostgreSQL repository tests.
2. **[Critical]** Wire live SMS OTP transport (`SMS_PROVIDER*`) and private KYC bucket transport (`PRIVATE_STORAGE_*`).
3. **[Critical]** Connect external Customer/Restaurant cloud webhook ingestion and `delivery_otp_hash` provisioning.
4. **[Critical]** Configure `apps/delivery-app/.env` with reachable HTTPS `/api/v1` URLs for EAS builds (or LAN IP for Expo Go).
5. **[High]** Implement `GET /api/v1/deliveries/history` so `orders.tsx` reads authoritative delivery assignments rather than earnings transactions.
6. **[High]** Provision initial admin user(s) via trusted bootstrap CLI and configure `EXPO_PUSH_ACCESS_TOKEN` + EAS FCM/APNs credentials.

---

## 8. Recommended Next Tasks in Priority Order

1. **Implement `GET /api/v1/deliveries/history` & Wire `orders.tsx` + `onboarding.tsx` Draft Hydration + `/partner/auth/recovery`** (resolves the remaining code-level architectural gaps).
2. **Execute Task 06K (PostgreSQL Connectivity, Migrations `0002`–`0009`, and Live Repository Tests)** once `apps/backend/.env` is populated.
3. **Wire External Providers** (`SMS_PROVIDER`, `PRIVATE_STORAGE_*`, `EXPO_PUSH_ACCESS_TOKEN`, Admin Bootstrap CLI, and Customer/Restaurant Webhook Adapter).
4. **Physical-Device EAS Dev Build QA** (Android & iOS background GPS, push notification cold-start tap, camera/document picker, and live end-to-end flows).
