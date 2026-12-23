# ZISTI — FINAL THREE-APP PREVIEW BUILD GAP AUDIT

**Date:** 2026-12-23  
**Scope:** Strictly READ-ONLY comprehensive pre-build audit across:
- `apps/customer-app`
- `apps/restaurant-app`
- `apps/delivery-app`

**Restrictions Observed:** No source files, `.env.local` files, backend code, PostgreSQL database, or signing credentials were modified. Smart QR was untouched. No EAS builds were started.

---

## 1. Overall Readiness

| Dimension | Status | Summary |
| :--- | :--- | :--- |
| **Code-Level TypeScript, Config & Release Bundling** | `PASS` | All 3 apps pass `tsc --noEmit`, `expo config --type public`, `eas-cli config`, and release Android Hermes bundle export (`exit 0`). |
| **Mocked Integration & Regression Suites** | `PASS` | All 15 focused mocked suites passed (`exit 0`). |
| **EAS Project, Signing & Branding** | `PASS` | All 3 projects are aligned under `sujith22s-team`, have `preview` APK profiles with `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`, remote Android keystores, and `1024 × 1024` icons. |
| **Live Backend Contract Alignment & E2E Flow** | `BLOCKED` / `NOT VERIFIED` | Cloud backend source (`/root/zisti-app/backend`) and dedicated test accounts (`CUSTOMER`, `PARTNER`, `RIDER`) are unavailable; `READY_FOR_PICKUP`, `pickupOtp`, and real OTP/username auth remain unverified live. |
| **Physical Device Testing (Android & iOS)** | `NOT VERIFIED` | No physical Android/iOS device E2E test execution has been performed on the latest fixed code (`customer-app` Guest fix applied after the `6ec793d5` commit). |

**Verdict:** The three apps are **code-ready and EAS-config-ready** for internal tester preview APKs, **NOT production-ready** until the `BLOCKED` / `NOT VERIFIED` backend and physical-device items below are resolved.

---

## 2. Customer App Findings (`apps/customer-app`)

| Area | Status | Evidence & Notes |
| :--- | :--- | :--- |
| **Guest White-Screen Crash Fix** | `PASS` (Code) / `NOT VERIFIED` (Device) | Fixed `currentCard.piecesUnlocked` undefined crash in `app/(tabs)/index.tsx` and added `CustomerErrorBoundary` in `app/_layout.tsx`. Verified via `tsc`, release Android bundle export, and `run_customer_guest_fix_tests.cjs`. Needs new APK build + device test (existing `6ec793d5` APK predates this fix). |
| **Guest Browsing & Protected Actions** | `PASS` | Guest can browse Home, Search, Restaurant Detail, Dish Detail, and Cart; `profile.tsx`, `orders.tsx`, `edit-profile.tsx`, `tracking/[orderId].tsx` gate authenticated actions. |
| **Authentication & OTP** | `BLOCKED` (Backend) | `authService.ts` implements `/auth/register`, `/auth/login` (`{ identifier, password }`), `/auth/otp/send`, `/auth/otp/verify`, `/auth/password/*`, `/auth/session/refresh`, `/auth/logout`, `/auth/me`. Cloud backend currently lacks real SMS/OTP, username/temp-password generation, and password reset/refresh routes. |
| **Catalogue, Search & Detail** | `PASS` (Code) / `NOT VERIFIED` (Live) | `catalogueService.ts` wires `GET /restaurants`, `GET /restaurants/:id`, `GET /restaurants/:id/reviews`. |
| **Cart, Quote & Checkout** | `PASS` (Code) / `BLOCKED` (Payment) | `POST /orders/quote` and `POST /orders` wired; COD supported. Online payment gateway (`IS_PAYMENT_GATEWAY_CONFIGURED`) is not configured in production (`COD` default). |
| **Meal Pass & Packages** | `NOT VERIFIED` / Local Only | `meal-pass.tsx` and `packages/*` operate on local `walletStore` / `packagesStore`; no confirmed cloud backend endpoints for Meal Pass deposits or bulk package orders. |
| **Order History, Cancel & Tracking** | `PASS` (Code) / `NOT VERIFIED` (Live) | `GET /orders/my-orders`, `GET /orders/:id`, `PATCH /orders/:id/cancel`, Socket.IO (`join_customer`, `order_status_updated`, `rider_assigned`), reconnect recovery, and 20s fallback polling wired. |

---

## 3. Restaurant App Findings (`apps/restaurant-app`)

