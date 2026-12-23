# ZISTI PHASE 6A — THREE-APP INTEGRATION & PRODUCTION READINESS AUDIT

**Date:** 2026-12-23  
**Mode:** Read-Only Audit (no source, backend, DB, `.env`, Nginx, or VPS modifications)  
**Applications Audited:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**Cloud Backend Reference:** `/root/zisti-app/backend` (`pm2: zisti-backend`)

---

## 1. Overall Project Integration Status

All three Expo/React Native applications (`customer-app`, `restaurant-app`, `delivery-app`) are now integrated at the TypeScript/service/store/screen layer with the existing Zisti cloud backend contracts (`/api/*`), pass `tsc --noEmit` with `0` errors, and pass all mocked unit/integration suites (`3` ESM suites / `18` tests + `13` Phase 3B/4B/5B mocked suites). All production mock-data fallbacks and guest bypasses are gated behind `__DEV__` (or removed). Local `.env` files are intentionally absent in all three app directories pending live API hostname configuration (`EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_RESTAURANT_API_URL` / `EXPO_PUBLIC_DELIVERY_API_URL`).

---

## 2. Customer App Findings (`apps/customer-app`)

- **Auth & Session:** `services/authService.ts` + `services/sessionStorage.ts` (`expo-secure-store`) adapt `{ token, user }` → `{ accessToken, user }` cleanly; `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_AUTH_API_URL` supported.
- **Catalogue, Cart & Checkout:** `catalogueService.ts`, `couponService.ts`, `addressService.ts`, and `orderService.ts` wired to `/api/restaurants*`, `/api/coupons*`, `/api/users/addresses*`, `POST /api/orders/quote`, and `POST /api/orders`.
- **Orders, Tracking & OTP:** `orderService.ts` (`GET /api/orders/my-orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`), `orderSocketService.ts` (`join_customer`, `order_status_updated`, `rider_assigned`), and `tracking/[orderId].tsx` (server-issued `deliveryOtp` only, gated to authenticated non-guest).
- **Profile, Reviews & Scratch:** `profileService.ts` (`GET/PATCH /api/users/profile`), `reviewService.ts` (`GET /api/restaurants/:id/reviews`, `POST /api/reviews`), and `scratchService.ts` (`GET /api/scratch/current`, `POST /api/scratch/claim`, `POST /api/scratch/validate`).
- **Production Safety:** `MOCK_RESTAURANTS`, `MOCK_ACTIVE_ORDER`, `MOCK_COUPONS`, `INITIAL_CARDS` are gated behind `__DEV__` (and `!getCustomerApiUrl()` where applicable). Note: `checkout.tsx:248` (`let confirmedOtp = __DEV__ ? '4821' : '';`) is strictly `__DEV__`-gated.

---

## 3. Restaurant App Findings (`apps/restaurant-app`)

- **Auth & Onboarding:** `restaurantAuthService.ts` wired to `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/partners/apply` (`type: 'RESTAURANT'`), and `GET /api/restaurants/my-restaurant`, enforcing `role === 'PARTNER'`.
- **Profile & Menu:** `restaurantProfileService.ts` (`GET/PATCH /api/restaurants/my-restaurant`) and `restaurantMenuService.ts` (`POST /api/restaurants/dishes`, `PATCH/DELETE /api/restaurants/dishes/:id`).
- **Orders & Kitchen:** `restaurantOrderService.ts` wired to `GET /api/restaurants/my-orders`, `PATCH /api/orders/:id/status` (`ACCEPTED`, `READY_FOR_PICKUP`, `CANCELLED`), `PATCH /api/orders/:id/handover`, and `PATCH /api/orders/:id/complete` with 20s foreground polling and duplicate guards.
- **Payouts, Reviews, Analytics & Status:** `restaurantInsightsService.ts` wired to `GET /api/restaurants/my-payout-summary`, `GET /api/restaurants/:id/reviews`, `PATCH /api/restaurants/my-restaurant/status` (`{ isOpen }`), and derived analytics (`hourlyOrders`/`topDishes` honestly empty; review replies disabled).
- **Production Safety:** All `MOCK_RESTAURANT_*` fixtures in `restaurantStore.ts` gated behind `isDevUnconfigured` (`__DEV__ && !getRestaurantAuthApiBaseUrl()`).
- **Missing Build Config:** `apps/restaurant-app/eas.json` is not yet created (`customer-app/eas.json` and `delivery-app/eas.json` exist).

---

## 4. Delivery App Findings (`apps/delivery-app`)

