# ZISTI PHASE 3B.4 — CUSTOMER PROFILE, REVIEWS & REWARDS REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app` only (no backend, DB, `.env`, Restaurant App, or Delivery App modifications)  
**Backend Reference:** Existing Zisti cloud backend (`/root/zisti-app/backend`)

---

## 1. Files Created & Modified

### Created
- [profileService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/profileService.ts) — `fetchProfile()` (`GET /api/users/profile`), `updateProfile()` (`PATCH /api/users/profile`), and `mapCloudProfileToUserPatch()`.
- [reviewService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/reviewService.ts) — `fetchRestaurantReviews()` (`GET /api/restaurants/:id/reviews`), `submitOrderReview()` (`POST /api/reviews`), and `mapCloudReviewToLocal()`.
- [scratchService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/scratchService.ts) — `fetchCurrent()` (`GET /api/scratch/current`), `claimCard()` (`POST /api/scratch/claim`), `validateRewardCode()` (`POST /api/scratch/validate`), and `mapCloudScratchCard()`.
- [run_customer_3b4_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_customer_3b4_tests.cjs) — Phase 3B.4 automated tests for profile, reviews, scratch rewards, coupons, unauthorized/fail-closed states, and mock-data gating.

### Modified
- [profile.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/(tabs)/profile.tsx) — Wired `profileService.fetchProfile()` on mount for authenticated non-guest customers with error & retry banner.
- [edit-profile.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/edit-profile.tsx) — Wired `profileService.fetchProfile()` on mount and `profileService.updateProfile()` on Save (replacing simulated `setTimeout` in production).
- [restaurant/[id].tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/restaurant/[id].tsx) — Wired `reviewService.fetchRestaurantReviews()` on the `Reviews` tab with loading, empty, error, and retry states.
- [tracking/[orderId].tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/tracking/[orderId].tsx) — Added `Rate Your Order` UI for `DELIVERED` orders (authenticated non-guest) wired to `reviewService.submitOrderReview()`.
- [rewardsStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/store/rewardsStore.ts) — Gated `INITIAL_CARDS` and `INITIAL_QUALIFYING_ORDERS` behind `__DEV__ && !getCustomerApiUrl()`, and added `loadCloudScratchState()` and `claimCloudScratchCard()` with in-flight deduplication locks.
- [rewards.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/rewards.tsx) — Wired `loadCloudScratchState()`, `claimCloudScratchCard()`, and `scratchService.validateRewardCode()` with loading, error, and retry states.
- [cart.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/cart.tsx) — Tightened `MOCK_COUPONS` fallback to `__DEV__ && !getCustomerApiUrl()`.

---

## 2. Confirmed API Endpoints

| Feature | Method & Cloud Path | Mobile Caller | Auth |
|---|---|---|---|
| Get Profile | `GET /api/users/profile` | `profileService.fetchProfile` | Bearer JWT |
| Update Profile | `PATCH /api/users/profile` | `profileService.updateProfile` | Bearer JWT |
| Restaurant Reviews | `GET /api/restaurants/:id/reviews` | `reviewService.fetchRestaurantReviews` | Public |
| Submit Order Review | `POST /api/reviews` | `reviewService.submitOrderReview` | Bearer JWT (`CUSTOMER`) |
| Current Scratch Card | `GET /api/scratch/current` | `scratchService.fetchCurrent` | Bearer JWT |
| Claim Scratch Card | `POST /api/scratch/claim` | `scratchService.claimCard` | Bearer JWT |
| Validate Scratch Code | `POST /api/scratch/validate` | `scratchService.validateRewardCode` | Bearer JWT |
| List Coupons | `GET /api/coupons` | `couponService.fetchActiveCoupons` | Optional |
| Validate Coupon | `POST /api/coupons/validate` | `couponService.validateCoupon` | Bearer JWT |

---

## 3. Profile Integration

