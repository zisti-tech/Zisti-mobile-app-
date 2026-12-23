# Zisti Customer App — Completion Audit

**Workspace Path:** `apps/customer-app`  
**Framework:** Expo + React Native (`expo-router`, `zustand`, `expo-secure-store`, `expo-location`, `@zisti/shared`)  
**Bundle / Package ID:** iOS `com.zisti.customer` | Android `com.zisti.customer` | EAS Project ID `b6dc8229-3e66-44fa-a162-169a3770b3c2`

---

## 1. Screen & Workflow Inventory

| Area | Files Inspected | Status & Evidence |
|---|---|---|
| **Onboarding & Auth** | `app/index.tsx`, `app/(auth)/login.tsx`, `signup.tsx`, `otp.tsx`, `forgot-password.tsx`, `services/authService.ts`, `services/sessionStorage.ts`, `store/authStore.ts` | Fails closed with `SERVICE_UNAVAILABLE` when `EXPO_PUBLIC_AUTH_API_URL` is unset; `expo-secure-store` session persistence; guest browsing supported; social login gated on client IDs. **Gap:** No `.env` / `EXPO_PUBLIC_AUTH_API_URL` configured locally. |
| **Home, Search & Discovery** | `app/(tabs)/index.tsx`, `app/(tabs)/search.tsx`, `components/PromoHeroBanner.tsx`, `components/CategoryCarousel.tsx`, `components/PackagesCoverflowCarousel.tsx` | Cinematic landing, 17 local category illustrations, 5 package screens (`app/packages/*`). **Gap:** `index.tsx` and `search.tsx` still filter `MOCK_RESTAURANTS` directly instead of a live restaurant catalogue API. |
| **Restaurant & Dish Details** | `app/restaurant/[id].tsx`, `app/dish/[restaurantId]/[itemId].tsx`, `components/RestaurantCard.tsx`, `components/DishCard.tsx` | Veg/non-veg filters, scroll-spy category tabs, customisation modal. **Gap:** Reads restaurants/dishes from `MOCK_RESTAURANTS`; review section falls back in `__DEV__`. |
| **Cart & Checkout** | `app/cart.tsx`, `app/checkout.tsx`, `store/cartStore.ts`, `utils/cartCheckoutValidation.ts` | Accurate GST/delivery/platform fee math, variant separation, coupon validation. **Gap:** `cart.tsx` appends `MOCK_COUPONS` under `__DEV__`; `checkout.tsx` requires `EXPO_PUBLIC_ORDERS_API_URL` / `EXPO_PUBLIC_RAZORPAY_KEY_ID` in production (unconfigured locally). |
| **Orders & Live Tracking** | `app/(tabs)/orders.tsx`, `app/tracking/[orderId].tsx`, `services/orderService.ts`, `services/realtimeTrackingService.ts`, `components/TrackingMap.tsx` | 7-stage timeline, customer foreground GPS (`expo-location`), honest unavailable state when backend GPS is disconnected. **Gap:** `orderStore.ts` seeds `MOCK_ACTIVE_ORDER` under `__DEV__`; `EXPO_PUBLIC_ORDERS_API_URL` and `EXPO_PUBLIC_REALTIME_TRACKING_URL` are unset locally. |
| **Profile, Wallet & Rewards** | `app/(tabs)/profile.tsx`, `app/edit-profile.tsx`, `app/meal-pass.tsx`, `app/rewards.tsx` | Grouped profile UI, `edit-profile.tsx` authorization check, wallet & rewards stores. **Gap:** `EXPO_PUBLIC_SUPPORT_URL` and `EXPO_PUBLIC_LEGAL_URL` unconfigured; local `dist/` directory present (`apps/customer-app/dist/`). |

---

## 2. Automated Checks & Test Results
- `npx tsc -p apps/customer-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `node --test apps/customer-app/test/*.test.mjs`: **18/18 tests passed across 3 suites** (`authValidation`, `foodCustomisation`, `restaurantMenu`).
- **Live Backend / Physical Device Verification:** Not executed in this audit; `EXPO_PUBLIC_*` backend URLs are not configured in `apps/customer-app`.

---

## 3. Production Readiness & Store Gaps
1. **High — Static Catalogue (`MOCK_RESTAURANTS`) on Home, Search, Restaurant & Dish screens:** Production catalogue API integration is missing; screens read `MOCK_RESTAURANTS` directly.
2. **High — Unconfigured Environment Variables:** No `.env` file exists in `apps/customer-app` (`EXPO_PUBLIC_AUTH_API_URL`, `EXPO_PUBLIC_ORDERS_API_URL`, `EXPO_PUBLIC_REALTIME_TRACKING_URL`, `EXPO_PUBLIC_RAZORPAY_KEY_ID`, `EXPO_PUBLIC_SUPPORT_URL`, `EXPO_PUBLIC_LEGAL_URL`).
3. **Low — `dist/` build artifacts on disk:** `apps/customer-app/dist/` contains exported assets/bundles.

---

## 4. Verdict
**READY WITH LIMITATIONS** — UI, auth security, cart math, and unit tests are solid, but live restaurant catalogue APIs and `EXPO_PUBLIC_*` production backend/payment configuration are required before release.
