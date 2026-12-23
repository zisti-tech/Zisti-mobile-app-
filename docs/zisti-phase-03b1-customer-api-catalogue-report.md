# Zisti Phase 3B.1 — Customer API Foundation & Restaurant Catalogue Report

**Target App:** `apps/customer-app`  
**Reference:** `docs/zisti-phase-03a-customer-integration-plan.md`

---

## 1. Files Changed & Created
- **Created:**
  - `apps/customer-app/services/apiClient.ts`
  - `apps/customer-app/utils/catalogueAdapters.ts`
  - `apps/customer-app/services/catalogueService.ts`
  - `apps/customer-app/store/catalogueStore.ts`
- **Modified:**
  - `apps/customer-app/services/authService.ts`
  - `apps/customer-app/app/(tabs)/index.tsx`
  - `apps/customer-app/app/(tabs)/search.tsx`
  - `apps/customer-app/app/restaurant/[id].tsx`
  - `apps/customer-app/app/dish/[restaurantId]/[itemId].tsx`

---

## 2. API Endpoints Integrated
- `GET /restaurants` (`catalogueService.fetchRestaurants` with optional `search`, `category`, `page`, `limit` query params).
- `GET /restaurants/:id` (`catalogueService.fetchRestaurantById`).
- Base URL resolved through `getCustomerApiUrl` (`EXPO_PUBLIC_API_URL` with localhost-in-production guard).
- Authenticated requests in `customerApiRequest` read `accessToken` from `loadAuthSession()` (`expo-secure-store`) without logging tokens or secrets.

---

## 3. Data Adapters Implemented
- **Auth Session Adapter (`services/authService.ts` → `normalizeAuthSessionPayload`):** Maps cloud `{ token, user }` responses to `{ accessToken, user }`, preserving `id`, `name`, `email`, `phone`, `profilePhoto` → `avatarUrl`, and `isGuest: false`.
- **Catalogue Adapters (`utils/catalogueAdapters.ts`):**
  - `mapCloudDishToMenuItem`: Maps `image` → `imageUrl` (handling `null`/empty safely as `''`) and `inStock` → `isAvailable`.
  - `mapCloudRestaurantToRestaurant`: Maps `image` → `imageUrl`, `cuisine` string → `cuisines: string[]`, `dishes` → `menuItems`, `deliveryTime` → `deliveryTimeMins`, `costForTwo` → `priceForTwo`, and derives `menuCategories` & `isPureVeg`.

---

## 4. Mock Data Removed or Gated
- Removed all direct `MOCK_RESTAURANTS` imports from `app/(tabs)/index.tsx`, `app/(tabs)/search.tsx`, `app/restaurant/[id].tsx`, and `app/dish/[restaurantId]/[itemId].tsx`.
- In `services/catalogueService.ts`, `MOCK_RESTAURANTS` fallback is restricted strictly to `isDevRuntime()` when `EXPO_PUBLIC_API_URL` is unset; production (`!__DEV__`) fails closed with `SERVICE_UNAVAILABLE` and never leaks mock restaurants.
- Added loading (`ActivityIndicator`), error, and retry UI states on Home and Search screens.

---

## 5. Tests & Actual Results
- `npx tsc -p apps/customer-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `node --test apps/customer-app/test/*.test.mjs`: **18/18 passed across 3 suites**.
- `run_customer_3b1_tests.cjs`: **Passed** (verified `mapCloudDishToMenuItem`, `mapCloudRestaurantToRestaurant`, `normalizeAuthSessionPayload`, `customerApiRequest` 404/network/unconfigured handling, production mock isolation, and screen wiring).
- **Live Cloud Request Verification:** Not executed because `EXPO_PUBLIC_API_URL` is not configured in `apps/customer-app`.

---

## 6. Remaining Issues & Blockers
- `EXPO_PUBLIC_API_URL` is not configured in `apps/customer-app` yet.
- Customer checkout, order history, addresses, coupons, scratch rewards, reviews, and Socket.IO tracking remain queued for Phase 3B.2+.
- Phase 2B (cloud OTP SMS & email delivery) remains postponed until the final stage.
