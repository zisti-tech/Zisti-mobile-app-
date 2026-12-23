# ZISTI PHASE 5B.5A — DELIVERY APP FINAL INTEGRATION AUDIT

**Date:** 2026-12-23  
**Mode:** Read-Only Audit (no application, backend, DB, `.env`, or VPS modifications)  
**Target:** `apps/delivery-app`  
**Cloud Backend Source of Truth:** `/root/zisti-app/backend`

---

## 1. Overall Integration Status

`apps/delivery-app` is structurally aligned with the confirmed `/root/zisti-app/backend` rider, auth, and application endpoints across Phases 5B.1–5B.4B, passes TypeScript (`0` errors) and all mocked integration suites, and enforces production safety (no mock orders, no hardcoded OTPs, no production guest access). Two medium-priority endpoint hygiene issues remain for Phase 5B.5B (`advanceStage` dead method in `deliveryDispatchService.ts` and `partnerSupportService.ts` / `pushNotificationService.ts` falling back to `EXPO_PUBLIC_DELIVERY_API_URL` / `EXPO_PUBLIC_PARTNER_AUTH_API_URL` for non-cloud routes).

---

## 2. Authentication & Session Findings

- **Login & Registration (`services/partnerAuthService.ts`, `app/(auth)/login.tsx`, `app/(auth)/register.tsx`):**
  - `POST /api/auth/login` (`{ identifier, password }`), `POST /api/auth/register` (`role: 'RIDER'`), `POST /api/partners/apply` (`type: 'RIDER'`), `GET /api/auth/me`, and `GET /api/riders/me` are wired.
  - `adaptCloudRiderAuthResponse()` and `fetchAuthMe()` strictly enforce `role === 'RIDER'`, rejecting `CUSTOMER` and `PARTNER` accounts with `UNAUTHORIZED`.
- **Session Persistence & Expiry (`services/partnerSessionStorage.ts`, `store/partnerAuthStore.ts`):**
  - Persists `{ accessToken, partner }` in `expo-secure-store` (`zisti_partner_auth_session_v1`), checks `isPartnerSessionExpired()`, and validates via `GET /auth/me` + `GET /riders/me` on `restoreSession()`.
  - `logout()` clears `SecureStore`, stops background GPS, and resets store state without inventing a cloud logout endpoint.
- **Guest & Approval Gating (`app/index.tsx`, `app/(tabs)/_layout.tsx`, `store/partnerAuthStore.ts`):**
  - `loginAsGuest()` returns early if `!__DEV__`; welcome screen button and tab layout bypass are gated behind `__DEV__`.
  - Operational tabs require `canPartnerGoOnDuty(partner.accountStatus)` (`APPROVED`); unapproved/pending/rejected riders are redirected to `/(auth)/approval-status`.

---

## 3. Dispatch & Availability Findings

- **Availability (`GET /api/riders/me`, `PATCH /api/riders/status`):**
  - `toggleDutyRemote()` checks `canPartnerGoOnDuty`, prevents duplicate calls via `isAvailabilityUpdating`, and updates `isOnline` only after server confirmation.
- **Orders & Offers (`GET /api/riders/orders`, `POST /api/riders/orders/:id/{accept,reject}`):**
  - `listAvailableOffers()` partitions unassigned non-terminal orders into `availableOffers` and rider-assigned active orders into `activeAssignment`.
  - `acceptOfferRemote()` and `declineOfferRemote()` guard against concurrent actions (`isDispatchActionInFlight`), block accepting a second order while `activeDelivery` is present, handle `409 CONFLICT`, and refresh orders on success.

---

## 4. Pickup & Completion Findings

- **Pickup (`PATCH /api/riders/orders/:id/pickup`):**
  - `navigation.tsx` prompts for a 4-digit `pickupOtp` and calls `pickupOrderRemote()` (`deliveryDispatchService.pickupOrder`) with `isPickingUp` + `isDispatchActionInFlight` duplicate guards.
- **Completion (`PATCH /api/riders/orders/:id/complete`):**
  - `complete.tsx` + `deliveryStore.completeDelivery()` send `{ deliveryOtp }` to `PATCH /api/riders/orders/:id/complete`, clear `activeDelivery` and stop GPS only after server confirmation, and refresh `refreshActiveAssignment()` + `fetchAvailableOffers()`.

---

## 5. GPS & Permission Findings

- **Background & Foreground (`services/backgroundLocationService.ts`, `app/navigation.tsx`, `app/_layout.tsx`):**
  - Requests foreground and background permissions separately; handles `SERVICES_DISABLED`, `FOREGROUND_DENIED`, and `BACKGROUND_DENIED` cleanly (`navigation.tsx` shows Settings prompt on denial).
  - `BACKGROUND_LOCATION_TASK` throttles updates (`15_000ms` / `25m`, `Accuracy.Balanced`) and uploads to `PATCH /api/riders/location`.
  - `processBackgroundLocationLocations()` and `uploadLocation()` refuse to upload without an active delivery and authenticated session, automatically calling `stopBackgroundDeliveryTracking()` when no delivery is active or on completion/logout.