| Area | Status | Evidence & Notes |
| :--- | :--- | :--- |
| **Auth, Onboarding & Role Guard** | `PASS` (Code) / `NOT VERIFIED` (Live) | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /partners/apply`, `GET /restaurants/my-restaurant`; enforces `PARTNER` role. |
| **Dashboard, Orders & Polling** | `PASS` (Code) | `GET /restaurants/my-orders` wired with `_ordersRequestSeq`, `{ silent: true }` 20s polling, `ordersError` Retry banner, and malformed-field guards. |
| **`READY_FOR_PICKUP` Transition** | `BLOCKED` | `advanceOrderStage()` sends `PATCH /orders/:id/status` with `READY_FOR_PICKUP`; cloud backend enum support is unverified (`DOCUMENTATION ONLY` lists 6 statuses without `READY_FOR_PICKUP`). |
| **`pickupOtp` Display** | `FAIL` / `BLOCKED` | Restaurant App (`OrderCard.tsx`, `restaurantOrderService.ts`) does not map or display `pickupOtp` required by Delivery App pickup; whether `GET /restaurants/my-orders` returns `pickupOtp` is `BLOCKED`. |
| **Menu & Availability** | `PASS` (Code) / `NOT VERIFIED` (Live) | `POST/PATCH/DELETE /restaurants/dishes*` and outlet online/offline toggle wired. |
| **Payouts, Analytics & Reviews** | `PASS` (Code) / `NOT VERIFIED` (Live) | `GET /restaurants/my-payout-summary` and `GET /restaurants/:id/reviews` wired; analytics derived strictly from server data. |

---

## 4. Delivery Partner App Findings (`apps/delivery-app`)

| Area | Status | Evidence & Notes |
| :--- | :--- | :--- |
| **Auth, Application & `RIDER` Role** | `PASS` (Code) / `NOT VERIFIED` (Live) | Enforces `RIDER` role, SecureStore persistence, `__DEV__`-gated guest access. KYC file upload endpoint remains unavailable on cloud backend (`BLOCKED`). |
| **Availability & Offers Dispatch** | `PASS` (Code) / `NOT VERIFIED` (Live) | `GET /riders/me`, `PATCH /riders/status`, `GET /riders/orders`, `POST /riders/orders/:id/accept|reject` with `_offersRequestSeq` / `_assignmentRequestSeq` and `try/catch` lock cleanup. |
| **Pickup & Delivery OTP** | `PASS` (Code) / `NOT VERIFIED` (Live) | Validates `/^\d{4}$/`, sends `{ pickupOtp }` to `PATCH /riders/orders/:id/pickup` and `{ deliveryOtp }` to `PATCH /riders/orders/:id/complete`. |
| **GPS Upload & Background Location** | `PASS` (Code) / `NOT VERIFIED` (Device) | `PATCH /riders/location` and `expo-location` / `expo-task-manager` background task wired. |
| **Delivery History** | `PASS` (Code) / `NOT VERIFIED` (Live) | `GET /riders/orders` mapped cleanly (`activeDelivery` separated from completed/cancelled history). |
| **Earnings & Partner Support** | `PASS` (Safe Disabled) / `BLOCKED` (Backend) | Unsupported `/earnings` and `/partner/support/*` requests are blocked from firing in production and show explicit unavailable UI (`BACKEND_UNAVAILABLE`). |

---

## 5. Backend Integration Gaps (`BLOCKED` / `NOT VERIFIED`)

1. **`READY_FOR_PICKUP` Backend Contract (`BLOCKED`):** Unverified against `/root/zisti-app/backend`; if unsupported, `advanceOrderStage()` in Restaurant App will fail on `PREPARING` -> `READY_FOR_PICKUP`.
2. **Restaurant `pickupOtp` Exposure (`BLOCKED`):** Unverified whether `GET /restaurants/my-orders` returns `pickupOtp` for restaurant handover to riders.
3. **Rider GPS Broadcast (`NOT IMPLEMENTED`):** Delivery App uploads coordinates to `PATCH /riders/location`, but cloud backend does not emit rider GPS coordinates to Customer Socket.IO room `customer_${userId}`.
4. **Authentication & Role Authorization (`BLOCKED` Live):** Cloud `GET /api/auth/me` returned `HTTP 401` (`LIVE VERIFIED`), confirming endpoint reachability, while authenticated role-by-role E2E flows remain `NOT VERIFIED` without test accounts.

---

## 6. Security and Production Findings

| Check | Status | Details |
| :--- | :--- | :--- |
| **Demo Auth / Mock Data / Fake OTPs** | `PASS` | Gated behind `__DEV__` (and `!getCustomerApiUrl()` where applicable); zero production mock leakage. |
| **Hardcoded Credentials / Secrets / DB Access** | `PASS` | No secrets, JWT secrets, or direct DB connections in mobile code; only `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`. |
| **Session Storage & Role Separation** | `PASS` | `expo-secure-store` used across all 3 apps; `CUSTOMER`, `PARTNER`, `RIDER` roles enforced. |

---

## 7. Android EAS Build Configuration

| Check | Customer | Restaurant | Delivery | Status |
| :--- | :--- | :--- | :--- | :--- |
| **EAS Project & Owner** | `@sujith22s-team/zisti-customer` (`b6dc8229-3e66-44fa-a162-169a3770b3c2`) | `@sujith22s-team/zisti-restaurant` (`cdc628f5-ebdd-4d1e-acd8-1fbff09c937d`) | `@sujith22s-team/zisti-delivery` (`84fa4a51-92cc-4881-9349-cd40fa3d4f18`) | `PASS` |
| **Android `package`** | `com.zisti.customer` | `com.zisti.restaurant` | `com.zisti.delivery` | `PASS` |
| **`eas.json` `preview` (`apk`) + `EXPO_PUBLIC_API_URL`** | `https://app.zisti.in/api` | `https://app.zisti.in/api` | `https://app.zisti.in/api` | `PASS` |
| **Remote Android Keystore** | `5lnUseIJdv` | Remote keystore created | `BQY-IXoXkM` | `PASS` |
| **Icons (`1024 × 1024`), Adaptive Icons & Splash** | Valid PNGs | Valid PNGs (shared Zisti logo) | Valid PNGs | `PASS` |
| **Expo Plugins & Native Deps** | `expo-router`, `expo-location`, `expo-secure-store` | `expo-router`, `expo-secure-store` | `expo-router`, `expo-location`, `expo-secure-store`, `expo-notifications` | `PASS` |

---

## 8. Test Results (Actual Commands & Exit Codes)

- **TypeScript (`VERIFIED FROM SOURCE`, Exit Code `0`):**
  - `npx tsc -p apps/customer-app/tsconfig.json --noEmit` (`0`)
  - `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` (`0`)
  - `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` (`0`)
- **Release Android Bundle Export (`VERIFIED FROM SOURCE`, Exit Code `0`):**
  - `apps/customer-app`: `EXPO_PUBLIC_API_URL=https://app.zisti.in/api npx expo export --platform android` -> `1499 modules`, `.hbc` bundle (`0`)
  - `apps/restaurant-app`: `EXPO_PUBLIC_API_URL=https://app.zisti.in/api npx expo export --platform android` (`0`)
  - `apps/delivery-app`: `EXPO_PUBLIC_API_URL=https://app.zisti.in/api npx expo export --platform android` (`0`)
- **Focused Mocked Regression Suites (`MOCKED TEST`, Exit Code `0`):**
  - Customer: `run_customer_3b1_tests.cjs`, `run_customer_3b2_tests.cjs`, `run_customer_3b3_tests.cjs`, `run_customer_3b4_tests.cjs`, `run_customer_guest_fix_tests.cjs` — **ALL PASSED**
  - Restaurant: `run_restaurant_4b1_tests.cjs`, `run_restaurant_4b2_tests.cjs`, `run_restaurant_4b3_tests.cjs`, `run_restaurant_4b4_tests.cjs` — **ALL PASSED**
  - Delivery: `run_delivery_5b1_tests.cjs`, `run_delivery_5b2_tests.cjs`, `run_delivery_5b3_tests.cjs`, `run_delivery_5b4b_tests.cjs`, `run_delivery_5b5b_tests.cjs` — **ALL PASSED**
  - Cross-App Reliability: `run_phase_07d_reliability_tests.cjs` — **PASSED**

---

## 9. Missing Features & Incomplete Implementations

- **Cloud Backend:** Real SMS/OTP send/verify, username + temporary password generation, password reset/change, token refresh/invalidation, rider GPS Socket.IO broadcast, rider KYC upload, rider earnings/support APIs.
- **Customer App:** Online payment gateway (Razorpay/Stripe) disabled until configured; Meal Pass & Packages are local-only without cloud endpoints.
- **Restaurant App:** `pickupOtp` display not implemented; `READY_FOR_PICKUP` backend contract unverified.

---

## 10. Prioritized Work Required Before Sharing Final Preview APKs

1. **Rebuild Customer Preview APK (`CRITICAL`):** The latest `customer-app` Guest white-screen fix (`app/(tabs)/index.tsx` & `app/_layout.tsx`) was applied **after** commit `6ec793d5` (the `5:55 PM` EAS build); a fresh `customer-app` preview APK must be built and verified on an Android device so testers do not hit the white screen.
2. **Verify `READY_FOR_PICKUP` & `pickupOtp` Against Cloud Backend (`HIGH`):** Confirm with `/root/zisti-app/backend` or approved `PARTNER`/`RIDER` test accounts before testers run full E2E kitchen-to-rider handover.
3. **Execute Live Smoke Test With Dedicated Test Accounts (`HIGH`):** Verify Guest browsing + authenticated `CUSTOMER`, `PARTNER`, and `RIDER` logins and one test order on real Android devices before wider tester distribution.
