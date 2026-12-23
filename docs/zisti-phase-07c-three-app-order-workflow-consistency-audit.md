# ZISTI — PHASE 7C: THREE-APP ORDER WORKFLOW CONSISTENCY AUDIT

**Date:** 2026-12-23  
**Scope:** Strictly READ-ONLY cross-app order workflow consistency audit across:
- `apps/customer-app`
- `apps/restaurant-app`
- `apps/delivery-app`

**Constraints Observed:**
- No source files, tests, `.env.local` files, backend code, database schemas, or VPS configuration were modified.
- Smart QR / Scanner QR and CVIRMS were untouched.
- All claims are classified by actual evidence type:
  - `VERIFIED FROM SOURCE` — directly observed in workspace source files or build/TypeScript outputs.
  - `DOCUMENTATION ONLY` — recorded in prior phase reports (not independently verified from live backend source).
  - `MOCKED TEST` — passed in local mocked Node.js/CommonJS integration suites.
  - `LIVE VERIFIED` — observed from live unauthenticated `https://app.zisti.in` checks.
  - `BLOCKED` — cannot be verified because `/root/zisti-app/backend` source, SSH access, or approved test accounts are unavailable.
  - `NOT IMPLEMENTED` — capability is absent from the inspected source.

---

## 1. Executive Summary

Across `apps/customer-app`, `apps/restaurant-app`, and `apps/delivery-app`, TypeScript compilation passes with zero errors (`VERIFIED FROM SOURCE`) and all six mocked order-workflow integration suites pass (`MOCKED TEST`). The core order creation, checkout pricing quote, restaurant polling, rider dispatch/acceptance, pickup OTP submission, delivery OTP submission, and customer Socket.IO status updates are wired to `https://app.zisti.in/api` (`EXPO_PUBLIC_API_URL`) using `expo-secure-store` for JWT persistence (`VERIFIED FROM SOURCE`, `LIVE VERIFIED` for `GET /api/auth/me` returning HTTP 401 unauthenticated and `/socket.io/` handshake).

However, **two HIGH-priority cross-app workflow gaps** prevent full end-to-end verification without backend source or live test accounts:
1. **`READY_FOR_PICKUP` transition uncertainty (`HIGH`):** `apps/restaurant-app` (`advanceOrderStage()` in `restaurantStore.ts`) sends `PATCH /api/orders/:id/status` with `READY_FOR_PICKUP` from `PREPARING`, and calls `PATCH /api/orders/:id/handover` from `READY_FOR_PICKUP`. Prior Phase 3A documentation (`docs/zisti-phase-03a-customer-integration-plan.md:39`) lists cloud statuses as `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` without `READY_FOR_PICKUP` (`DOCUMENTATION ONLY`), and backend source verification is `BLOCKED`.
2. **Restaurant `pickupOtp` visibility gap (`HIGH`):** `apps/delivery-app` requires `pickupOtp` in `PATCH /api/riders/orders/:id/pickup` (`{ pickupOtp }`), but `apps/restaurant-app` (`OrderCard.tsx` and `restaurantOrderService.ts`) does not map or display `pickupOtp` (`NOT IMPLEMENTED`). Whether `GET /api/restaurants/my-orders` returns `pickupOtp` is `BLOCKED`.

---

## 2. Customer App Workflow Findings

| Area | Current Implementation | Evidence Classification |
| :--- | :--- | :--- |
| **Checkout & Pricing Quote** | `apps/customer-app/app/checkout.tsx` calls `requestOrderQuote` (`POST /api/orders/quote`) and `createCloudOrder` (`POST /api/orders`), reading server-returned `order.id`, `order.deliveryOtp`, `order.totalAmount`, and `quote`. Production fails closed when `!ordersBaseUrl`; `__DEV__` fallback (`'4821'`) is restricted to `if (__DEV__ && !ordersBaseUrl)`. | `VERIFIED FROM SOURCE` |
| **Order History & Details** | `apps/customer-app/services/orderService.ts` wires `GET /orders/my-orders`, `GET /orders/:id`, and `PATCH /orders/:id/cancel`. | `VERIFIED FROM SOURCE` |
| **Status Mapping** | `mapCloudOrderStatus` maps `PLACED` -> `ORDER_PLACED`, `ACCEPTED`/`CONFIRMED` -> `ORDER_CONFIRMED`, `PREPARING` -> `PREPARING`, `READY_FOR_PICKUP` -> `READY_FOR_PICKUP`, `PICKED_UP` -> `PICKED_UP`, `OUT_FOR_DELIVERY` -> `OUT_FOR_DELIVERY`, `DELIVERED` -> `DELIVERED`, `CANCELLED` -> `CANCELLED`. | `VERIFIED FROM SOURCE` |
| **Real-time Updates & Recovery** | `apps/customer-app/services/orderSocketService.ts` strips `/api` via `getOrderSocketBaseUrl()`, emits `join_customer` with `userId`, listens for `order_status_updated` (`{ orderId, status, restaurantId? }`) with deduplication, and listens for `rider_assigned`. `loadOrder()` and `loadMyOrders()` provide state recovery. | `VERIFIED FROM SOURCE` |
| **Delivery OTP Visibility** | `tracking/[orderId].tsx` gates `deliveryOtp` display to authenticated non-guest users. | `VERIFIED FROM SOURCE` |
| **Live Rider GPS Broadcast** | Backend does not broadcast live rider GPS coordinates to the customer Socket.IO room. | `NOT IMPLEMENTED` |

