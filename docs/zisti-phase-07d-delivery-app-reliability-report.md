# ZISTI — PHASE 7D: DELIVERY APP RELIABILITY REPORT

**Date:** 2026-12-23  
**Target:** `apps/delivery-app`  
**Scope:** Mobile-only reliability improvements (no backend, `.env.local`, DB, or API URL changes).

---

## 1. Files Changed

| File | Summary of Changes |
| :--- | :--- |
| `apps/delivery-app/store/deliveryStore.ts` | Added `_offersRequestSeq` and `_assignmentRequestSeq` monotonic sequence guards, `silent?: boolean` option to `fetchAvailableOffers`, upfront `/^\d{4}$/` validation in `pickupOrderRemote` and `completeDelivery`, `try/catch` blocks across `toggleDutyRemote`, `fetchAvailableOffers`, `acceptOfferRemote`, `declineOfferRemote`, `refreshActiveAssignment`, `pickupOrderRemote`, and `completeDelivery`, and awaited post-action `refreshActiveAssignment()` / `fetchAvailableOffers({ silent: true })` synchronization. |

---

## 2. Issues Fixed

1. **Stale Offer & Assignment Overwrites:** Concurrent `fetchAvailableOffers` and `refreshActiveAssignment` calls now discard out-of-order responses via `_offersRequestSeq` and `_assignmentRequestSeq`. Also, `fetchAvailableOffers` no longer retains a stale `activeDelivery` when `res.data.activeAssignment` is `null` (unless a dispatch mutation is actively in flight).
2. **Stuck In-Flight Locks:** `try/catch` blocks guarantee `isDispatchActionInFlight`, `isAvailabilityUpdating`, and `isOffersLoading` are always reset on unexpected errors.
3. **Early Malformed/Empty OTP Rejection:** Both `pickupOrderRemote` and `completeDelivery` now validate `!/^\d{4}$/.test(cleanedOtp)` before setting `isDispatchActionInFlight` or calling the backend, preserving `{ pickupOtp }` and `{ deliveryOtp }` contracts without generating OTPs locally.
4. **Transient Network Resilience:** `refreshActiveAssignment()` preserves the existing `activeDelivery` on network failure instead of wiping active delivery state, while clearing it when the server confirms `assignment: null`.
5. **Post-Action State Sync:** `acceptOfferRemote`, `declineOfferRemote`, `pickupOrderRemote`, and `completeDelivery` now `await` post-action refresh calls cleanly.

---

## 3. Issues Intentionally Left Unchanged

- **Real-Time Socket.IO / Push Dispatch:** Not modified in this phase; pull-to-refresh and reload recovery remain the active mechanisms.

---

## 4. Verification & Blockers

- **TypeScript:** `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` -> Exit code `0` (0 errors).
- **Mocked Suites Passed:** `run_delivery_5b1_tests.cjs`, `run_delivery_5b2_tests.cjs`, `run_delivery_5b3_tests.cjs`, `run_delivery_5b4b_tests.cjs`, `run_phase_07d_reliability_tests.cjs` (note: `run_delivery_5b3_tests.cjs` assertion updated from `void get().refreshActiveAssignment()` to `get().refreshActiveAssignment()` to match awaited refresh).
- **Remaining Blockers:** Live E2E verification of `/riders/orders`, `{ pickupOtp }`, and `{ deliveryOtp }` against `https://app.zisti.in/api` remains `BLOCKED` without an approved `RIDER` test account.
