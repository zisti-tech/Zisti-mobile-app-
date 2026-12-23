# ZISTI — PHASE 7E: ANDROID & iOS DEVICE READINESS REPORT

**Date:** 2026-12-23  
**Scope:** Strictly READ-ONLY physical device readiness audit for `apps/customer-app`, `apps/restaurant-app`, and `apps/delivery-app`.

---

## 1. Executive Summary

`apps/customer-app` and `apps/delivery-app` have complete `app.json` native identifiers, permission declarations, and `eas.json` profiles (`development`, `preview` APK, `production`). `apps/restaurant-app` has valid `bundleIdentifier` and `package` in `app.json`, but is missing `eas.json`, `extra.eas.projectId`, and the `"expo-secure-store"` config plugin entry. Across all three apps, local `.env.local` sets `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` (`LIVE VERIFIED` for unauthenticated `/api/auth/me` returning 401 and `/socket.io/` handshake), while EAS cloud builds will require `EXPO_PUBLIC_API_URL` configured in EAS environment variables.

---

## 2. Per-App Configuration Matrix (`VERIFIED FROM SOURCE`)

| Check | `apps/customer-app` | `apps/restaurant-app` | `apps/delivery-app` |
| :--- | :--- | :--- | :--- |
| **iOS `bundleIdentifier`** | `com.zisti.customer` | `com.zisti.restaurant` | `com.zisti.delivery` |
| **Android `package`** | `com.zisti.customer` | `com.zisti.restaurant` | `com.zisti.delivery` |
| **URL Scheme** | `zisti` | `zisti-restaurant` | `zisti-delivery` |
| **Config Plugins** | `expo-router`, `expo-location`, `expo-secure-store` | `expo-router` *(missing `expo-secure-store`)* | `expo-router`, `expo-location`, `expo-secure-store`, `expo-notifications` |
| **Location Permissions** | Foreground (`NSLocationWhenInUseUsageDescription`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`) | None declared | Foreground + Background (`NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes: ["location"]`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`) |
| **`eas.json`** | Present (`development`, `preview`, `production`) | **Missing** | Present (`development`, `preview`, `production`) |
| **`extra.eas.projectId`** | Present (`b6dc8229-3e66-44fa-a162-169a3770b3c2`) | **Missing** | Present (`84fa4a51-92cc-4881-9349-cd40fa3d4f18`) |
| **API & Socket.IO URLs** | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in `.env.local`; Socket.IO strips `/api` | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in `.env.local` | `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in `.env.local` |
| **`AppState` Handling** | Not wired for Socket.IO/fallback polling | Not wired for 20s polling | Wired in `app/_layout.tsx` |

---

## 3. Android Readiness

- **Ready (`VERIFIED FROM SOURCE`):**
  - Package names, adaptive icons, portrait orientation, and `expo-secure-store` token persistence are configured for `customer-app` and `delivery-app`.
  - `delivery-app` declares `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, and `FOREGROUND_SERVICE_LOCATION` for active delivery tracking.
  - `preview` build profile in `eas.json` (`customer-app` and `delivery-app`) is configured with `buildType: "apk"` for direct Android device installation.
- **Gaps / Risks:**
  - **`apps/restaurant-app` missing `eas.json` & `expo-secure-store` plugin (`HIGH`):** Cannot generate EAS Android APK/AAB builds until `eas.json` and `extra.eas.projectId` are added; `expo-secure-store` should be listed in `plugins` for native prebuild consistency.
  - **Expo Go limitations (`MEDIUM`):** Background location (`expo-task-manager` / `expo-location`) and remote push notifications (`expo-notifications`) in `delivery-app` require an Android development/preview APK build rather than Expo Go for full native verification.
  - **EAS Build `EXPO_PUBLIC_API_URL` (`MEDIUM`):** Local `.env.local` is gitignored; EAS cloud builds must define `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in EAS environment secrets or `eas.json`.

---

## 4. iOS Readiness

- **Ready (`VERIFIED FROM SOURCE`):**
  - Bundle IDs (`com.zisti.customer`, `com.zisti.restaurant`, `com.zisti.delivery`), `supportsTablet: true`, and `expo-secure-store` session storage are configured.
  - `customer-app` declares `NSLocationWhenInUseUsageDescription`.
  - `delivery-app` declares both `NSLocationWhenInUseUsageDescription` and `NSLocationAlwaysAndWhenInUseUsageDescription` plus `UIBackgroundModes: ["location"]`.
- **Gaps / Risks:**
  - **`apps/restaurant-app` missing `eas.json` & `extra.eas.projectId` (`HIGH`):** Blocks EAS iOS builds/TestFlight distribution.
  - **iOS Background Location & Push (`MEDIUM`):** Testing `delivery-app` background GPS and APNs push notifications on a physical iPhone requires an Apple Developer provisioning profile and a development/TestFlight build (not Expo Go).
  - **Background Polling Battery/Network (`LOW`):** Restaurant 20s polling and Customer fallback polling do not pause on `AppState` backgrounding (iOS suspends JS timers shortly after backgrounding, but explicit `AppState` pause/resync on foreground resume is recommended).

---

## 5. Remaining Blockers Before Physical Device E2E Sign-Off

1. **Backend `READY_FOR_PICKUP` support (`BLOCKED`)**
2. **Restaurant-authorised `pickupOtp` retrieval (`BLOCKED`)**
3. **Authenticated live end-to-end order testing (`BLOCKED` — dedicated test accounts unavailable)**
4. **Live rider GPS broadcast to customers (`NOT IMPLEMENTED` on backend)**
5. **`apps/restaurant-app/eas.json` and `expo-secure-store` plugin configuration (`NOT IMPLEMENTED`)**
