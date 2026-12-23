# Zisti Task 06Q — Delivery History API & Onboarding Recovery Report

## 1. Dedicated Delivery History API (`apps/backend`)
- **Endpoint:** `GET /api/v1/deliveries/history` (authenticated partner-only via `requireAuth` in `apps/backend/src/routes/partnerDispatchRoutes.ts`).
- **Source of Truth:** Queries `delivery_assignments` directly via `PgPartnerDispatchRepository.listDeliveryHistoryForPartner` in `apps/backend/src/repositories/partnerDispatchRepository.ts`, rather than deriving history from `partner_earnings`.
- **Filtering, Pagination & Sorting:**
  - Restricts results to `partner_id = $1` and terminal statuses (`DELIVERED`, `CANCELLED`), with optional `status`, `from`, and `to` filters.
  - Validates `from`/`to` dates (returning `400 INVALID_DATE` on malformed dates) and clamps `page` (`>= 1`) and `limit` (`1..50`) in `PartnerDispatchService.listDeliveryHistory` (`apps/backend/src/modules/partnerDispatch/partnerDispatchService.ts`).
  - Sorts deterministically by `COALESCE(completed_at, updated_at) DESC`.
  - Returns `{ page, limit, total, deliveries }` where each item includes `id`, `orderId`, `pickup`, `drop`, `amount`, `status`, `date`, `time`, and `completedAt` (with empty `deliveries: []` and `total: 0` when none exist).

## 2. Mobile Orders Screen Integration (`apps/delivery-app`)
- **API Client:** Added `deliveryDispatchService.getDeliveryHistory(accessToken, params?)` in `apps/delivery-app/services/deliveryDispatchService.ts`.
- **Orders Screen (`apps/delivery-app/app/(tabs)/orders.tsx`):**
  - Replaced the `partnerEarningsService.fetchEarningsDashboard` workaround and removed the hardcoded `drop: 'Delivered'` placeholder.
  - Fetches terminal deliveries from `deliveryDispatchService.getDeliveryHistory(accessToken, { limit: 50 })` while keeping `refreshActiveAssignment()` separate for active deliveries.
  - Preserves `partitionDeliveryOrders` deduplication across Active, Completed, and Cancelled tabs.
  - Supports pull-to-refresh (`RefreshControl`), initial loading (`ActivityIndicator`), empty state cards, and an error banner with a `Retry` button (`historyError`).

## 3. Onboarding Draft Recovery (`apps/delivery-app`)
- **Draft Merge Helper (`apps/delivery-app/utils/onboardingDraftHelpers.ts`):**
  - Added `mergeOnboardingDraft` to hydrate clean sections (`personalInfo`, `vehicleDetails`, `drivingLicence`, `bankDetails`) from `onboardingService.fetchOnboardingProfile` without overwriting locally edited (`dirty`) sections.
  - Restores remote document statuses (`remoteDocuments`) and rejection reasons (`remoteRejectionReasons`) without exposing private `storageKey` paths.
- **Onboarding Screen (`apps/delivery-app/app/(auth)/onboarding.tsx`):**
  - Tracks per-section dirty state via `dirtyRef` wrapped around section state setters (`setPersonalInfo`, `setVehicleDetails`, `setDrivingLicence`, `setBankDetails`) and hydrates on mount/token availability via `useEffect`.

## 4. Account Recovery (`apps/backend`)
- **Endpoint:** `POST /api/v1/partner/auth/recovery` in `apps/backend/src/routes/partnerAuthRoutes.ts` (`RecoverySchema`).
- **Service (`apps/backend/src/modules/partnerAuth/partnerAuthService.ts` -> `requestRecovery`):**
  - Validates Indian mobile numbers or email format (`400 VALIDATION_ERROR`).
  - Enforces resend cooldown (`429 COOLDOWN_ACTIVE`) and rate limits (`429 RATE_LIMITED`).
  - Reuses `smsProvider.sendOtp` and fails closed with `503 SERVICE_UNAVAILABLE` when SMS delivery is unconfigured.
  - Returns an identical non-enumerating `200` message regardless of whether an account exists for the supplied contact.

## 5. Verification Results
- **Backend (`cd apps/backend && npm run build && npm test`):**
  - `tsc -p tsconfig.json`: passed with 0 errors.
  - `node --test test/*.test.mjs`: **29/29 tests passed across 10 suites** (including new Task 06Q tests in `apps/backend/test/partner-dispatch.test.mjs` and `apps/backend/test/partner-auth.test.mjs`).
- **Mobile TypeScript (`npx tsc -p apps/delivery-app/tsconfig.json --noEmit`):** passed with 0 errors.
- **Mobile Unit & Integration Scripts:**
  - `run_delivery_06q_tests.cjs`: passed (draft hydration, dirty edit preservation, private storageKey exclusion, `orders.tsx` & `onboarding.tsx` wiring).
  - `run_delivery_06o_gps_tests.cjs` (4/4), `run_delivery_06m_push_tests.cjs` (3/3), `run_delivery_06l_integration_tests.cjs` (4/4, updated `orders.tsx` assertion from `fetchEarningsDashboard` to `getDeliveryHistory`), `run_delivery_05c_tests.cjs`, `run_delivery_05a1_tests.cjs`, `run_delivery_auth_tests.cjs`, `run_delivery_cleanup_tests.cjs`: all passed.

## 6. Constraints Respected
- No PostgreSQL connection or migration execution was performed.
- Customer App and Restaurant App were left untouched.
- No new packages were installed and no subagents were launched.
