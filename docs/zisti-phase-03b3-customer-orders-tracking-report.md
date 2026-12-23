# ZISTI PHASE 3B.3 — CUSTOMER ORDERS & TRACKING INTEGRATION REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app` only (no backend, DB, `.env`, Restaurant App, or Delivery App modifications)  
**Backend Reference:** Existing Zisti cloud backend (`/root/zisti-app/backend`)

---

## 1. Files Created & Modified

### Created
- [orderSocketService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/orderSocketService.ts) — Socket.IO client service connecting to the Zisti cloud server, joining `customer_${userId}` via `join_customer`, listening to `order_status_updated` and `rider_assigned`, deduplicating consecutive status events, handling reconnection, and cleaning up listeners on unmount.
- [run_customer_3b3_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_customer_3b3_tests.cjs) — Phase 3B.3 automated test script covering order history, order details, unauthorized/not-found handling, `PATCH` cancellation, Socket.IO events/dedup/reconnect/cleanup, delivery OTP visibility, and screen wiring.

### Modified
- [package.json](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/package.json) — Added `socket.io-client` dependency.
- [orderService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/orderService.ts) — Added `mapCloudOrderStatus`, `mapCloudOrderToOrder`, `fetchMyOrders` (`GET /api/orders/my-orders`), updated `fetchOrderById` (`GET /api/orders/:id` with Bearer JWT and `UNAUTHORIZED`/`NOT_FOUND` mapping), and updated `cancelOrderById` (`PATCH /api/orders/:id/cancel` with Bearer JWT).
- [orderStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/store/orderStore.ts) — Added `orders`, `isLoadingOrders`, `ordersError`, `orderSocketState`, `loadMyOrders`, `applyOrderStatusUpdate`, `applyRiderAssigned`, `setOrderSocketState`; updated `loadOrder` to clear stale/unauthorized cached entries on `UNAUTHORIZED`/`NOT_FOUND`; updated `requestCancelOrder` to prevent duplicate submissions and refresh server order details after cancellation.
- [orders.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/(tabs)/orders.tsx) — Removed hardcoded mock past orders (`The Biryani House`, `South Spice`), wired `loadMyOrders()` with pull-to-refresh, and added signed-out, loading, empty, error, and retry states.
- [tracking/[orderId].tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/tracking/[orderId].tsx) — Wired `subscribeToCustomerOrderEvents` for authenticated non-guest customers with unmount cleanup, and gated `getDeliveryOtpVisibility(order)` behind `isAuthenticated && !user?.isGuest`.

---

## 2. Confirmed Endpoint Mappings

| Feature | Method & Cloud Path | Mobile Caller | Auth |
|---|---|---|---|
| Order History | `GET /api/orders/my-orders` | `fetchMyOrders` (`orderService.ts`) | Bearer JWT (`auth: true`) |
| Order Details | `GET /api/orders/:id` | `fetchOrderById` (`orderService.ts`) | Bearer JWT (`auth: true`) |
| Cancel Order | `PATCH /api/orders/:id/cancel` | `cancelOrderById` (`orderService.ts`) | Bearer JWT (`auth: true`) |

---

## 3. Order History & Details Integration

- **Status Mapping (`mapCloudOrderStatus`):** Maps cloud statuses `PLACED` → `ORDER_PLACED`, `ACCEPTED` → `ORDER_CONFIRMED`, `PREPARING` → `PREPARING`, `OUT_FOR_DELIVERY` → `OUT_FOR_DELIVERY`, `DELIVERED` → `DELIVERED`, `CANCELLED` → `CANCELLED` (and preserves `READY_FOR_PICKUP`, `PICKED_UP`, `REJECTED`, `FAILED`).
- **Order History (`orders.tsx`):** Fetches the authenticated customer's orders via `loadMyOrders()` on mount and pull-to-refresh, partitioning active (non-terminal) and past (terminal) orders with loading, empty, error + retry, and signed-out states. Hardcoded mock past orders have been removed.
- **Order Details (`tracking/[orderId].tsx`):** Calls `loadOrder(targetOrderId)` via `GET /api/orders/:id`, displaying items, quantities, server-confirmed bill breakdown, restaurant info, rider info (when assigned), and safe error states for `401`/`403` (`UNAUTHORIZED`) and `404` (`NOT_FOUND`).

