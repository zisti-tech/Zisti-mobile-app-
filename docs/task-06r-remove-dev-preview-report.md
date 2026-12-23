# Zisti Task 06R — Remove DEV PREVIEW, DEV FIXTURES & Demo Data Report

## 1. Files Modified
- `apps/delivery-app/store/partnerAuthStore.ts`
- `apps/delivery-app/store/deliveryStore.ts`
- `apps/delivery-app/app/index.tsx`
- `apps/delivery-app/app/(tabs)/_layout.tsx`
- `apps/delivery-app/app/(tabs)/index.tsx`
- `apps/delivery-app/app/offer.tsx`
- `apps/delivery-app/app/(tabs)/orders.tsx`
- `apps/delivery-app/app/(tabs)/earnings.tsx`
- `apps/delivery-app/components/EarningsSummaryCard.tsx`
- `apps/delivery-app/utils/earningsHelpers.ts`
- `apps/delivery-app/utils/profileHelpers.ts`
- `apps/delivery-app/app/(tabs)/profile.tsx`

## 2. Preview UI Removed
- **Welcome (`app/index.tsx`):** Removed the `Continue as Guest (DEV Preview) →` button and guest-preview redirect bypass.
- **Tabs Guard (`app/(tabs)/_layout.tsx`):** Removed `isGuestPreview` bypass so unauthenticated sessions always redirect to `/`.
- **Home Dashboard (`app/(tabs)/index.tsx`):** Removed `Preview Partner (DEV Preview)`, `DEV-PREVIEW` ID, and the `[DEV] Dispatch Simulation` / `Simulate New Delivery Offer` card and styles.
- **Orders (`app/(tabs)/orders.tsx`):** Removed the `DEV FIXTURES` header badge.
- **Earnings (`app/(tabs)/earnings.tsx`, `components/EarningsSummaryCard.tsx`):** Removed `DEV PREVIEW` pills and `isDevPreview` prop.
- **Profile (`app/(tabs)/profile.tsx`):** Removed `DEV PREVIEW` header pill, `DEV Preview Only` session status, and `Exit DEV Preview` alert/button labels.

## 3. Fake Data Sources Identified & Handled
- **`partnerAuthStore.ts`:** Removed `isGuestPreview` and `enterDevGuestPreview()` which previously created an in-memory `'dev-preview'` / `'Preview Partner'` account with `accountStatus: 'APPROVED'`.
- **`deliveryStore.ts`:** Removed imports and usage of `MOCK_DELIVERY_PARTNER`, `MOCK_DELIVERY_HISTORY`, `MOCK_NEW_OFFER`, `DEV_ACTIVE_DELIVERY`, `showSimulatedOffer`, hardcoded `'4821'` OTP, and `__DEV__` fallbacks in `toggleDuty`, `toggleDutyRemote`, `acceptOffer`, and `completeDelivery`. Store now initializes with `profile: null`, `isOnline: false`, `activeOffer: null`, `activeDelivery: null`, `earningsHistory: []`.
- **`app/offer.tsx`:** Removed `MOCK_NEW_OFFER` fallback and `__DEV__` duty/backend bypasses.
- **`utils/earningsHelpers.ts`:** Removed `__DEV__` local fixture fallback for `TODAY`; when `remoteData` is null, `buildEarningsViewModel` always returns `availability: 'UNAVAILABLE'` without fake earnings or transactions.
- **`utils/profileHelpers.ts`:** Removed `isDevPreview` / `Preview Partner` / `DEV-PREVIEW` formatting and continues rejecting any `'dev-preview'` partner ID.

## 4. Development Tools Safely Retained
- Standalone unit/integration test fixtures remain isolated in test scripts (`scratch/run_delivery_*_tests.cjs` and `apps/backend/test/*.test.mjs`) and are never imported into the mobile app runtime bundle.
- In `profileHelpers.ts` (`isGuestPreview?: boolean`) and `earningsHelpers.ts`, optional signature parameters were kept backwards-compatible while ignoring preview mode so no UI or store can activate preview data.

## 5. Production & Unconfigured Backend Behavior
- Missing `EXPO_PUBLIC_DELIVERY_API_URL` or missing authentication never activates a demo account or local fixture.
- Home Dashboard displays `--` for daily metrics and empty `ActiveDeliveryCard` until synced.
- Earnings displays an honest `UNAVAILABLE` state with a `Retry` action.
- Orders displays empty/error/retry states when the history API is unavailable.
- Offer modal displays an empty/unavailable state if no real `activeOffer` exists and refuses acceptance without backend dispatch.
- Delivery OTP completion returns `BACKEND_UNAVAILABLE` when the OTP verification backend is unconfigured.

## 6. Test Results
- `npx tsc -p apps/delivery-app/tsconfig.json --noEmit`: **passed (0 errors)**.
- `run_delivery_06r_tests.cjs`: **passed** (verified `earningsHelpers`, `profileHelpers`, and source scan across 10 modified files).
- `run_delivery_06q_tests.cjs`: **passed**.
- `run_delivery_06o_gps_tests.cjs`: **4/4 passed**.
- `run_delivery_06m_push_tests.cjs`: **3/3 passed**.
- `run_delivery_06l_integration_tests.cjs`: **4/4 passed**.
- `run_delivery_05a1_tests.cjs`: **4/4 passed** (updated assertion to verify `DEV Preview` / `DEV FIXTURES` are absent).
- `run_delivery_auth_tests.cjs`: **5/5 passed**.
- `run_delivery_cleanup_tests.cjs`: **4/4 passed**.

## 7. Remaining Issues
- `packages/shared` still exports `MOCK_*` constants for legacy/Customer/Restaurant consumers outside `apps/delivery-app`; `apps/delivery-app` no longer imports or references any of them.
- Live end-to-end verification against a deployed cloud PostgreSQL + backend instance remains pending environment deployment.
