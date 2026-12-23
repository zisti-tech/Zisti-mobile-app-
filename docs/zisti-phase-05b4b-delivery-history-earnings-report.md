# ZISTI PHASE 5B.4B — DELIVERY HISTORY & EARNINGS AVAILABILITY REPORT

**Date:** 2026-12-23  
**Scope:** `apps/delivery-app` only (no backend, DB, `.env`, Customer App, or Restaurant App modifications)  
**Reference:** `docs/zisti-phase-05b4a-delivery-history-earnings-audit.md`

---

## 1. Files Inspected & Modified

### Created
- [run_delivery_5b4b_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_delivery_5b4b_tests.cjs) — Phase 5B.4B automated tests covering unsupported `/earnings` protection, delivery history filtering, empty/unauthorized states, and dashboard/orders safety.

### Modified
- [partnerEarningsService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerEarningsService.ts) — Disabled the unsupported `GET /earnings?period=...` HTTP call; `getEarningsApiBaseUrl()` returns `''` and `fetchEarningsDashboard()` returns `BACKEND_UNAVAILABLE` without inventing endpoints or env vars.
- [deliveryDispatchService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/deliveryDispatchService.ts) — Updated `getDeliveryHistory()` so customer `deliveryFee` is not mapped as rider earnings (`amount: 0`), mapping only actual order fields (`id`, `status`, `createdAt`, `restaurant.name`, `address`).
- [orders.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/orders.tsx) — Added `inFlightRef` duplicate-request guard around `loadOrders()` while preserving loading, empty, error/retry, and pull-to-refresh states.
- [index.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(tabs)/index.tsx) — Removed `partnerEarningsService.fetchEarningsDashboard` call, kept `Today's Earnings` honestly as `'--'`, and wired `Completed` count to `deliveryDispatchService.getDeliveryHistory(accessToken, { status: 'DELIVERED', limit: 50 })`.

*(Inspected `earnings.tsx` and `earningsHelpers.ts`: `earnings.tsx` now receives `BACKEND_UNAVAILABLE` cleanly and `buildEarningsViewModel()` renders the honest `UNAVAILABLE` state with no mock financial data in production.)*

---

## 2. Delivery History Integration (`GET /api/riders/orders`)

- **Fields Used:** `id`, `status`, `createdAt`, `restaurant.name`, `address`.
- **Filtering:** `getDeliveryHistory()` includes only terminal orders (`DELIVERED`/`COMPLETED` → `'COMPLETED'`, `CANCELLED`/`REJECTED`/`FAILED` → `'CANCELLED'`), excluding active deliveries (`partitionDeliveryOrders` keeps active trips separate).

---

## 3. Earnings & Dashboard Safety

- **Disabled `/earnings` Call:** `partnerEarningsService.fetchEarningsDashboard()` no longer sends `GET /earnings?period=...` to the cloud backend.
- **No Customer Fee Mislabeling:** `deliveryFee` is never displayed as rider earnings.
- **Dashboard:** `Today's Earnings` and `Online Hours` display `'--'`; `Completed` displays the actual count of delivered orders returned by `/api/riders/orders`.
- **Production Mock Safety:** No mock financial data is rendered in production; `earningsHelpers.ts` gates any dev preview strictly behind `isDevMode && !backendConfigured`.

---

## 4. Tests Executed & Results

All checks ran after the final edit (mocked API responses; no live cloud API verification was performed):

| Check | Command | Result |
|---|---|---|
| Delivery App TypeScript | `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict service compile | `npx tsc --strictNullChecks --strictFunctionTypes ... --outDir /tmp/zisti_5b4b_check ...` | **Passed** (0 errors) |
| Phase 5B.4B integration tests | `node .../scratch/run_delivery_5b4b_tests.cjs` | **Passed** (all assertions passed) |

---

## 5. Remaining Backend Limitations & Live API Status

- **Backend Limitations:** Cloud `/root/zisti-app/backend` still lacks dedicated rider earnings, incentives/bonuses, payout history, payout status, and bank settlement endpoints.
- **Live API Verification Status:** Not performed in this phase (mocked unit/integration tests only).