---

## 4. Cancellation Behavior

- `tracking/[orderId].tsx` checks `getOrderCancellationEligibility(order)` (only `ORDER_PLACED` / `ORDER_CONFIRMED`) and `isCancellingOrder`, then prompts an `Alert.alert` confirmation before calling `requestCancelOrder`.
- `orderStore.ts` blocks concurrent duplicate cancellation requests while `isCancellingOrder` is true.
- `cancelOrderById` sends `PATCH /api/orders/:id/cancel` with `{ reason }`. On server confirmation, `orderStore` updates the order and calls `loadOrder(orderId)` to refresh authoritative server state. Rejections (`400`/non-2xx) surface the server error message without faking cancellation.

---

## 5. Socket.IO Events & Payloads

Implemented in [orderSocketService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/orderSocketService.ts):
- **Connection:** Connects to `getOrderSocketBaseUrl()` (strips trailing `/api` from `EXPO_PUBLIC_API_URL`) with `auth: { token }` and `Authorization: Bearer <token>` when a session token is present.
- **Room Join:** Emits `'join_customer'` with `userId` on `'connect'` (and automatically on reconnect) to join `customer_${userId}`.
- **Listeners:**
  - `'order_status_updated'` (`{ orderId, status, restaurantId? }`) — deduplicates identical consecutive `(orderId, status)` events, updates `orderStore`, and refreshes `loadOrder(targetOrderId)` for the active tracking screen.
  - `'rider_assigned'` (`{ orderId, rider?, deliveryPartner? }`) — updates rider details in `orderStore` and refreshes `loadOrder(targetOrderId)`.
- **Cleanup:** `unsubscribe()` calls `socket.off(...)` on all listeners and `socket.disconnect()`.

---

## 6. Rider Tracking Limitations

- As confirmed in Phase 3A, the cloud backend (`rider.controller.ts`) does not currently broadcast live rider GPS coordinates to `customer_${userId}`.
- No fake GPS coordinates or simulated production movement were added. `realtimeTrackingService.ts` and `tracking/[orderId].tsx` continue to display an honest unavailable state for live rider GPS until backend coordinate broadcasting is added.

---

## 7. Delivery OTP Handling

- Maps only the server-returned `deliveryOtp` field in `mapCloudOrderToOrder` — never generates OTPs on the client device and never logs OTP values.
- `tracking/[orderId].tsx` gates `getDeliveryOtpVisibility(order)` behind `isAuthenticated && !user?.isGuest`, and `getDeliveryOtpVisibility` hides OTPs for terminal, non-eligible, missing, or expired states.

---

## 8. Test Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Customer App TypeScript | `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile | `npx tsc --strict ... --outDir /tmp/zisti_3b3_check ...` | **Passed** (0 errors) |
| Existing unit tests | `node --test apps/customer-app/test/*.test.mjs` | **Passed** (18/18 tests across 3 suites) |
| Phase 3B.3 integration tests | `node .../scratch/run_customer_3b3_tests.cjs` | **Passed** (all assertions passed) |

---

## 9. Remaining Backend Dependencies

1. **Live Rider GPS Broadcast:** Cloud `rider.controller.ts` needs to emit live rider GPS coordinates to `customer_${userId}` (or an order room) before real-time rider map movement can be wired in `realtimeTrackingService.ts`.
2. **Socket.IO Handshake Auth (Recommended):** Cloud Socket.IO server currently does not enforce JWT handshake middleware on `join_customer` (Phase 3A finding).
3. **Phase 2B (Deferred):** OTP delivery/verification changes remain postponed per instructions.
