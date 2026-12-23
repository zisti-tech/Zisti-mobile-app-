# ZISTI — PHASE 7D: RESTAURANT APP RELIABILITY REPORT

**Date:** 2026-12-23  
**Target:** `apps/restaurant-app`  
**Scope:** Mobile-only reliability improvements (no backend, `.env.local`, DB, or API URL changes).

---

## 1. Files Changed

| File | Summary of Changes |
| :--- | :--- |
| `apps/restaurant-app/services/restaurantOrderService.ts` | Added `toFiniteNumber()` and `formatPlacedAt()` helpers, filtered null/missing-ID records in `fetchMyOrders()`, and guarded null items so missing/malformed backend fields never produce `NaN` or `'Invalid Date'`. |
| `apps/restaurant-app/store/restaurantStore.ts` | Added `_ordersRequestSeq` monotonic sequence guard and `silent?: boolean` option to `loadMyOrders`, wrapped `loadMyOrders`, `acceptOrder`, `rejectOrder`, and `advanceOrderStage` in `try/catch` so `processingOrderIds` and `isOrdersLoading` never hang, invalidated older in-flight fetches on mutations, handled `UNAUTHORIZED` on status actions, and awaited `loadMyOrders({ silent: true })` after successful updates. |
| `apps/restaurant-app/app/(tabs)/index.tsx` | Used `loadMyOrders({ silent: true })` for 20s background polling, added an inline `ordersError` banner with a `Retry` button on the Dashboard, and added `if (processingOrderId) return;` inside the reject confirmation callback. |
| `apps/restaurant-app/app/(tabs)/orders.tsx` | Used `loadMyOrders({ silent: true })` for 20s background polling and added `if (processingOrderId) return;` inside the reject confirmation callback. |

---

## 2. Issues Fixed

1. **Stale Order Polling Race:** Overlapping 20-second polls (from Dashboard and Orders tabs) or slow polls resolving after `acceptOrder`/`rejectOrder`/`advanceOrderStage` can no longer overwrite newer order state.
2. **Polling Spinner Flash & Silent Dashboard Errors:** Background 20-second polling now runs with `{ silent: true }` when orders exist, and polling failures (`ordersError`) are now surfaced on the Home Dashboard (`index.tsx`) with a Retry action.
3. **Stuck Action Locks:** `try/catch` blocks around `acceptOrder`, `rejectOrder`, and `advanceOrderStage` guarantee `processingOrderIds[orderId]` is cleared even on unexpected errors.
4. **Malformed Order Field Safety:** Invalid numeric fields or invalid `createdAt` timestamps no longer render `NaN` or `'Invalid Date'`.

---

## 3. Issues Intentionally Left Unchanged

- **`READY_FOR_PICKUP` Transition (`advanceOrderStage`):** Intentionally untouched because backend source verification (`/root/zisti-app/backend`) is `BLOCKED`.
- **Restaurant `pickupOtp` Display:** Intentionally not implemented because whether `GET /api/restaurants/my-orders` returns `pickupOtp` is unverified and `BLOCKED`.

---

## 4. Verification & Blockers

- **TypeScript:** `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` -> Exit code `0` (0 errors).
- **Mocked Suites Passed:** `run_restaurant_4b1_tests.cjs`, `run_restaurant_4b3_tests.cjs`, `run_phase_07d_reliability_tests.cjs`.
- **Remaining Blockers:** Backend source/SSH access (`/root/zisti-app/backend`) and approved `PARTNER` test account are unavailable, blocking verification of `READY_FOR_PICKUP` and `pickupOtp` exposure.