---

## 3. Restaurant App Workflow Findings

| Area | Current Implementation | Evidence Classification |
| :--- | :--- | :--- |
| **Order Retrieval** | `apps/restaurant-app/services/restaurantOrderService.ts` calls `fetchMyOrders` (`GET /restaurants/my-orders`). | `VERIFIED FROM SOURCE` |
| **Order Stage Transitions** | `updateOrderStatus` (`PATCH /orders/:id/status`), `handoverOrder` (`PATCH /orders/:id/handover`), and `completeOrder` (`PATCH /orders/:id/complete`) are implemented. `advanceOrderStage()` in `restaurantStore.ts` sends `READY_FOR_PICKUP` from `PREPARING` and invokes `/handover` from `READY_FOR_PICKUP`. | `VERIFIED FROM SOURCE` |
| **Status Mapping** | `mapCloudOrderStatusToStage` maps `PLACED` -> `INCOMING`, `ACCEPTED`/`PREPARING` -> `PREPARING`, `READY_FOR_PICKUP` -> `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`/`PICKED_UP`/`DELIVERED`/`COMPLETED` -> `COMPLETED`, `CANCELLED`/`REJECTED`/`FAILED` -> `CANCELLED`. | `VERIFIED FROM SOURCE` |
| **Pickup OTP Display** | `OrderCard.tsx` and `restaurantOrderService.ts` do not map or display `pickupOtp`. | `NOT IMPLEMENTED` |
| **Real-time Updates & Recovery** | Foreground 20-second polling in `index.tsx` and `orders.tsx` plus pull-to-refresh. Restaurant Socket.IO listener is absent. | `VERIFIED FROM SOURCE` / `NOT IMPLEMENTED` (Socket.IO) |
| **Duplicate Action Protection** | Protected via `processingOrderIds` in store/UI state. | `VERIFIED FROM SOURCE` |

---

## 4. Delivery Partner App Workflow Findings

| Area | Current Implementation | Evidence Classification |
| :--- | :--- | :--- |
| **Availability & Orders** | `apps/delivery-app/services/deliveryDispatchService.ts` wires `getAvailability` (`GET /riders/me`), `setAvailability` (`PATCH /riders/status`), and `listAvailableOffers` / `getActiveAssignment` / `getDeliveryHistory` (`GET /riders/orders`). | `VERIFIED FROM SOURCE` |
| **Accept & Reject** | `acceptOffer` (`POST /riders/orders/:id/accept`) and `rejectOffer` (`POST /riders/orders/:id/reject`). | `VERIFIED FROM SOURCE` |
| **Pickup & Completion OTP** | `pickupOrder` (`PATCH /riders/orders/:id/pickup` with `{ pickupOtp }`) and `completeOrder` (`PATCH /riders/orders/:id/complete` with `{ deliveryOtp }`). | `VERIFIED FROM SOURCE` |
| **Location Upload** | `uploadLocation` (`PATCH /riders/location`). | `VERIFIED FROM SOURCE` |
| **Status Mapping** | `mapCloudStatusToTaskStatus` maps `OUT_FOR_DELIVERY` -> `EN_ROUTE_DROP`, `PICKED_UP` -> `PICKED_UP`, `READY_FOR_PICKUP` -> `AT_RESTAURANT`, and defaults other active states to `EN_ROUTE_PICKUP`. | `VERIFIED FROM SOURCE` |
| **Recovery & Realtime** | `refreshActiveAssignment()` (`GET /riders/orders`) restores `activeDelivery` on reload, alongside pull-to-refresh. Delivery Socket.IO / push dispatch is not implemented. | `VERIFIED FROM SOURCE` / `NOT IMPLEMENTED` (Socket.IO/push) |
| **Duplicate Action Protection** | Protected via `isDispatchActionInFlight` / `inFlightRef`. | `VERIFIED FROM SOURCE` |

