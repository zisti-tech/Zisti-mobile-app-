# ZISTI — PHASE 8A: EAS CONFIGURATION REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**EAS Account Verified:** `sujith22` (`eas-cli/28.5.0`)

---

## 1. Files Changed

| File | Action | Details |
| :--- | :--- | :--- |
| `apps/restaurant-app/eas.json` | **Created** | Added `development` (`developmentClient: true`, `internal`), `preview` (`internal`, `android.buildType: "apk"`, `channel: "preview"`), and `production` (`autoIncrement: true`, `channel: "production"`) profiles with `EXPO_PUBLIC_API_URL=https://app.zisti.in/api`. |
| `apps/restaurant-app/app.json` | **Modified** | Added `"expo-secure-store"` to `expo.plugins` alongside `"expo-router"`. Existing `bundleIdentifier` (`com.zisti.restaurant`), `package` (`com.zisti.restaurant`), and `scheme` (`zisti-restaurant`) preserved. |
| `apps/restaurant-app/package.json` | **Modified** | Added `"expo-secure-store": "~58.0.4"` to `dependencies` (already imported by `restaurantSessionStorage.ts` and hoisted in monorepo, matching `customer-app` and `delivery-app`). |
| `apps/customer-app/eas.json` | **Modified** | Added `"env": { "EXPO_PUBLIC_API_URL": "https://app.zisti.in/api" }` to `development`, `preview`, and `production` profiles. |
| `apps/delivery-app/eas.json` | **Modified** | Added `"env": { "EXPO_PUBLIC_API_URL": "https://app.zisti.in/api" }` to `development`, `preview`, and `production` profiles. |

*(No `.env.local` files were modified. No secrets were added to client-side environment variables.)*

---

## 2. Per-App EAS & Expo Validation Summary

| App | `eas.json` | `extra.eas.projectId` | `expo config --type public` | `eas-cli config --platform android --profile preview` | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | Present | `b6dc8229-3e66-44fa-a162-169a3770b3c2` | Passed (`exit 0`) | Passed (`exit 0`) | `CONFIGURATION VERIFIED` |
| **`apps/delivery-app`** | Present | `84fa4a51-92cc-4881-9349-cd40fa3d4f18` | Passed (`exit 0`) | Passed (`exit 0`) | `CONFIGURATION VERIFIED` |
| **`apps/restaurant-app`** | Created | **Not configured** (`eas project:info` -> `EAS project not configured`) | Passed (`exit 0`) | Prompted to create EAS project | `BLOCKED` (needs `eas init`) |

---

## 3. EAS Environment & Manual Dashboard Notes

- `eas-cli env:list --environment production` returned `No variables found for this environment.` for both `customer-app` and `delivery-app`.
- `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` is now configured in `eas.json` for `development`, `preview`, and `production` profiles across all three apps.
- **Manual Action Required:** Link or initialize the EAS project for `apps/restaurant-app` under owner `sujith22` (`cd apps/restaurant-app && npx eas-cli init --account sujith22`) so `extra.eas.projectId` is populated before running `eas build` for `restaurant-app`.