---

## 6. Delivery History & Earnings Findings

- **Delivery History (`deliveryDispatchService.getDeliveryHistory`, `app/(tabs)/orders.tsx`):**
  - Uses `GET /api/riders/orders`, filtering only terminal orders (`DELIVERED`/`COMPLETED` and `CANCELLED`/`REJECTED`/`FAILED`), with `inFlightRef` duplicate-request protection, loading, empty, error/retry, and pull-to-refresh states.
  - Does not mislabel customer `deliveryFee` as rider earnings (`amount: 0`).
- **Earnings & Dashboard (`services/partnerEarningsService.ts`, `app/(tabs)/earnings.tsx`, `app/(tabs)/index.tsx`):**
  - Unsupported `GET /earnings?period=...` call was removed; `fetchEarningsDashboard()` returns `BACKEND_UNAVAILABLE` so `earnings.tsx` displays an honest unavailable state.
  - Dashboard `Today's Earnings` and `Online Hours` display `'--'`; `Completed` displays the count of delivered orders from `GET /api/riders/orders`.

---

## 7. Production Safety Findings

- **Static Scan (`grep -rn "MOCK_\|4821\|localhost\|127\.0\.0\.1\|postgresql://"`):**
  - Zero `MOCK_` fixtures, zero hardcoded `4821` OTPs, zero `postgresql://` strings, and zero exposed secrets in `apps/delivery-app`.
  - `utils/apiConfig.ts` rejects `localhost`/`127.0.0.1` in production builds.

---

## 8. Backend Contract Mismatches (Remaining Hygiene Items)

1. **Unused `advanceStage` in `services/deliveryDispatchService.ts` (line 523):** Still references legacy `/deliveries/${assignmentId}/stage` (no longer called by `deliveryStore.ts`).
2. **`services/partnerSupportService.ts` (lines 41–45):** `getPartnerSupportApiBaseUrl()` falls back to `getDeliveryDispatchApiBaseUrl()`, which will send `GET/POST /partner/support/*` (404 on cloud) when `EXPO_PUBLIC_DELIVERY_API_URL` is configured for cloud.
3. **`services/pushNotificationService.ts` (line 68):** Reads `EXPO_PUBLIC_PARTNER_AUTH_API_URL` and calls `/partner/notifications/token` (404 on cloud if pointed to `/root/zisti-app/backend`).

---

## 9. Test Results (Observed After Phase 5B.4B)

| Check | Type | Result |
|---|---|---|
| `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | Static TypeScript | **Passed** (0 errors) |
| `run_delivery_5b1_tests.cjs` | Mocked unit/integration | **Passed** |
| `run_delivery_5b2_tests.cjs` | Mocked unit/integration | **Passed** |
| `run_delivery_5b3_tests.cjs` | Mocked unit/integration | **Passed** |
| `run_delivery_5b4b_tests.cjs` | Mocked unit/integration | **Passed** |
| Live Cloud API / Physical-Device Tests | Live / Device | **Not yet executed** (requires `EXPO_PUBLIC_DELIVERY_API_URL` in local `.env` + Expo Go) |

---

## 10. Priority Issues Summary

- **Critical:** None.
- **High:** None.
- **Medium:**
  1. Remove unused `advanceStage` (`/deliveries/:id/stage`) from `deliveryDispatchService.ts`.
  2. Gate `partnerSupportService.ts` and `pushNotificationService.ts` behind explicit feature-specific env vars (`EXPO_PUBLIC_PARTNER_SUPPORT_API_URL` / `EXPO_PUBLIC_PARTNER_PUSH_API_URL`) or disable cloud calls when unsupported so they don't fire 404 requests against `/root/zisti-app/backend`.
- **Low:**
  1. Live end-to-end verification on physical device once `EXPO_PUBLIC_DELIVERY_API_URL` is configured.

---

## 11. Recommended Phase 5B.5B Fix Plan

1. Remove dead `advanceStage` from `deliveryDispatchService.ts`.
2. Prevent `partnerSupportService.ts` and `pushNotificationService.ts` from sending 404 requests to cloud `/root/zisti-app/backend` unless dedicated support/push URLs are configured.
3. Re-run `tsc` and all Phase 5B test suites.

---

## 12. Remaining Live API & Device Verification Requirements

- Configure `EXPO_PUBLIC_DELIVERY_API_URL` locally (without committing `.env`) and test full rider flow on physical iOS/Android Expo Go: Login (`RIDER`) → Online toggle → Accept order → Pickup OTP → Background GPS → Delivery OTP completion → Order history.
