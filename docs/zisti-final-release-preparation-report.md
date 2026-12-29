# ZISTI — Final Release Preparation Report

**Date:** 2026-12-28  
**Workspace:** `/Users/sujithd.n/Desktop/Zisti`  
**EAS Owner / Account:** `sujith22s-team` (`sujith.d.n`, `Admin`)  
**API Target:** `https://app.zisti.in/api`

---

## 1. Source & Configuration Verification

All three apps contain the latest tested Prompt 1 & Prompt 2 fixes and pass `npx tsc --noEmit` (`exit 0`):

| App | Package ID | Version | `versionCode` | EAS Project ID | Latest Tested Fixes Verified | `tsc --noEmit` |
|---|---|---|---|---|---|---|
| **Customer App** (`apps/customer-app`) | `com.zisti.customer` | `1.0.0` | `4` | `b6dc8229-3e66-44fa-a162-169a3770b3c2` | `checkout.tsx` + `orderService.ts` (`idempotencyKey`) | `PASS` |
| **Restaurant App** (`apps/restaurant-app`) | `com.zisti.restaurant` | `1.0.0` | `4` | `cdc628f5-ebdd-4d1e-acd8-1fbff09c937d` | `restaurantStore.ts` + `restaurantOrderService.ts` (`OUT_FOR_DELIVERY` handover) | `PASS` |
| **Delivery Partner App** (`apps/delivery-app`) | `com.zisti.delivery` | `1.0.0` | `4` | `84fa4a51-92cc-4881-9349-cd40fa3d4f18` | `deliveryDispatchService.ts` (`lat ?? latitude`, `lng ?? longitude`, `EXPIRED`) | `PASS` |

All three `eas.json` files share the verified `production` profile:
- `autoIncrement: true`
- `channel: "production"`
- `env.EXPO_PUBLIC_API_URL: "https://app.zisti.in/api"`

---

## 2. EAS Quota Status & Verified Existing `.aab` Artifacts

- **EAS Quota Status:** Blocked on `2026-12-28` (`sujith22s-team` Free plan monthly Android build limit reached; resets **Fri Jan 01 2027**). Per instructions, no repeated build retries or signing credential changes were performed.
- **Verified Existing Signed `.aab` Files (`versionCode: 3`, built `2026-12-28 10:27 IST`):**

| App | Verified Desktop Path | EAS Build ID | Size | `jarsigner -verify` | Signing Certificate SHA-256 |
|---|---|---|---|---|---|
| **Customer App** | `/Users/sujithd.n/Desktop/zisti-customer-v1.0.0-vc3.aab` | `13bb29df-7d83-4a0f-8ee4-0705c357b97c` | 62 MB | `jar verified.` | `A9:7A:45:DC:B4:AF:3A:6B:54:5D:7C:2F:4C:99:4F:40:33:67:43:4E:4C:FD:F5:C0:C7:47:B3:8E:DE:E9:BD:D7` |
| **Restaurant App** | `/Users/sujithd.n/Desktop/zisti-restaurant-v1.0.0-vc3.aab` | `9f91ae59-87dd-4aef-b11c-a2966fabbb20` | 53 MB | `jar verified.` | `AC:7D:99:EB:06:4A:45:BC:B0:72:65:03:1B:4C:41:B6:9B:C4:FB:37:68:17:A4:A5:AB:48:AD:DD:0E:52:FE:BD` |
| **Delivery Partner App** | `/Users/sujithd.n/Desktop/zisti-delivery-v1.0.0-vc3.aab` | `662400c9-8095-4b57-a4e2-090656619147` | 57 MB | `jar verified.` | `62:AC:64:C0:36:5E:EC:E4:7D:95:B0:C4:34:27:DB:00:7B:DA:26:73:86:E1:80:0D:45:E1:40:1D:FB:41:D5:DF` |

---

## 3. Safe Local Android Build Setup Plan (For `versionCode: 4`)

### Local Machine Prerequisites Observed
- **Already Installed:** Java 21 (`21.0.6`), `jarsigner`, `keytool`, 131 GiB free disk space.
- **Missing:** `ANDROID_HOME` / `ANDROID_SDK_ROOT` (`aapt2` and `bundletool` not found).

### Option A — Wait for EAS Quota Reset (Recommended Zero-Setup Path)
On or after **Fri Jan 01 2027** (or after upgrading `sujith22s-team` to Starter), run in each app directory (`apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`):
```bash
npx eas-cli build --platform android --profile production --non-interactive
```

### Option B — Safe Local Signed `.aab` Build (Without Changing Play Console Signing Identity)
1. **Install Android SDK Command-Line Tools** (via Android Studio or Homebrew `android-commandlinetools`) and configure:
   ```bash
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export PATH="$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools"
   sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
   ```
2. **Download Existing Remote Keystores (Read-Only, Never Regenerate):**
   In each app directory, run `npx eas-cli credentials --platform android` -> select `production` -> download the existing keystore so the SHA-256 fingerprint matches the table in Section 2 (`A9:7A...`, `AC:7D...`, `62:AC...`). Store outside Git (never commit `.jks` or `credentials.json`).
3. **Prebuild & Build Signed `.aab` Locally:**
   For each app (`apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`):
   ```bash
   EXPO_PUBLIC_API_URL=https://app.zisti.in/api npx expo prebuild --platform android
   cd android && ./gradlew bundleRelease
   ```
   Sign or configure `release` `signingConfig` in `android/app/build.gradle` with the downloaded Play Console upload keystore.
4. **Verify Each Generated `.aab`:**
   ```bash
   jarsigner -verify app/build/outputs/bundle/release/app-release.aab
   keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab
   ```
   Confirm the SHA-256 fingerprint matches Section 2 before copying to `~/Desktop/zisti-<app>-v1.0.0-vc4.aab`.