- `profile.tsx` and `edit-profile.tsx` load the authenticated customer's profile from `GET /api/users/profile`, mapping `profilePhoto` → `avatarUrl`, `name`, `email`, and `phone`.
- `edit-profile.tsx` submits updates via `PATCH /api/users/profile`, surfacing server validation/network errors and failing closed in production if the API URL is unconfigured.

---

## 4. Review & Rating Integration

- `restaurant/[id].tsx` fetches real restaurant reviews via `GET /api/restaurants/:id/reviews` when the `Reviews` tab is opened and renders customer name, star rating, date, and review comment (with loading, empty, error, and retry states).
- `tracking/[orderId].tsx` displays a `Rate Your Order` card for `DELIVERED` orders (authenticated non-guest users), submitting `{ orderId, rating, comment }` to `POST /api/reviews`, preventing duplicate submissions, and showing server-confirmed review details.

---

## 5. Scratch Reward Integration

- `rewards.tsx` and `rewardsStore.ts` load scratch cards and reward codes from `GET /api/scratch/current`, claim unlocked cards via `POST /api/scratch/claim` with an in-flight lock to prevent duplicate claims, and validate reward codes via `POST /api/scratch/validate`.
- Client-side seed cards (`INITIAL_CARDS`, `INITIAL_QUALIFYING_ORDERS`) are strictly gated behind `__DEV__ && !getCustomerApiUrl()`.

---

## 6. Coupon Integration Status

- Verified Phase 3B.2 integration (`couponService.ts`, `cart.tsx`, `checkout.tsx`): active coupons are fetched from `GET /api/coupons`, validated server-side via `POST /api/coupons/validate`, and server-confirmed discounts are applied via `POST /api/orders/quote` and `POST /api/orders`.
- `MOCK_COUPONS` fallback in `cart.tsx` is strictly gated to `__DEV__ && !getCustomerApiUrl()`.

---

## 7. Remaining Mock Data Audit

All remaining `MOCK_` references in `apps/customer-app` are strictly gated for development-only use when no backend URL is configured:
- `services/catalogueService.ts`: `MOCK_RESTAURANTS` gated by `isDevRuntime()` when `!baseUrl`.
- `store/orderStore.ts`: `MOCK_ACTIVE_ORDER` gated by `__DEV__ && !getOrdersApiBaseUrl()`.
- `app/tracking/[orderId].tsx`: `MOCK_RESTAURANTS` reorder lookup gated by `__DEV__`.
- `app/cart.tsx`: `MOCK_COUPONS` gated by `__DEV__ && !getCustomerApiUrl()`.
- `components/PromoHeroBanner.tsx`: `getEligibleDevSlides()` (`MOCK_COUPONS`) gated by `__DEV__` (production renders `PRODUCTION_DISCOVERY_SLIDE` when no remote promotions are supplied).
- `store/rewardsStore.ts`: `INITIAL_CARDS` / `INITIAL_QUALIFYING_ORDERS` gated by `__DEV__ && !getCustomerApiUrl()`.

---

## 8. Test Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Customer App TypeScript | `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile | `npx tsc --strict ... --outDir /tmp/zisti_3b4_check ...` | **Passed** (0 errors) |
| Existing unit tests | `node --test apps/customer-app/test/*.test.mjs` | **Passed** (18/18 tests across 3 suites) |
| Phase 3B.4 integration tests | `node .../scratch/run_customer_3b4_tests.cjs` | **Passed** (all assertions passed) |

---

## 9. Unsupported Backend Capabilities & Remaining Work

- **Gender / DOB profile fields:** Cloud `PATCH /api/users/profile` persists `name`, `email`, `phone`, `profilePhoto`; `gender` and `dob` remain local-only until supported by the backend schema.
- **Zisti Wallet / Meal Pass & Packages:** No cloud wallet/meal-pass endpoints are wired yet.
- **Live End-to-End Verification:** Requires configuring `EXPO_PUBLIC_API_URL` and testing against the deployed cloud backend on a physical device / Expo Go.
