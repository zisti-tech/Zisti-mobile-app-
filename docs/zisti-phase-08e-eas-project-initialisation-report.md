# ZISTI — PHASE 8E: EAS PROJECT INITIALISATION REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**EAS Account:** `sujith22` (`eas-cli/28.5.0`)

---

## 1. Existing vs. Initialised EAS Projects

| App | EAS Full Name | EAS Project ID | Android `package` | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `@sujith22/zisti-customer` | `b6dc8229-3e66-44fa-a162-169a3770b3c2` | `com.zisti.customer` | Existing (preserved) |
| **`apps/delivery-app`** | `@sujith22/zisti-delivery` | `84fa4a51-92cc-4881-9349-cd40fa3d4f18` | `com.zisti.delivery` | Existing (preserved) |
| **`apps/restaurant-app`** | `@sujith22/zisti-restaurant` | `cdc628f5-ebdd-4d1e-acd8-1fbff09c937d` | `com.zisti.restaurant` | **Initialised in Phase 8E** |

---

## 2. Exact Commands & Configuration Changes

- **Inspection:**
  - `cd apps/customer-app && npx eas-cli project:info` -> `@sujith22/zisti-customer` (`b6dc8229-3e66-44fa-a162-169a3770b3c2`)
  - `cd apps/delivery-app && npx eas-cli project:info` -> `@sujith22/zisti-delivery` (`84fa4a51-92cc-4881-9349-cd40fa3d4f18`)
- **Restaurant App Initialisation:**
  - `cd apps/restaurant-app && npx eas-cli init --account sujith22 --non-interactive`
  - Output: `✔ Created @sujith22/zisti-restaurant: https://expo.dev/accounts/sujith22/projects/zisti-restaurant` and `✔ Project successfully linked (ID: cdc628f5-ebdd-4d1e-acd8-1fbff09c937d) (modified app.json)`
- **Validation (`exit 0` across all 3 apps):**
  - `npx expo config --type public` -> `customer-app`, `restaurant-app`, `delivery-app` all passed.
  - `npx eas-cli config --platform android --profile preview` -> `customer-app`, `restaurant-app`, `delivery-app` all passed.
- **API URL Environment:**
  - All three `eas.json` files configure `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in `development`, `preview`, and `production` profiles.
  - All three Android package identifiers (`com.zisti.customer`, `com.zisti.restaurant`, `com.zisti.delivery`) are unique.