---

## 5. Cross-App Consistency Matrix

| Workflow Stage | Customer App | Restaurant App | Delivery Partner App | Alignment Status |
| :--- | :--- | :--- | :--- | :--- |
| **API Base & Auth** | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`, `expo-secure-store`, `401` on `/api/auth/me` | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`, `expo-secure-store`, `401` on `/api/auth/me` | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`, `expo-secure-store`, `401` on `/api/auth/me` | **Consistent** (`VERIFIED FROM SOURCE`, `LIVE VERIFIED`) |
| **Order Creation & Pricing** | `POST /api/orders/quote`, `POST /api/orders` | N/A | N/A | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Incoming Order (`PLACED`)** | `ORDER_PLACED` | `INCOMING` | Available offer (`GET /riders/orders`) | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Accepted / Preparing (`ACCEPTED`, `PREPARING`)** | `ORDER_CONFIRMED`, `PREPARING` | `PREPARING` | `EN_ROUTE_PICKUP` (default active mapping) | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Ready / Handover (`READY_FOR_PICKUP`)** | `READY_FOR_PICKUP` | `READY_FOR_PICKUP` (`advanceOrderStage` sends `READY_FOR_PICKUP`, then `/handover`) | `AT_RESTAURANT` | **Unverified on Backend** (`DOCUMENTATION ONLY` lists 6 statuses without `READY_FOR_PICKUP`; `BLOCKED`) |
| **Pickup Verification (`pickupOtp`)** | N/A | Not mapped or displayed in `OrderCard.tsx` / `restaurantOrderService.ts` | `PATCH /riders/orders/:id/pickup` `{ pickupOtp }` | **Gap (`HIGH`)** (`NOT IMPLEMENTED` in Restaurant App; backend payload `BLOCKED`) |
| **In Transit (`OUT_FOR_DELIVERY`)** | `OUT_FOR_DELIVERY` | `COMPLETED` (for restaurant kitchen lifecycle) | `EN_ROUTE_DROP` | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Delivery Verification (`deliveryOtp`)** | Returned on order creation/fetch; shown to authenticated non-guest in `tracking/[orderId].tsx` | N/A | `PATCH /riders/orders/:id/complete` `{ deliveryOtp }` | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Terminal States (`DELIVERED`, `CANCELLED`)** | `DELIVERED`, `CANCELLED` | `COMPLETED`, `CANCELLED` | `getDeliveryHistory()` (`GET /riders/orders`) | **Consistent** (`VERIFIED FROM SOURCE`) |
| **Real-time / Sync** | Socket.IO (`join_customer`, `order_status_updated`, `rider_assigned`) + reload | 20s polling + pull-to-refresh (no Socket.IO) | `refreshActiveAssignment()` + pull-to-refresh (no Socket.IO/push) | **Asymmetric (`MEDIUM`)** (`VERIFIED FROM SOURCE` / `NOT IMPLEMENTED`) |

---

## 6. OTP Workflow Analysis

### `pickupOtp` (Restaurant -> Delivery Partner)
- **Delivery Partner App (`VERIFIED FROM SOURCE`):** Submits `{ pickupOtp }` to `PATCH /api/riders/orders/:id/pickup`.
- **Restaurant App (`NOT IMPLEMENTED`):** `restaurantOrderService.ts` and `OrderCard.tsx` do not map or render `pickupOtp`.
- **Backend Source (`BLOCKED`):** Without `/root/zisti-app/backend` source or an approved `PARTNER` test account, it cannot be confirmed whether `GET /api/restaurants/my-orders` returns `pickupOtp` or whether `PATCH /api/orders/:id/handover` validates/consumes it.

### `deliveryOtp` (Customer -> Delivery Partner)
- **Customer App (`VERIFIED FROM SOURCE`):** Receives `order.deliveryOtp` from `POST /api/orders` and `GET /api/orders/:id`, and displays it in `tracking/[orderId].tsx` only for authenticated non-guest users. In `checkout.tsx`, `'4821'` fallback is strictly gated behind `if (__DEV__ && !ordersBaseUrl)`.
- **Delivery Partner App (`VERIFIED FROM SOURCE`):** Submits `{ deliveryOtp }` to `PATCH /api/riders/orders/:id/complete`.
- **Live Verification (`BLOCKED`):** End-to-end OTP generation and validation against the cloud database could not be executed because dedicated test accounts are unavailable.

---

## 7. Order Status Mapping Analysis

| Cloud Status | Cloud Support Evidence | Customer App Mapping | Restaurant App Mapping | Delivery App Mapping |
| :--- | :--- | :--- | :--- | :--- |
| `PLACED` | `DOCUMENTATION ONLY` | `ORDER_PLACED` | `INCOMING` | Available offer / `EN_ROUTE_PICKUP` |
| `ACCEPTED` | `DOCUMENTATION ONLY` | `ORDER_CONFIRMED` | `PREPARING` | `EN_ROUTE_PICKUP` |
| `CONFIRMED` | Unconfirmed alias | `ORDER_CONFIRMED` | Unmapped | `EN_ROUTE_PICKUP` |
| `PREPARING` | `DOCUMENTATION ONLY` | `PREPARING` | `PREPARING` | `EN_ROUTE_PICKUP` |
| `READY_FOR_PICKUP` | **Unconfirmed** (`DOCUMENTATION ONLY` omits it) | `READY_FOR_PICKUP` | `READY_FOR_PICKUP` | `AT_RESTAURANT` |
| `PICKED_UP` | Unconfirmed | `PICKED_UP` | `COMPLETED` | `PICKED_UP` |
| `OUT_FOR_DELIVERY` | `DOCUMENTATION ONLY` | `OUT_FOR_DELIVERY` | `COMPLETED` | `EN_ROUTE_DROP` |
| `DELIVERED` | `DOCUMENTATION ONLY` | `DELIVERED` | `COMPLETED` | History / Completed |
| `COMPLETED` | Unconfirmed alias | Unmapped | `COMPLETED` | History / Completed |
| `CANCELLED` | `DOCUMENTATION ONLY` | `CANCELLED` | `CANCELLED` | History / Cancelled |

---

## 8. API Contract Mismatches & Risks

1. **`READY_FOR_PICKUP` Status Transition Risk (`HIGH`):** `advanceOrderStage()` in `apps/restaurant-app` (`restaurantStore.ts`) sends `PATCH /api/orders/:id/status` with `{ status: 'READY_FOR_PICKUP' }` when advancing from `PREPARING`. If the cloud backend enum only permits `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` (as noted in `docs/zisti-phase-03a-customer-integration-plan.md:39`), this request will fail with a 400/422 validation error in production.
2. **Restaurant `pickupOtp` Missing in UI/Model (`HIGH`):** Delivery Partner pickup requires `pickupOtp`, while Restaurant App neither parses nor displays `pickupOtp` (`OrderCard.tsx`, `restaurantOrderService.ts`).
3. **Asymmetric Real-time Delivery/Restaurant Updates (`MEDIUM`):** Customer App uses Socket.IO (`order_status_updated`, `rider_assigned`), whereas Restaurant App relies on 20-second foreground polling and Delivery App relies on manual refresh / reload recovery.
4. **Live Rider GPS Broadcast Absent (`LOW` / `NOT IMPLEMENTED`):** Delivery App uploads rider coordinates via `PATCH /riders/location`, but Customer App does not receive live rider coordinates over Socket.IO.

---

## 9. Findings by Severity

| Severity | Finding | Evidence |
| :--- | :--- | :--- |
| **CRITICAL** | None observed in client code (all 3 apps enforce `EXPO_PUBLIC_API_URL`, `expo-secure-store`, `__DEV__` gating for mock fallbacks, and duplicate-submit guards). | `VERIFIED FROM SOURCE` |
| **HIGH** | `READY_FOR_PICKUP` sent by Restaurant App `advanceOrderStage()` is unverified against cloud backend enum/guards. | `VERIFIED FROM SOURCE` (client) / `DOCUMENTATION ONLY` / `BLOCKED` (backend) |
| **HIGH** | Restaurant App does not map or display `pickupOtp` required by Delivery App `PATCH /api/riders/orders/:id/pickup`. | `VERIFIED FROM SOURCE` / `NOT IMPLEMENTED` |
| **MEDIUM** | Restaurant App (20s polling) and Delivery App (reload/pull-to-refresh) lack real-time Socket.IO/push updates compared to Customer App. | `VERIFIED FROM SOURCE` / `NOT IMPLEMENTED` |
| **LOW** | Live rider GPS coordinates are uploaded by Delivery App (`PATCH /riders/location`) but not streamed to Customer App Socket.IO room. | `VERIFIED FROM SOURCE` / `NOT IMPLEMENTED` |

---

## 10. Test Coverage & Verification Summary

### TypeScript Verification (`VERIFIED FROM SOURCE`)
Command run in workspace:
```bash
npx tsc -p apps/customer-app/tsconfig.json --noEmit && \
npx tsc -p apps/restaurant-app/tsconfig.json --noEmit && \
npx tsc -p apps/delivery-app/tsconfig.json --noEmit
```
- **Result:** Exit code `0`, 0 TypeScript errors across all three apps.

### Mocked Order-Workflow Integration Suites (`MOCKED TEST`)
| Suite | Result |
| :--- | :--- |
| `run_customer_3b2_tests.cjs` | Passed (`ALL CUSTOMER PHASE 3B.2 TESTS PASSED`) |
| `run_customer_3b3_tests.cjs` | Passed (`ALL CUSTOMER PHASE 3B.3 TESTS PASSED`) |
| `run_restaurant_4b3_tests.cjs` | Passed (`ALL RESTAURANT PHASE 4B.3 TESTS PASSED`) |
| `run_delivery_5b2_tests.cjs` | Passed (`ALL DELIVERY PHASE 5B.2 TESTS PASSED`) |
| `run_delivery_5b3_tests.cjs` | Passed (`ALL DELIVERY PHASE 5B.3 TESTS PASSED`) |
| `run_delivery_5b4b_tests.cjs` | Passed (`ALL DELIVERY PHASE 5B.4B TESTS PASSED`) |

### Missing Test Coverage
- **Live end-to-end authenticated order transaction test** across Customer (`POST /api/orders`) -> Restaurant (`GET /api/restaurants/my-orders`, status updates, `/handover`) -> Delivery (`GET /api/riders/orders`, `/accept`, `/pickup`, `/complete`) against `https://app.zisti.in/api` (`BLOCKED`).
- **Contract test verifying `READY_FOR_PICKUP` and `pickupOtp` presence** in `GET /api/restaurants/my-orders` (`BLOCKED`).

