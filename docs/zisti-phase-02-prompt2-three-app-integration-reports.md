# ZISTI — Prompt 2: Three-App Integration Test Reports & Cross-App Defects

**Date:** 2026-12-28  
**Backend Verified Against:** `/Users/sujithd.n/Desktop/zisti-food-backend-dev` + isolated PostgreSQL 18 (`zisti_inventory_test` on `127.0.0.1:5439`)  
**Mobile Apps Verified:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**Important Environment Note:** `adb` and Android `emulator` are not installed on this MacBook, and no physical Android/iOS device is attached. Therefore, **native Android/iOS UI screen rendering and device gesture/permission execution are `BLOCKED`**, while API integration, state stores, TypeScript, mocked regression suites, and real isolated-DB backend E2E contracts were executed and verified (`PASS`).

---

## 1. Customer App Test Report (`apps/customer-app`)

| Workflow / Area | Backend / Contract Verification | Mobile Regression / Static Check | Native Device UI |
|---|---|---|---|
| Registration & Password Login | `PASS` (`security.test.ts`, role forced to `CUSTOMER`) | `PASS` (`run_customer_dual_auth_tests.cjs`, `tsc --noEmit`) | `BLOCKED` (no `adb`/emulator) |
| Location Permission & Manual Location | `N/A` (client device permission) | `PASS` (verified in `tsc` & `run_customer_3b1_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Restaurant Discovery within 15 km | `PASS` (`cross_app_e2e.test.ts`: `GET /api/restaurants?lat=...&lng=...` returns `deliverable: true`, `availableQuantity`, `isAvailableForOrder`) | `PASS` (`run_customer_3b1_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Menu, Cart & Inventory Availability | `PASS` (`inventory.test.ts` + `cross_app_e2e.test.ts`: `409` on out-of-stock/oversell, `inStock: false` rejected) | `PASS` (`run_customer_3b2_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Address Management | `PASS` (schema & `user.controller` verified) | `PASS` (`run_customer_3b4_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Dynamic Seasonal Coupons | `PASS` (`inventory.test.ts` + `cross_app_e2e.test.ts`: `GET /api/coupons`, `POST /api/coupons/validate` with `kind: "COUPON"`, expired rejected) | `PASS` (`run_customer_3b2_tests.cjs`, `run_customer_3b4_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Checkout & Idempotent Order Placement | `PASS` (`inventory.test.ts` + `cross_app_e2e.test.ts`: `idempotencyKey` replay `200`, concurrent last-item `201` + `409`) | `PASS` (`checkout.tsx` updated to pass `idempotencyKey`; `tsc --noEmit` `exit 0`) | `BLOCKED` (no `adb`/emulator) |
| Order Tracking & Order History | `PASS` (`cross_app_e2e.test.ts`: `GET /api/orders/my-orders` returns `DELIVERED`) | `PASS` (`run_customer_3b3_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Mobile OTP / Forgot Password | `BLOCKED` (live VPS returns `404`; OTP module paused) | `UNTESTED` (live OTP disabled) | `BLOCKED` |

---

## 2. Restaurant App Test Report (`apps/restaurant-app`)

| Workflow / Area | Backend / Contract Verification | Mobile Regression / Static Check | Native Device UI |
|---|---|---|---|
| Partner Registration & Login | `PASS` (`orders.test.ts`, `cross_app_e2e.test.ts`) | `PASS` (`run_restaurant_4b1_tests.cjs`, `tsc --noEmit`) | `BLOCKED` (no `adb`/emulator) |
| Profile & Availability Toggle | `PASS` (`GET /api/restaurants/my-restaurant`) | `PASS` (`run_restaurant_4b1_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Menu Management & Inventory | `PASS` (`inventory.test.ts`: `trackInventory`, `stockQuantity`, `reservedQuantity`) | `PASS` (`run_restaurant_4b2_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Incoming Orders & Acceptance | `PASS` (`cross_app_e2e.test.ts`: `GET /api/restaurants/my-orders`, `PATCH /api/orders/:id/status` `ACCEPTED` commits stock & dispatches rider) | `PASS` (`run_restaurant_4b3_tests.cjs`, `run_phase_07d_reliability_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Rejection & Pre-Prep Restock | `PASS` (`inventory.test.ts`: `REJECTED` releases reservation; `CANCELLED` + `restockConfirmed: true` restores committed stock) | `PASS` (`run_restaurant_4b3_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Preparation / Handover Transition | `PASS` (`cross_app_e2e.test.ts`: `PREPARING` & `OUT_FOR_DELIVERY` transitions) | `PASS` (fixed `advanceOrderStage()` in `restaurantStore.ts` to transition via `OUT_FOR_DELIVERY`; `tsc --noEmit` `exit 0`) | `BLOCKED` (no `adb`/emulator) |
| Payout Summary & Reviews | `PASS` (`cross_app_e2e.test.ts`: `GET /api/restaurants/my-payout-summary` reflects `deliveredOrdersCount: 1`) | `PASS` (`run_restaurant_4b4_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |

---

## 3. Delivery Partner App Test Report (`apps/delivery-app`)

| Workflow / Area | Backend / Contract Verification | Mobile Regression / Static Check | Native Device UI |
|---|---|---|---|
| Rider Registration & Login | `PASS` (`rider.test.ts`, `cross_app_e2e.test.ts`: `RIDER` RBAC enforced) | `PASS` (`run_delivery_5b1_tests.cjs`, `tsc --noEmit`) | `BLOCKED` (no `adb`/emulator) |
| Rider Profile & Availability | `PASS` (`GET /api/riders/me`, `PATCH /api/riders/status`) | `PASS` (`run_delivery_5b2_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Delivery Offers & Acceptance | `PASS` (`rider.test.ts`, `cross_app_e2e.test.ts`: `GET /api/riders/orders` `{ offered, assigned, history }`, `POST /api/riders/orders/:id/accept`) | `PASS` (`run_delivery_5b2_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Pickup & Backend Pickup OTP | `PASS` (`cross_app_e2e.test.ts`: `PATCH /api/riders/orders/:id/pickup` `{ pickupOtp }` -> `OUT_FOR_DELIVERY`) | `PASS` (`run_delivery_5b3_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Delivery Navigation Coordinates | `PASS` (`cross_app_e2e.test.ts`: `restaurant.latitude` / `longitude` returned) | `PASS` (fixed `deliveryDispatchService.ts` to read `lat ?? latitude` and `lng ?? longitude`) | `BLOCKED` (no `adb`/emulator) |
| Completion & Backend Delivery OTP | `PASS` (`cross_app_e2e.test.ts`: `PATCH /api/riders/orders/:id/complete` `{ deliveryOtp }` -> `DELIVERED`, `isAvailable: true`) | `PASS` (`run_delivery_5b3_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |
| Delivery History & Earnings | `PASS` (`history` array in `GET /api/riders/orders`; dedicated `/earnings` API not present) | `PASS` (`run_delivery_5b4b_tests.cjs`, `run_delivery_5b5b_tests.cjs`) | `BLOCKED` (no `adb`/emulator) |

---

## 4. Cross-App Integration Defects Found & Fixed

1. **Fixed — Restaurant `advanceOrderStage()` vs `handoverOrder` OTP requirement:**
   - **Defect:** `apps/restaurant-app/store/restaurantStore.ts` called `handoverOrder(token, orderId)` without `pickupOtp`, which fails with HTTP `400 Pickup OTP is required` against `zisti-food-backend-dev`.
   - **Fix:** Updated `advanceOrderStage()` in `apps/restaurant-app/store/restaurantStore.ts` and `updateOrderStatus()` union in `apps/restaurant-app/services/restaurantOrderService.ts` to transition via `PATCH /orders/:id/status` with `status: 'OUT_FOR_DELIVERY'` (compatible with both the local inventory backend and the live VPS schema).
2. **Fixed — Delivery App `restaurant.lat/lng` vs `latitude/longitude` mismatch:**
   - **Defect:** `zisti-food-backend-dev` returns `restaurant.latitude` and `restaurant.longitude` in `GET /api/riders/orders`, while `apps/delivery-app/services/deliveryDispatchService.ts` only read `raw.restaurant?.lat` and `raw.restaurant?.lng`, causing pickup coordinates to default to `{ latitude: 0, longitude: 0 }`.
   - **Fix:** Updated `mapCloudOrderToDeliveryOffer` and `mapCloudOrderToActiveDelivery` in `apps/delivery-app/services/deliveryDispatchService.ts` to use `raw.restaurant?.lat ?? raw.restaurant?.latitude` and `raw.restaurant?.lng ?? raw.restaurant?.longitude`.
3. **Fixed — Delivery App missing `EXPIRED` terminal order status:**
   - **Defect:** `isTerminalOrderStatus()` in `apps/delivery-app/services/deliveryDispatchService.ts` did not treat `EXPIRED` (15-minute unaccepted order expiry) as terminal.
   - **Fix:** Added `'EXPIRED'` to `isTerminalOrderStatus()`.
4. **Fixed — Customer Checkout missing `idempotencyKey`:**
   - **Defect:** `apps/customer-app/app/checkout.tsx` did not pass an `idempotencyKey` to `createCloudOrder()`, risking duplicate orders on double-tap/retry.
   - **Fix:** Passed a per-checkout `idempotencyKey` from `checkout.tsx` to `createCloudOrder()`.
5. **Open / Environment Blocker — Live VPS Schema & Native Device Testing:**
   - Live VPS (`https://app.zisti.in/api`) still runs the pre-inventory schema (`zisti-schema-readonly.prisma`) until the owner approves/runs the Phase 2 VPS migration, and native Android/iOS UI testing requires an attached device or Android emulator (`adb` / `emulator` not installed locally).
