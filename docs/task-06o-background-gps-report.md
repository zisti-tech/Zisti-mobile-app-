# Zisti Task 06O — Background GPS Tracking Report

> **Scope:** `apps/delivery-app` background GPS tracking integrated with existing `POST /api/v1/deliveries/:assignmentId/location` endpoint in `apps/backend`.

---

## 1. Files Created & Modified

- **Created (`apps/delivery-app`):**
  - `services/backgroundLocationService.ts` — Module-scope `TaskManager.defineTask(BACKGROUND_LOCATION_TASK, ...)` with coordinate validation, 15s throttling, active-delivery/auth guards, and `startBackgroundDeliveryTracking` / `stopBackgroundDeliveryTracking`.
- **Modified (`apps/delivery-app`):**
  - `package.json` (and lockfile) — Installed `expo-task-manager` via `npx expo install expo-task-manager`.
  - `app.json` — Added `NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes: ["location"]`, Android `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, and `expo-location` background plugin flags.
  - `store/deliveryStore.ts`, `store/partnerAuthStore.ts`, `app/_layout.tsx`, `app/navigation.tsx` — Lifecycle hooks starting tracking on active assignment and stopping on completion, cancellation (`clearActiveDelivery`), or logout, plus `AppState` synchronization.

---

## 2. Background Tracking Implementation

- **Module-Scope Task:** `ZISTI_DELIVERY_BACKGROUND_LOCATION` defined via `TaskManager.defineTask` in `backgroundLocationService.ts` and imported at startup in `app/_layout.tsx`.
- **Battery-Conscious Settings:** `Location.Accuracy.Balanced`, `timeInterval: 15000` ms, `distanceInterval: 25` m, `deferredUpdatesInterval: 30000` ms, plus Android foreground service notification (`Zisti Active Delivery`).
- **Privacy & Active-Delivery Guard:** Checks `activeDelivery` and `accessToken` before every upload; stops tracking immediately if no active delivery exists or on completion, cancellation, or logout. Never logs customer phone numbers, addresses, or precise coordinates.
- **Backend Reuse:** Sends authenticated updates to the existing `POST /api/v1/deliveries/:assignmentId/location` endpoint (no duplicate endpoints or tables created).

---

## 3. Test Results

- **`apps/delivery-app` TypeScript (`npx tsc -p apps/delivery-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **Background GPS Tests (`run_delivery_06o_gps_tests.cjs`):** **4 / 4 passed, 0 failed** (module-scope task registration, permission/service denial handling, active-delivery-only guard, `(0,0)` validation, 15s throttling, network failure resilience, stop on clear/logout, and `navigation.tsx`/`app.json` checks using mocked `expo-location`/`expo-task-manager`).
- **`apps/backend` Build & Tests (`npm run build && npm test`):** **27 / 27 passed, 0 failed** across all 10 suites.

---

## 4. Known Limitations & Physical-Device Testing Requirements

- **Expo Go vs Standalone / Dev Build:** iOS/Android background location tasks (`UIBackgroundModes: ["location"]`, `ACCESS_BACKGROUND_LOCATION`, Android foreground service) require a standalone EAS build or Expo Development Build on a **physical device** for full OS background execution testing (Expo Go has OS background-location restrictions and simulators do not test real battery/OS suspension).
