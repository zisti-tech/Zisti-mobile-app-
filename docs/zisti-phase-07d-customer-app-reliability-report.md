# ZISTI — PHASE 7D: CUSTOMER APP RELIABILITY REPORT

**Date:** 2026-12-23  
**Target:** `apps/customer-app`  
**Scope:** Mobile-only reliability improvements (no backend, `.env.local`, DB, or API URL changes).

---

## 1. Files Changed

| File | Summary of Changes |
| :--- | :--- |
| `apps/customer-app/store/orderStore.ts` | Added monotonic request sequence guards (`_ordersRequestSeq`, `_orderDetailRequestSeq`), cleared stale `activeOrder` when no active order remains in `loadMyOrders`, guarded empty `orderId` in `loadOrder`, and wrapped `loadMyOrders`, `loadOrder`, and `requestCancelOrder` in `try/catch` so loading/cancelling flags never hang. |
| `apps/customer-app/services/orderSocketService.ts` | Added `rider_assigned` deduplication (`lastRiderKey`) alongside existing `order_status_updated` deduplication. |
| `apps/customer-app/app/tracking/[orderId].tsx` | Added automatic `loadOrder(targetOrderId)` recovery when Socket.IO reconnects (`DISCONNECTED`/`ERROR` -> `CONNECTED`), and added a 20-second fallback polling interval only when the order is non-terminal and Socket.IO is not `CONNECTED`. |

---

## 2. Issues Fixed

1. **Stale Order State Overwrites:** Overlapping `loadMyOrders()` or `loadOrder()` calls could previously overwrite newer order state or cancel confirmations; `_ordersRequestSeq` and `_orderDetailRequestSeq` now discard out-of-order responses.
2. **Stale `activeOrder` Retention:** `loadMyOrders()` previously used `firstActive ?? prev.activeOrder`, keeping a delivered or cancelled order as `activeOrder`; it now sets `activeOrder: firstActive`.
3. **Socket.IO Reconnect & Offline Fallback:** If Socket.IO disconnects and reconnects, missed updates are recovered via `loadOrder(targetOrderId)` on reconnect; while disconnected/errored on an active order, a 20-second fallback poll refreshes order status without inventing new Socket.IO events.
4. **Duplicate `rider_assigned` Events:** Consecutive identical `rider_assigned` socket payloads are deduplicated so redundant refreshes are avoided.
5. **Empty Order ID & Unhandled Rejections:** `loadOrder('')` fails early with `'Order ID is missing.'`, and unexpected rejections reset `isLoadingOrders`, `isLoadingOrder`, and `isCancellingOrder`.

---

## 3. Issues Intentionally Left Unchanged

- **Live Rider GPS Broadcast:** Not implemented because the cloud backend does not broadcast rider coordinates to the customer Socket.IO room.
- **No fabricated OTPs or prices:** `__DEV__`-only fallback in `checkout.tsx` remains gated; production fails closed.

---

## 4. Verification & Blockers

- **TypeScript:** `npx tsc -p apps/customer-app/tsconfig.json --noEmit` -> Exit code `0` (0 errors).
- **Mocked Suites Passed:** `run_customer_3b1_tests.cjs`, `run_customer_3b2_tests.cjs`, `run_customer_3b3_tests.cjs`, `run_phase_07d_reliability_tests.cjs`.
- **Remaining Blockers:** Live E2E order tracking and Socket.IO verification against `https://app.zisti.in` remains `BLOCKED` without dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`).
