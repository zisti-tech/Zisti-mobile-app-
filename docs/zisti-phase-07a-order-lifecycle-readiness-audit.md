# ZISTI — PHASE 7A: ORDER LIFECYCLE READINESS AUDIT

**Date:** 2026-12-23  
**Mode:** Strictly READ-ONLY Audit (no source, backend, DB, `.env`, or order writes)  
**Target Apps:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**Cloud Backend:** `https://app.zisti.in/api` (`/root/zisti-app/backend`)

---

## 1. Executive Summary

Across all three Expo/React Native apps, the order lifecycle services, stores, and UI screens are implemented and verified under TypeScript and mocked integration suites (`VERIFIED` in mocked/static checks). Live REST and Socket.IO connectivity to `https://app.zisti.in` is `VERIFIED` for unauthenticated endpoints. However, end-to-end authenticated order transitions remain **`BLOCKED`** due to missing dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`), and two **High-priority** contract items were identified in the Restaurant → Delivery handover path (`READY_FOR_PICKUP` status acceptance and `pickupOtp` display/handover alignment).

---

## 2. Customer App Findings (`apps/customer-app`)

- **Cart & Server-Side Quote (`VERIFIED` mocked / `BLOCKED` live):** `checkout.tsx` calls `requestOrderQuote()` (`POST /api/orders/quote`) and renders server-returned `subtotal`, `deliveryFee`, `platformFee`, `gst`, `discount`, and `grandTotal` (`effectivePricing`).
- **Order Creation & Server ID/OTP (`VERIFIED` mocked / `BLOCKED` live):** `createCloudOrder()` (`POST /api/orders`) returns server-generated `order.id`, `order.totalAmount`, `order.deliveryOtp`, and `quote`. Production fails closed if `ordersBaseUrl` is unset; `__DEV__` fallback (`'4821'`) is strictly gated to `!ordersBaseUrl && __DEV__`.
- **History, Details & Cancellation (`VERIFIED` mocked / `BLOCKED` live):** `orders.tsx` (`GET /api/orders/my-orders`), `tracking/[orderId].tsx` (`GET /api/orders/:id`), and `cancelOrderById()` (`PATCH /api/orders/:id/cancel`) are wired with duplicate-request guards and `Alert.alert` confirmation.
- **Realtime & Delivery OTP (`VERIFIED` mocked / `BLOCKED` live):** `orderSocketService.ts` emits `join_customer` with `userId` and listens for `order_status_updated` and `rider_assigned`. `getDeliveryOtpVisibility(order)` is gated to `isAuthenticated && !user?.isGuest` and hides OTP on terminal/expired/pending stages.
- **Live Rider GPS on Customer Map (`NOT IMPLEMENTED` on backend):** `rider.controller.ts` does not broadcast live GPS coordinates to `customer_${userId}`.

---

## 3. Restaurant App Findings (`apps/restaurant-app`)

- **Incoming Orders (`VERIFIED` mocked / `BLOCKED` live):** `restaurantOrderService.fetchMyOrders()` (`GET /api/restaurants/my-orders`) maps cloud `PLACED` → `INCOMING`, `ACCEPTED`/`PREPARING` → `PREPARING`, `READY_FOR_PICKUP` → `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`/`DELIVERED` → `COMPLETED`, `CANCELLED` → `CANCELLED`.
- **Accept / Reject (`VERIFIED` mocked / `BLOCKED` live):** `acceptOrder()` sends `PATCH /api/orders/:id/status` with `{ status: 'ACCEPTED' }`; `rejectOrder()` sends `{ status: 'CANCELLED', reason }` after `Alert.alert` confirmation. Duplicate submissions are blocked via `processingOrderIds`.
- **Preparation → Ready → Handover (`NOT VERIFIED` live — Contract Risk):** `advanceOrderStage()` sends `{ status: 'READY_FOR_PICKUP' }` from `PREPARING`, then calls `PATCH /api/orders/:id/handover` from `READY_FOR_PICKUP`. Phase 3A documented cloud statuses as `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` (without `READY_FOR_PICKUP`), so `READY_FOR_PICKUP` requires live verification.
- **Pickup OTP Visibility (`NOT IMPLEMENTED` in UI):** `OrderCard.tsx` and `restaurantOrderService.ts` do not currently surface `pickupOtp` to the restaurant partner for verbal/handover confirmation with the rider.
- **Realtime (`NOT IMPLEMENTED` on backend):** Uses 20-second foreground polling in `index.tsx` and `orders.tsx`; no restaurant Socket.IO room exists.

---

## 4. Delivery Partner App Findings (`apps/delivery-app`)

- **Available Orders & Active Restoration (`VERIFIED` mocked / `BLOCKED` live):** `deliveryDispatchService.listAvailableOffers()` and `getActiveAssignment()` read `GET /api/riders/orders` and restore `activeDelivery` on reload.
- **Accept / Reject (`VERIFIED` mocked / `BLOCKED` live):** `POST /api/riders/orders/:id/accept` (with `409 CONFLICT` handling and single-active-delivery guard) and `POST /api/riders/orders/:id/reject`.
- **Pickup & Delivery OTP (`VERIFIED` mocked / `BLOCKED` live):** `navigation.tsx` prompts for 4-digit `pickupOtp` and calls `PATCH /api/riders/orders/:id/pickup` (`{ pickupOtp }`). `complete.tsx` prompts for 4-digit `deliveryOtp` and calls `PATCH /api/riders/orders/:id/complete` (`{ deliveryOtp }`). Both guard against duplicate submissions and update state only on server confirmation.
- **Background GPS (`VERIFIED` local/mocked / `BLOCKED` live):** `backgroundLocationService.ts` uploads to `PATCH /api/riders/location` only while `activeDelivery && isAuthenticated`, stopping automatically on completion or logout.

---

## 5. Backend Findings (`/root/zisti-app/backend`)

- **Verified Unauthenticated / Invalid-Token Protection (`VERIFIED` live):** `GET /api/auth/me`, `GET /api/restaurants/my-restaurant`, and `GET /api/riders/me` all return `HTTP 401` without a valid JWT.
- **Socket.IO Transport (`VERIFIED` live):** `https://app.zisti.in/socket.io/` responds `HTTP 200` on polling and upgrades cleanly to `websocket`.
- **Unsupported / Missing Capabilities (`NOT IMPLEMENTED`):** Live rider GPS Socket.IO broadcast to `customer_${userId}`, restaurant-side Socket.IO incoming order push, payment gateway signature verification in `checkout.tsx`.