- **Auth & Approval:** `partnerAuthService.ts` + `partnerSessionStorage.ts` wired to `POST /api/auth/login`, `POST /api/auth/register` (`role: 'RIDER'`), `GET /api/auth/me`, `POST /api/partners/apply` (`type: 'RIDER'`), and `GET /api/riders/me`, rejecting `CUSTOMER`/`PARTNER` roles.
- **Guest Security:** `loginAsGuest()` and `Continue as Guest (DEV) →` strictly gated behind `__DEV__`.
- **Availability, Dispatch & Lifecycle:** `deliveryDispatchService.ts` wired to `GET /api/riders/me`, `PATCH /api/riders/status`, `GET /api/riders/orders`, `POST /api/riders/orders/:id/{accept,reject}`, `PATCH /api/riders/orders/:id/pickup` (`{ pickupOtp }`), and `PATCH /api/riders/orders/:id/complete` (`{ deliveryOtp }`).
- **GPS & Permissions:** `backgroundLocationService.ts` (`expo-location` + `expo-task-manager`) uploads to `PATCH /api/riders/location` only when `activeDelivery && isAuthenticated`.
- **Unsupported Features Safely Disabled:** `partnerEarningsService.ts`, `partnerSupportService.ts`, `pushNotificationService.ts`, and `onboardingService.ts` (without `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL`) fail cleanly without 404 network calls or fake success.

---

## 5. Shared Backend API Compatibility

- **Auth:** `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me` — **Aligned** across all 3 apps (`{ token, user }` adapted cleanly).
- **Roles:** `CUSTOMER`, `PARTNER`, `RIDER` — **Enforced** in each app's auth adapter and `/auth/me` check.
- **Pricing & Coupons:** `POST /api/orders/quote`, `GET /api/coupons`, `POST /api/coupons/validate` — **Aligned**; server calculates GST, delivery fee, platform fee, and discounts.
- **Socket.IO:** Customer room `customer_${userId}` via `join_customer` (`order_status_updated`, `rider_assigned`) — **Aligned**; live rider GPS broadcast to customer room is not yet implemented on the cloud backend.

---

## 6. Complete 15-Step Order Lifecycle Verification

| Step | Action | Responsible App | Endpoint & Contract | Status Transition | Dependency / Gap |
|---|---|---|---|---|---|
| 1 | Customer registers & logs in | Customer App | `POST /api/auth/register`, `/login` | Authenticated (`CUSTOMER`) | None |
| 2 | Customer selects restaurant | Customer App | `GET /api/restaurants`, `/restaurants/:id` | Browse | None |
| 3 | Customer adds dishes to cart | Customer App | Local `cartStore` | Cart populated | None |
| 4 | Server calculates final price | Customer App | `POST /api/orders/quote` | Quote returned | None |
| 5 | Customer places order | Customer App | `POST /api/orders` | `PLACED` | Payment gateway (`Razorpay`) not yet wired |
| 6 | Restaurant receives & accepts | Restaurant App | `GET /api/restaurants/my-orders`, `PATCH /api/orders/:id/status` | `PLACED` → `ACCEPTED` | Uses 20s polling (no restaurant Socket.IO) |
| 7 | Restaurant prepares order | Restaurant App | `PATCH /api/orders/:id/status` | `ACCEPTED` → `READY_FOR_PICKUP` | Verify cloud accepts `READY_FOR_PICKUP` in live test |
| 8 | Rider goes online | Delivery App | `PATCH /api/riders/status` (`{ isOnline: true }`) | Rider online | Rider must be `APPROVED` |
| 9 | Rider accepts delivery | Delivery App | `POST /api/riders/orders/:id/accept` | Rider assigned | None |
| 10 | Restaurant hands over order | Restaurant App | `PATCH /api/orders/:id/handover` | Handover | Verify `pickupOtp` requirement on cloud |
| 11 | Rider verifies pickup OTP | Delivery App | `PATCH /api/riders/orders/:id/pickup` (`{ pickupOtp }`) | `OUT_FOR_DELIVERY` | None |
| 12 | Rider delivers order | Delivery App | `PATCH /api/riders/location` | En route | Live GPS not yet broadcast to Customer room |
| 13 | Rider verifies delivery OTP | Delivery App | `PATCH /api/riders/orders/:id/complete` (`{ deliveryOtp }`) | `DELIVERED` | None |
| 14 | Backend marks completed | Cloud Backend | `PATCH /api/riders/orders/:id/complete` | `DELIVERED` | None |
| 15 | Customer receives update | Customer App | Socket.IO `order_status_updated` + `GET /api/orders/:id` | `DELIVERED` | None |

---

## 7. Environment Configuration Findings

