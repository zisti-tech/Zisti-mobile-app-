# ZISTI PHASE 4B.4 — RESTAURANT ANALYTICS, PAYOUTS, REVIEWS & SETTINGS REPORT

**Date:** 2026-12-23  
**Scope:** `apps/restaurant-app` only (no backend, DB, `.env`, Customer App, or Delivery App modifications)  
**References:** `docs/zisti-phase-04a-restaurant-integration-audit.md`, `docs/zisti-phase-04b1-restaurant-auth-profile-report.md`, `docs/zisti-phase-04b2-restaurant-menu-report.md`, `docs/zisti-phase-04b3-restaurant-orders-kitchen-report.md`

---

## 1. Files Created & Modified

### Created
- [restaurantInsightsService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/services/restaurantInsightsService.ts) — `fetchPayoutSummary()` (`GET /api/restaurants/my-payout-summary`), `fetchRestaurantReviews()` (`GET /api/restaurants/:id/reviews`), `updateRestaurantStatus()` (`PATCH /api/restaurants/my-restaurant/status`), and `deriveAnalyticsFromServerData()`.
- [run_restaurant_4b4_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_restaurant_4b4_tests.cjs) — Phase 4B.4 automated tests covering payout summary, reviews, derived analytics, availability status, profile regression, unauthorized responses, and `MOCK_RESTAURANT_*` gating.

### Modified
- [restaurantStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/store/restaurantStore.ts) — Gated `payouts`, `reviews`, `analytics`, and `baselineCompletedOrders` behind `isDevUnconfigured` (`__DEV__ && !getRestaurantAuthApiBaseUrl()`), added `loadPayoutSummary()` and `loadRestaurantReviews()`, updated `toggleOnline()` to call `PATCH /restaurants/my-restaurant/status` with duplicate-update protection, updated `loadMyOrders()` to recompute derived analytics, and disabled fake `replyToReview()` when cloud API is configured or in production.
- [payouts.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/app/payouts.tsx) — Wired `loadPayoutSummary()` on mount and pull-to-refresh with loading, error/retry, and honest empty settlement history states.
- [reviews.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/app/reviews.tsx) — Wired `loadRestaurantReviews()` on mount and pull-to-refresh with loading, error/retry, and empty states; disabled review reply input when cloud backend is active (`Review replies are not yet supported by the cloud backend.`).
- [analytics.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/app/analytics.tsx) — Wired `loadMyOrders()` + `loadPayoutSummary()` on mount and pull-to-refresh to derive analytics strictly from server records.
- [availability.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/app/availability.tsx) — Wired async `toggleOnline()` with `isStatusUpdating` disable guard and error alerts.

---

## 2. Payout Integration (`GET /api/restaurants/my-payout-summary`)

- `fetchPayoutSummary()` reads server-returned `pendingAmount`/`pendingSettlement`, `settledAmount`/`totalPaidOut`, `settledCount`/`completedSettlements`, `totalRevenue`/`totalEarnings`, and `history`/`payouts`/`transactions` (defaulting `history` to `[]` if not provided by the backend).
- `payouts.tsx` displays server-confirmed summary amounts and renders an empty state for settlement history when no transaction array is returned.

---

## 3. Reviews Integration (`GET /api/restaurants/:id/reviews`)

- `fetchRestaurantReviews()` fetches real reviews for the authenticated restaurant's `partner.id` (loading `loadMyRestaurantProfile()` first if needed).
- `reviews.tsx` displays rating, customer name, date, and review text with loading, error/retry, and empty states.
- **Limitation:** Because the cloud backend has no review-reply endpoint, `replyToReview()` is a no-op in production/cloud mode and the reply composer is replaced with an honest unavailability notice.

---

## 4. Analytics Implementation

- `deriveAnalyticsFromServerData(orders, payoutSummary)` derives `todayRevenue`, `weekRevenue`, `monthRevenue`, `avgOrderValue`, `acceptanceRate`, and `avgPrepMins` strictly from fetched server orders (`GET /api/restaurants/my-orders`) and `GET /api/restaurants/my-payout-summary`.
- `hourlyOrders` and `topDishes` remain empty arrays (`[]`) when using cloud data so `analytics.tsx` displays honest empty states rather than fabricated charts or top-dish rankings.

---

## 5. Availability & Settings Integration

- `toggleOnline()` calls `PATCH /api/restaurants/my-restaurant/status` with `{ isOpen: nextOnline }`, prevents concurrent duplicate updates via `isStatusUpdating`, updates `partner.isOnline` only after server confirmation, and refreshes the restaurant profile via `loadMyRestaurantProfile()`.
- `settings.tsx` continues using `restaurantProfileService` (`GET/PATCH /api/restaurants/my-restaurant`) and `logoutPartner()`.

---

## 6. Mock-Data Audit Results

All `MOCK_RESTAURANT_*` fixtures in [restaurantStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/store/restaurantStore.ts) are now strictly gated behind `isDevUnconfigured` (`__DEV__ && !getRestaurantAuthApiBaseUrl()`):
- `MOCK_RESTAURANT_PARTNER` → `EMPTY_PARTNER_PROFILE` in production/configured builds
- `MOCK_RESTAURANT_ORDERS` → `[]`
- `MOCK_RESTAURANT_MENU` → `[]`
- `MOCK_RESTAURANT_PAYOUTS` → `[]`
- `MOCK_RESTAURANT_REVIEWS` → `[]`
- `MOCK_RESTAURANT_ANALYTICS` → `EMPTY_ANALYTICS_SUMMARY`
- `baselineCompletedOrders` → `0`

---

## 7. Unsupported Backend Features

- **Review Replies:** No `POST /api/reviews/:id/reply` endpoint on cloud.
- **Hourly / Top-Dish Analytics:** No `/api/restaurants/my-analytics` endpoint on cloud.
- **Detailed Payout Ledger:** `GET /api/restaurants/my-payout-summary` returns summary totals without guaranteed itemized payout history.
- **Phase 2B Auth:** Email verification, password reset, and token refresh remain postponed.

---

## 8. Actual Test Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Restaurant App TypeScript | `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile | `npx tsc --strict ... --outDir /tmp/zisti_4b4_check ...` | **Passed** (0 errors) |
| Phase 4B.4 integration tests | `node .../scratch/run_restaurant_4b4_tests.cjs` | **Passed** (all assertions passed) |

---

## 9. Remaining Blockers

- Configuring `EXPO_PUBLIC_RESTAURANT_API_URL` (or `EXPO_PUBLIC_API_URL`) in a local `.env` for physical-device Expo Go testing against the deployed cloud backend.
