# Zisti Phase 2A — Mobile Production Security Preparation Report

**Workspace:** `/Users/sujithd.n/Desktop/Zisti`  
**Scope:** Local mobile apps only (`apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`). No VPS, database, `.env`, or Smart QR files were touched.

---

## 1. Files Modified & Created
- **Delivery Partner App (`apps/delivery-app`):**
  - Created `apps/delivery-app/utils/apiConfig.ts`
  - Modified `apps/delivery-app/store/partnerAuthStore.ts`
  - Modified `apps/delivery-app/app/index.tsx`
  - Modified `apps/delivery-app/app/(tabs)/_layout.tsx`
  - Modified `apps/delivery-app/services/partnerAuthService.ts`
  - Modified `apps/delivery-app/services/deliveryDispatchService.ts`
- **Customer App (`apps/customer-app`):**
  - Created `apps/customer-app/utils/apiConfig.ts`
  - Modified `apps/customer-app/services/authService.ts`
  - Modified `apps/customer-app/services/orderService.ts`
  - Modified `apps/customer-app/services/realtimeTrackingService.ts`
- **Restaurant App (`apps/restaurant-app`):**
  - Modified `apps/restaurant-app/services/restaurantAuthService.ts`

---

## 2. Task 1 — Delivery App Guest Authentication Hardening
- Gated `loginAsGuest()` in `apps/delivery-app/store/partnerAuthStore.ts` with `if (!__DEV__) return;`.
- Gated the `Continue as Guest (DEV) →` button and `isGuest` redirect in `apps/delivery-app/app/index.tsx` strictly behind `__DEV__`.
- Gated the `isGuest` tab bypass in `apps/delivery-app/app/(tabs)/_layout.tsx` strictly behind `__DEV__`.
- Production builds (`__DEV__ === false`) cannot enter `/(tabs)` without an authenticated, `APPROVED` partner session.

---

## 3. Task 2 — Consistent `EXPO_PUBLIC_API_URL` Configuration Layer
- Added `apps/customer-app/utils/apiConfig.ts` (`getCustomerApiUrl`) and `apps/delivery-app/utils/apiConfig.ts` (`getDeliveryApiUrl`), and updated `apps/restaurant-app/services/restaurantAuthService.ts` (`getRestaurantAuthApiBaseUrl`).
- Every app now supports a unified `EXPO_PUBLIC_API_URL` (while preserving app-specific overrides such as `EXPO_PUBLIC_AUTH_API_URL`, `EXPO_PUBLIC_ORDERS_API_URL`, `EXPO_PUBLIC_RESTAURANT_API_URL`, and `EXPO_PUBLIC_DELIVERY_API_URL`).
- All three configuration helpers reject `localhost` / `127.0.0.1` URLs in production builds (`!__DEV__`) and return `''` cleanly so services fail closed with `SERVICE_UNAVAILABLE` / `BACKEND_UNAVAILABLE` when unconfigured.

---

## 4. Task 3 — Authentication Architecture Audit (All 3 Apps)
| Check | Customer App | Restaurant App | Delivery Partner App |
|---|---|---|---|
| **Secure Token Storage** | `expo-secure-store` (`services/sessionStorage.ts`) | `expo-secure-store` (`services/restaurantSessionStorage.ts`) | `expo-secure-store` (`services/partnerSessionStorage.ts`) |
| **Initial State** | Unauthenticated (`isAuthenticated: false`) | Unauthenticated (`isAuthenticated: false`) | Unauthenticated (`isAuthenticated: false`) |
| **Session Restoration & Expiry** | Restores & rejects expired/malformed sessions | Restores & rejects expired/malformed sessions | Restores & rejects expired/malformed sessions |
| **Logout Cleanup** | Clears SecureStore & resets store | Revokes remote (when configured) & clears SecureStore | Revokes remote, stops GPS/push, clears SecureStore |
| **Route Protection** | Profile edit checks authenticated non-guest | `(tabs)/_layout.tsx` checks `isAuthenticated && emailVerified && registrationStatus === 'APPROVED'` | `(tabs)/_layout.tsx` checks `isAuthenticated && canPartnerGoOnDuty(accountStatus)` (guest strictly `__DEV__`-only) |

---

## 5. Remaining Authentication Blockers
1. **No `.env` / `EXPO_PUBLIC_API_URL` configured locally** in any of the three apps (intentionally left unset rather than guessing domains).
2. **Cloud backend gaps** identified in Phase 1 remain pending cloud-side work:
   - `verifyOtp` on `/root/zisti-app/backend` hardcodes `"123456"` with no `/otp/send` or SMS provider.
   - `SendPartnerCredentials` queue is a `console.log` stub with no email provider (blocking email verification, password reset, and credential emails).
   - Route path alignment between mobile auth/rider services and `/root/zisti-app/backend` (`/api/auth/*`, `/api/partners/apply`, `/api/riders/*`).

---

## 6. Test Results
- `npx tsc -p apps/customer-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `npx tsc -p apps/delivery-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `node --test apps/customer-app/test/*.test.mjs`: **18/18 passed across 3 suites**.
- `run_phase_02a_security_tests.cjs`: **Passed** (verified `__DEV__`-gated guest login, `EXPO_PUBLIC_API_URL` fallback, and localhost-in-production rejection).
- `run_delivery_06r_tests.cjs`: **Passed**.
- `run_restaurant_task08_tests.cjs`: **Passed**.
