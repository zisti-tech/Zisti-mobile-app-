# ZISTI — PHASE 8L: FINAL EAS CLOUD BUILD READINESS REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**EAS Owner Verified:** `sujith22` (`eas-cli/28.5.0`)

---

## 1. EAS Project Verification

| App | EAS Project | Project ID | Android `package` | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `@sujith22/zisti-customer` | `b6dc8229-3e66-44fa-a162-169a3770b3c2` | `com.zisti.customer` | `READY` |
| **`apps/restaurant-app`** | `@sujith22/zisti-restaurant` | `cdc628f5-ebdd-4d1e-acd8-1fbff09c937d` | `com.zisti.restaurant` | `READY` |
| **`apps/delivery-app`** | `@sujith22/zisti-delivery` | `84fa4a51-92cc-4881-9349-cd40fa3d4f18` | `com.zisti.delivery` | `READY` |

---

## 2. Build Profile Verification

| App | `eas.json` `preview` Profile | Android `buildType` | Distribution / Channel | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | Present | `apk` | `internal` / `preview` | `READY` |
| **`apps/restaurant-app`** | Present | `apk` | `internal` / `preview` | `READY` |
| **`apps/delivery-app`** | Present | `apk` | `internal` / `preview` | `READY` |

---

## 3. API Environment Verification

| App | Variable | Value in `eas.json` (`development`, `preview`, `production`) | Secrets Exposed | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `EXPO_PUBLIC_API_URL` | `https://app.zisti.in/api` | None | `READY` |
| **`apps/restaurant-app`** | `EXPO_PUBLIC_API_URL` | `https://app.zisti.in/api` | None | `READY` |
| **`apps/delivery-app`** | `EXPO_PUBLIC_API_URL` | `https://app.zisti.in/api` | None | `READY` |

---

## 4. Branding Verification

| App | `icon.png` | `adaptive-icon.png` | `splash.png` | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `1024 × 1024` PNG (`hasAlpha: yes`) | `1024 × 1024` PNG (`hasAlpha: yes`) | `1284 × 2778` PNG (`hasAlpha: yes`) | `READY` |
| **`apps/restaurant-app`** | `1024 × 1024` PNG (`hasAlpha: no`, shared Zisti logo) | `1024 × 1024` PNG (`hasAlpha: yes`, transparent white foreground) | `1024 × 1024` PNG (`hasAlpha: no`, `#E23744`) | `READY` |
| **`apps/delivery-app`** | `1024 × 1024` PNG (`hasAlpha: yes`) | `1024 × 1024` PNG (`hasAlpha: yes`) | `1284 × 2778` PNG (`hasAlpha: yes`) | `READY` |

---

## 5. Signing Credential Status

| App | Remote Android Keystore (Expo Server) | Status |
| :--- | :--- | :--- |
| **`apps/customer-app`** | `Build Credentials 5lnUseIJdv` (default, verified in Phase 8F) | `READY` |
| **`apps/restaurant-app`** | Remote keystore created & stored on Expo server (verified in Phase 8F) | `READY` |
| **`apps/delivery-app`** | `Build Credentials BQY-IXoXkM` (default, verified in Phase 8F) | `READY` |

*(No keystore passwords, private keys, or tokens were printed or exposed.)*

---

## 6. TypeScript and Expo Validation Results

| Check | Result | Status |
| :--- | :--- | :--- |
| `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | Exit code `0` (0 errors) | `READY` |
| `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` | Exit code `0` (0 errors) | `READY` |
| `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | Exit code `0` (0 errors) | `READY` |
| `npx expo config --type public` (all 3 apps) | Exit code `0` (`customer-app`, `restaurant-app`, `delivery-app`) | `READY` |
| `npx eas-cli config --platform android --profile preview` (all 3 apps) | Exit code `0` (`customer-app`, `restaurant-app`, `delivery-app`) | `READY` |

---

## 7. Exact Build Commands (Ready for Execution Upon Approval & Quota Availability)

**Customer App:**
```bash
cd apps/customer-app && npx eas-cli build --platform android --profile preview
```

**Restaurant App:**
```bash
cd apps/restaurant-app && npx eas-cli build --platform android --profile preview
```

**Delivery App:**
```bash
cd apps/delivery-app && npx eas-cli build --platform android --profile preview
```

*(These commands were NOT executed in Phase 8L.)*

---

## 8. Remaining Blockers

| Blocker | Classification | Details |
| :--- | :--- | :--- |
| **EAS Cloud Free-Plan Monthly Android Quota** | `BLOCKED` | From Phase 8F: `sujith22` exhausted its Free-plan Android builds this month (resets `Fri Jan 01 2027` unless upgraded). |
| **Physical Device E2E & Backend Contract Testing** | `NOT VERIFIED` / `BLOCKED` | Live E2E testing on physical Android/iOS devices and backend `READY_FOR_PICKUP` / `pickupOtp` verification remain pending APK creation and dedicated test accounts. |