---

## 11. Prioritized Recommended Fixes (For Phase 7D Approval)

1. **Verify Backend Order Status Enum & `pickupOtp` Exposure (`HIGH`):** Inspect `/root/zisti-app/backend` (with authorized SSH/source access) or test with approved `CUSTOMER`, `PARTNER`, and `RIDER` accounts to confirm whether `READY_FOR_PICKUP` is accepted by `PATCH /api/orders/:id/status` and whether `pickupOtp` is returned by `GET /api/restaurants/my-orders`.
2. **Align Restaurant `advanceOrderStage()` (`HIGH`):** If the backend rejects `READY_FOR_PICKUP`, update `advanceOrderStage()` in `apps/restaurant-app` to transition directly from `PREPARING` via `PATCH /api/orders/:id/handover` (or the backend-confirmed status).
3. **Expose `pickupOtp` in Restaurant App (`HIGH`):** Once confirmed in the backend payload, map `pickupOtp` in `restaurantOrderService.ts` and display it on `OrderCard.tsx` for active handover.
4. **Cross-App E2E Smoke Verification (`MEDIUM`):** Execute one supervised end-to-end test order using dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`) to validate Socket.IO events, OTPs, and terminal state synchronization.

---

## 12. Blocked Items

| Blocked Item | Blocker | Impact |
| :--- | :--- | :--- |
| Cloud backend source inspection (`/root/zisti-app/backend`) | Local workspace does not contain cloud backend source; `ssh -o BatchMode=yes root@191.215.60.73` returned `Permission denied (publickey,password)`. | Prevents source-level verification of `READY_FOR_PICKUP` transition rules and `pickupOtp` generation/visibility. |
| Live authenticated E2E order lifecycle test | Dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`) are unavailable. | Prevents live verification of order creation, restaurant handover, pickup OTP, and delivery OTP against `https://app.zisti.in/api`. |