- **No `.env` files exist** in `apps/customer-app`, `apps/restaurant-app`, or `apps/delivery-app`.
- **Base URL Variables:**
  - Customer App: `EXPO_PUBLIC_API_URL` (plus optional overrides `EXPO_PUBLIC_AUTH_API_URL`, `EXPO_PUBLIC_ORDERS_API_URL`, `EXPO_PUBLIC_REALTIME_TRACKING_URL`).
  - Restaurant App: `EXPO_PUBLIC_RESTAURANT_API_URL` or `EXPO_PUBLIC_API_URL`.
  - Delivery App: `EXPO_PUBLIC_DELIVERY_API_URL` (plus optional `EXPO_PUBLIC_PARTNER_AUTH_API_URL`).
- **Host Safety:** All three apps reject `localhost` / `127.0.0.1` in production builds and do **not** assume `https://app.zisti.in` is the API URL.
- **Socket.IO URL:** `orderSocketService.ts` derives origin by stripping `/api` from `EXPO_PUBLIC_API_URL`.

---

## 8. Security & Production Safety Findings

- **Token Storage:** All 3 apps use `expo-secure-store` with expiry checks and no plaintext password/OTP persistence.
- **Mock/Demo Isolation:** All `MOCK_*` fixtures and `loginAsGuest()` are gated behind `__DEV__` (and unconfigured API checks).
- **No Exposed Secrets / Direct DB:** Zero `postgresql://` strings, zero Cloudinary secrets, and zero hardcoded API keys in mobile source.
- **Server-Authoritative Pricing & OTPs:** Customer checkout uses `POST /api/orders/quote` and server-issued `deliveryOtp`; Delivery App submits rider-entered `pickupOtp`/`deliveryOtp` to cloud endpoints.

---

## 9. Unsupported Backend Features (Summary)

- **Auth (Phase 2B):** Email verification, SMS OTP sending, password reset, token refresh, and server-side logout.
- **Customer App:** Online payment gateway signature verification, wallet/meal-pass APIs, live rider GPS coordinates in `customer_${userId}` socket room.
- **Restaurant App:** Dish image upload endpoint, review replies, hourly/top-dish analytics, itemized payout ledger, pending applicant status endpoint.
- **Delivery App:** Rider earnings/payouts, KYC document uploads, push token registration, SOS/support tickets.

---

## 10. Priority Issues Summary

- **Critical:** None.
- **High:**
  1. Missing local `.env` API URL (`EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_RESTAURANT_API_URL` / `EXPO_PUBLIC_DELIVERY_API_URL`) required for live API and physical-device testing.
- **Medium:**
  1. Missing `apps/restaurant-app/eas.json` for EAS production builds.
  2. Live backend verification needed for Step 7 (`READY_FOR_PICKUP` vs `PREPARING`) and Step 10 (`/handover` payload) in the 15-step lifecycle.
- **Low:**
  1. Legacy `run_05c_tests.cjs` in scratch directory references old pre-cloud build folder (`test-build/`).

---

## 11. Test Results (Observed)

| Check | Classification | Result |
|---|---|---|
| `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | Static TypeScript | **Passed** (0 errors) |
| `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` | Static TypeScript | **Passed** (0 errors) |
| `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | Static TypeScript | **Passed** (0 errors) |
| `node --test apps/customer-app/test/*.test.mjs` | Unit tests (3 suites, 18 tests) | **Passed** (18/18) |
| `run_customer_3b1` .. `run_customer_3b4` | Mocked integration (4 suites) | **Passed** |
| `run_restaurant_4b1` .. `run_restaurant_4b4` | Mocked integration (4 suites) | **Passed** |
| `run_delivery_5b1` .. `run_delivery_5b5b` | Mocked integration (5 suites) | **Passed** |
| Live Cloud API & Physical-Device Tests | Live / Device | **Not yet executed** |

---

## 12. Live API & Physical-Device Testing Prerequisites

1. Obtain the confirmed cloud API base URL (ending in `/api`, e.g. `https://<api-host>/api` — not `https://app.zisti.in`).
2. Configure local `.env` (gitignored) in each app (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_RESTAURANT_API_URL`, `EXPO_PUBLIC_DELIVERY_API_URL`).
3. Provision test accounts (`CUSTOMER`, approved `PARTNER` with restaurant, approved `RIDER`) on the cloud DB.
4. Run Expo Go on physical iOS/Android devices over LAN/tunnel and execute the 15-step order lifecycle end-to-end.

---

## 13. Recommended Phase 6B Plan & Deferred Items

- **Phase 6B:** Add `apps/restaurant-app/eas.json`, prepare local env validation/smoke-test checklist, and execute live cloud API + physical-device verification once the API base URL is provided.
- **Deferred to Phase 2B / Future Backend Work:** SMS OTP, email verification, password reset, token refresh, live rider GPS socket broadcast, payment gateway, rider earnings/KYC/SOS/push, and restaurant analytics/review replies.
