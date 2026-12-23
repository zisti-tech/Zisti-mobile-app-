# ZISTI — PHASE 8G: LOCAL ANDROID BUILD ENVIRONMENT AUDIT

**Date:** 2026-12-23  
**Scope:** Strictly READ-ONLY audit of local MacBook capability to build Android APKs for `apps/customer-app`, `apps/restaurant-app`, and `apps/delivery-app` without EAS cloud build services.

---

## 1. MacBook Environment Details

| Component | Observed Value | Status |
| :--- | :--- | :--- |
| **macOS & Architecture** | `macOS 27.2.1` (`BuildVersion: 26B131`), `arm64` | `READY` |
| **Node.js & npm** | `v24.3.0` / `npm 11.4.2` | `READY` |
| **Available Disk Space** | `141Gi` available (`/System/Volumes/Data`, 460Gi total) | `READY` |
| **Expo CLI** | `58.1.20` (`npx expo --version`) | `READY` |
| **EAS CLI** | `eas-cli/28.5.0 darwin-arm64 node-v24.3.0` | `READY` |

---

## 2. Android SDK & JDK Readiness

| Requirement | Observed State | Status |
| :--- | :--- | :--- |
| **Java / JDK** | `java version "21.0.6" 2025-01-21 LTS` (`/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home`) | `READY` |
| **Android Studio** | Not found in `/Applications` or `~/Applications` | `MISSING` |
| **Android SDK (`~/Library/Android/sdk`)** | `No such file or directory` | `MISSING` |
| **Android Environment Variables** | `ANDROID_HOME=unset`, `ANDROID_SDK_ROOT=unset` | `MISSING` |
| **Android Platform Tools (`adb`)** | `adb not found` | `MISSING` |
| **Android Build Tools & Platforms** | Not installed (no Android SDK directory) | `MISSING` |
| **Gradle** | `gradle not found` (Expo prebuild generates `./gradlew` inside `android/`, which still requires Android SDK + `ANDROID_HOME` to build) | `MISSING` (system) / `BLOCKED` (wrapper requires prebuild + SDK) |

**Overall Local Android Build Capability:** `BLOCKED` until Android SDK (platform-tools, build-tools, and Android platform SDK) + `ANDROID_HOME` are installed.

---

## 3. Per-App Native Build Readiness

All three apps use **Expo SDK `~58.0.25`** (managed workflow — no `apps/*/android/` directories exist yet, so `npx expo prebuild --platform android` is required before any local Gradle APK build).

| App | Package ID | `app.json` & `eas.json` | Native Plugins | `android/` Directory | Local Build Readiness |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `com.zisti.customer` | `READY` | `expo-router`, `expo-location`, `expo-secure-store` | `MISSING` (requires prebuild) | `BLOCKED` (Android SDK missing) |
| **`apps/restaurant-app`** | `com.zisti.restaurant` | `READY` | `expo-router`, `expo-secure-store` | `MISSING` (requires prebuild) | `BLOCKED` (Android SDK missing) |
| **`apps/delivery-app`** | `com.zisti.delivery` | `READY` | `expo-router`, `expo-location`, `expo-secure-store`, `expo-notifications` | `MISSING` (requires prebuild) | `BLOCKED` (Android SDK missing) |

---

## 4. Missing Dependencies (System-Level)

1. **Android SDK** (via Android Studio or `android-commandlinetools`):
   - `platform-tools` (`adb`)
   - `platforms;android-*` matching Expo SDK 58 target/compile SDK
   - `build-tools;*` matching Expo SDK 58
   - `ndk` (if required by React Native `0.88.1` native C++ modules during Gradle build)
2. **Environment Variables:** `ANDROID_HOME` / `ANDROID_SDK_ROOT` and `$ANDROID_HOME/platform-tools` on `PATH`.

*(All npm/Expo JS dependencies inside the apps are already installed and validated.)*

---

## 5. Recommended Build Strategy & Commands (Once Android SDK is Installed)

Evaluating the three build methods:
- **Existing native Android project build:** Not applicable (`android/` directories do not exist in this managed Expo repo).
- **`npx expo run:android`:** Requires a connected device/emulator (`adb`) and builds a debug variant by default.
- **Expo Prebuild + Gradle APK build (`RECOMMENDED`):** Preserves Expo config plugins and `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` from `.env.local` while producing standalone installable APKs without needing an attached device during compilation.

Recommended reproducible command sequence per app (after Android SDK + `ANDROID_HOME` are configured):

```bash
# 1. Customer App
cd apps/customer-app && npx expo prebuild --platform android --clean && cd android && ./gradlew assembleRelease

# 2. Restaurant App
cd apps/restaurant-app && npx expo prebuild --platform android --clean && cd android && ./gradlew assembleRelease

# 3. Delivery App
cd apps/delivery-app && npx expo prebuild --platform android --clean && cd android && ./gradlew assembleRelease
```

*(Or `npx eas-cli build --platform android --profile preview --local` once Android SDK is installed, which automatically uses the `preview` profile's `EXPO_PUBLIC_API_URL` and keystore configuration without consuming EAS cloud build quota.)*

---

## 6. Estimated Local Build Requirements

- **Disk Space:** ~8–15 GB for Android SDK + NDK + Gradle caches + generated `android/` build artifacts (MacBook currently has **141 GiB** free — `READY`).
- **JDK:** JDK 21 is already installed (`READY`, though verify Gradle/AGP compatibility with JDK 17 vs 21 if React Native 0.88 Gradle plugin requires JDK 17).
- **Network:** Required on first Gradle run to download Maven/Gradle dependencies.

---

## 7. Blockers

1. **Android SDK & `ANDROID_HOME` Missing (`BLOCKED`):** Cannot run `expo prebuild` + `./gradlew` or `eas build --local` until Android SDK, platform-tools, and build-tools are installed.
2. **EAS Cloud Free-Plan Quota Exhausted (`BLOCKED`):** EAS cloud Android builds are blocked until `Fri Jan 01 2027` or plan upgrade (from Phase 8F).
