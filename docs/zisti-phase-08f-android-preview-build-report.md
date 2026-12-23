# ZISTI — PHASE 8F: ANDROID PREVIEW BUILD REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**Profile:** `preview` (`android.buildType: "apk"`, `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`)

---

## 1. Commands Executed

```bash
(cd apps/customer-app && npx eas-cli build --platform android --profile preview --non-interactive --no-wait)
(cd apps/delivery-app && npx eas-cli build --platform android --profile preview --non-interactive --no-wait)
(cd apps/restaurant-app && npx eas-cli build --platform android --profile preview --non-interactive --no-wait)
```

---

## 2. Build Prerequisites & Signing Results

| App | Env Loaded from `eas.json` | Remote Android Keystore | Build Queue Result |
| :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `EXPO_PUBLIC_API_URL` | `✔ Using Keystore from configuration: Build Credentials 5lnUseIJdv (default)` | **BLOCKED (EAS Quota)** |
| **`apps/delivery-app`** | `EXPO_PUBLIC_API_URL` | `✔ Using Keystore from configuration: Build Credentials BQY-IXoXkM (default)` | **BLOCKED (EAS Quota)** |
| **`apps/restaurant-app`** | `EXPO_PUBLIC_API_URL` | `✔ Created keystore` | **BLOCKED (EAS Quota)** |

---

## 3. Exact Blocker Observed

All three builds successfully resolved `EXPO_PUBLIC_API_URL`, provisioned/selected remote Android keystores on Expo servers, compressed and uploaded the archives, and computed project fingerprints. EAS then rejected queueing new Android builds with:

> `This account has used its Android builds from the Free plan this month, which will reset in 8 days (on Fri Jan 01 2027). Upgrade your plan for more builds with shorter wait times and longer timeouts, and to run more builds concurrently with a subscription plan.`

- **New Phase 8 Build IDs:** None created due to monthly Free-plan Android build quota exhaustion.
- **Google Play Console:** No builds uploaded.

---

## 4. Next Steps to Produce Preview APKs

1. Either wait until the monthly Free-plan Android build quota resets (`Fri Jan 01 2027`), upgrade the `sujith22` EAS billing plan, or run local Android builds (`eas build --local` / `expo run:android` with Android SDK + `adb` installed).
2. Re-run `npx eas-cli build --platform android --profile preview` for all three apps once quota/local Android SDK is available.