---

## 6. Order Lifecycle Transition Table

| Stage | App | Endpoint & Payload | Expected Cloud Status | Audit Status |
|---|---|---|---|---|
| 1. Place Order | Customer | `POST /api/orders` | `PLACED` | **VERIFIED (mocked) / BLOCKED (live)** |
| 2. Accept Order | Restaurant | `PATCH /api/orders/:id/status` `{ status: 'ACCEPTED' }` | `ACCEPTED` | **VERIFIED (mocked) / BLOCKED (live)** |
| 3. Prepare / Ready | Restaurant | `PATCH /api/orders/:id/status` `{ status: 'READY_FOR_PICKUP' }` | `PREPARING` or `READY_FOR_PICKUP` | **NOT VERIFIED (status enum risk)** |
| 4. Accept Delivery | Delivery | `POST /api/riders/orders/:id/accept` | Rider assigned | **VERIFIED (mocked) / BLOCKED (live)** |
| 5. Handover | Restaurant | `PATCH /api/orders/:id/handover` | Handed over | **NOT VERIFIED (`pickupOtp` UI gap)** |
| 6. Pickup OTP | Delivery | `PATCH /api/riders/orders/:id/pickup` `{ pickupOtp }` | `OUT_FOR_DELIVERY` | **VERIFIED (mocked) / BLOCKED (live)** |
| 7. Delivery OTP | Delivery | `PATCH /api/riders/orders/:id/complete` `{ deliveryOtp }` | `DELIVERED` | **VERIFIED (mocked) / BLOCKED (live)** |
| 8. Customer Sync | Customer | Socket.IO `order_status_updated` + `GET /api/orders/:id` | `DELIVERED` | **VERIFIED (mocked) / BLOCKED (live)** |

---

## 7. API Contract Mismatches & Risks

1. **Restaurant `READY_FOR_PICKUP` vs Cloud Status Enum:** `restaurantOrderService.ts` sends `READY_FOR_PICKUP`, whereas Phase 3A recorded cloud statuses as `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`.
2. **Restaurant `pickupOtp` Display:** `restaurantOrderService.ts` / `OrderCard.tsx` does not map or display `pickupOtp` from `GET /api/restaurants/my-orders`.
3. **Customer Live Rider GPS:** `orderSocketService.ts` does not receive rider GPS coordinates because `rider.controller.ts` does not broadcast them.

---

## 8. Priority Issues

- **Critical:** None.
- **High:**
  1. Missing dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`) blocking live E2E verification.
  2. Restaurant `READY_FOR_PICKUP` transition and `pickupOtp` visibility on `OrderCard.tsx` need verification/alignment before live E2E testing.
- **Medium:**
  1. Restaurant & Delivery apps lack Socket.IO incoming-order push (polling / pull-to-refresh used).
  2. Live rider GPS broadcast to customer room not implemented on backend.
- **Low:**
  1. `checkout.tsx` local wallet deduction is client-only (no cloud wallet endpoint).

---

## 9. Tests Safely Runnable Without Authenticated Accounts

- Static TypeScript checks (`tsc --noEmit` on all 3 apps) — **VERIFIED** (`0` errors)
- Customer App unit tests (`apps/customer-app/test/*.test.mjs`) — **VERIFIED** (`18/18` passed)
- All 13 Phase 3B / 4B / 5B mocked integration suites — **VERIFIED** (`13/13` passed)
- Unauthenticated `GET /api/auth/me` & invalid-token `401` checks + Socket.IO polling/websocket handshake on `https://app.zisti.in` — **VERIFIED**

---

## 10. Tests Blocked by Missing Test Accounts

- Real customer quote & order creation (`POST /api/orders/quote`, `POST /api/orders`)
- Real restaurant order retrieval, accept/reject, status transition, and handover
- Real rider online toggle, order accept, `pickupOtp`, `PATCH /api/riders/location`, and `deliveryOtp` completion
- Real authenticated Socket.IO `join_customer` & `order_status_updated` delivery

---

## 11. Recommended Next Steps (Phase 7B)

1. Verify `PATCH /api/orders/:id/status` accepted values (`PREPARING` vs `READY_FOR_PICKUP`) and `pickupOtp` field on `GET /api/restaurants/my-orders` / `PATCH /api/orders/:id/handover`.
2. Surface `pickupOtp` on Restaurant `OrderCard.tsx` if returned by `my-orders` and align `advanceOrderStage` if cloud uses `PREPARING` → `/handover` directly.
3. Obtain dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`) to run the live 15-step order lifecycle E2E test.
