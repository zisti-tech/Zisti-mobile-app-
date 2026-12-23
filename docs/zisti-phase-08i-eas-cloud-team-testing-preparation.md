# ZISTI — PHASE 8I: EAS CLOUD BUILD READINESS & TEAM TESTING PREPARATION

**Date:** 2026-12-23  
**Scope:** `apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`  
**EAS Owner:** `sujith22` (`eas-cli/28.5.0`)

---

## 1. EAS Project IDs, Ownership & Signing Credentials (`VERIFIED`)

| App | EAS Project | Project ID | Android `package` | `preview` Profile | Remote Android Keystore |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `@sujith22/zisti-customer` | `b6dc8229-3e66-44fa-a162-169a3770b3c2` | `com.zisti.customer` | `internal` / `android.buildType: "apk"` | `Build Credentials 5lnUseIJdv` (Expo server) |
| **`apps/restaurant-app`** | `@sujith22/zisti-restaurant` | `cdc628f5-ebdd-4d1e-acd8-1fbff09c937d` | `com.zisti.restaurant` | `internal` / `android.buildType: "apk"` | Remote keystore created on Expo server |
| **`apps/delivery-app`** | `@sujith22/zisti-delivery` | `84fa4a51-92cc-4881-9349-cd40fa3d4f18` | `com.zisti.delivery` | `internal` / `android.buildType: "apk"` | `Build Credentials BQY-IXoXkM` (Expo server) |

- All three `eas.json` files set `"EXPO_PUBLIC_API_URL": "https://app.zisti.in/api"` in `development`, `preview`, and `production` profiles.
- **Note on EAS Cloud Quota:** No builds were triggered in Phase 8I. EAS Free-plan Android quota resets on `Fri Jan 01 2027` (or upon plan upgrade), after which these exact commands will produce installable preview APKs:
  ```bash
  cd apps/customer-app && npx eas-cli build --platform android --profile preview
  cd apps/restaurant-app && npx eas-cli build --platform android --profile preview
  cd apps/delivery-app && npx eas-cli build --platform android --profile preview
  ```

---

## 2. App Names, Versions, Package Identifiers & Icon Assets (`VERIFIED`)

| App | Display Name | Version | Package / Bundle ID | Icon & Adaptive Icon Assets |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/customer-app`** | `Zisti - Very Tasty!` | `1.0.0` | `com.zisti.customer` | `icon.png` (702 KB), `adaptive-icon.png` (702 KB) |
| **`apps/restaurant-app`** | `Zisti Restaurant Partner` | `1.0.0` | `com.zisti.restaurant` | `icon.png` (70 B placeholder), `adaptive-icon.png` (70 B placeholder) — *replace with final brand artwork before Play Store release* |
| **`apps/delivery-app`** | `Zisti Delivery Partner` | `1.0.0` | `com.zisti.delivery` | `icon.png` (531 KB), `adaptive-icon.png` (531 KB) |

---

## 3. Team Testing Checklist (Android Preview APKs)

> **Testing Rule:** Use dedicated `CUSTOMER`, approved `PARTNER`, and approved `RIDER` test accounts only. Do not place real customer/production orders or submit builds to Play Store.

### A. Installation & Launch (All 3 Apps)
- [ ] Download and install the `preview` APK on an Android device ("Install unknown apps" allowed).
- [ ] Confirm distinct app names and icons appear in the Android launcher (`Zisti - Very Tasty!`, `Zisti Restaurant Partner`, `Zisti Delivery Partner`).
- [ ] Launch each app and verify no immediate crash or missing API URL configuration error.

### B. Customer App (`com.zisti.customer`)
- [ ] **Auth & Session:** Sign in with `CUSTOMER` test account; force-close and reopen app to verify `SecureStore` session restoration.
- [ ] **Navigation & Browsing:** Browse Home, Restaurants, Dish details, and Search; verify images and prices load from `https://app.zisti.in/api`.
- [ ] **Cart & Checkout:** Add/update/remove items, verify server-quoted totals on Checkout, and verify address/coupon UI.
- [ ] **Orders & Tracking:** Open Orders tab and Tracking screen; verify status timeline, Socket.IO connection/reconnect recovery, and authenticated `deliveryOtp` display.
- [ ] **Error Handling & Logout:** Toggle Airplane Mode briefly to verify clean network error + retry UI; log out and confirm protected screens require login.

### C. Restaurant App (`com.zisti.restaurant`)
- [ ] **Auth & Session:** Sign in with approved `PARTNER` test account; force-close and reopen app to verify session restoration.
- [ ] **Dashboard & Navigation:** Verify Today's Performance, Outlet Online/Offline status, and tab/drawer navigation (Dashboard, Orders, Menu, More).
- [ ] **Order Workflows:** Pull to refresh Orders; verify 20s polling does not flicker; test Accept / Reject / Advance Stage UI and confirmation dialogs (note: verify `READY_FOR_PICKUP` server response).
- [ ] **Error Handling:** Test offline/network failure banner and `Retry` button on Dashboard and Orders.

### D. Delivery App (`com.zisti.delivery`)
- [ ] **Auth & Role Check:** Sign in with approved `RIDER` test account; confirm `CUSTOMER`/`PARTNER` accounts are rejected; verify session restoration on reopen.
- [ ] **Availability & Offers:** Toggle Online/Offline duty; pull to refresh available delivery offers.
- [ ] **Active Delivery & OTPs:** Accept a test offer, force-close and reopen to verify active delivery restoration, test 4-digit validation on Pickup OTP (`{ pickupOtp }`) and Delivery OTP (`{ deliveryOtp }`) inputs.
- [ ] **Permissions & Error Handling:** Verify foreground/background location permission prompts and clean network error messages when offline.

---

## 4. Tester Feedback Template

Copy and fill out one entry per issue or test session:

```markdown
### Zisti Preview Test Report
- **Tester Name:**
- **Date:**
- **App Tested:** [ ] Customer  [ ] Restaurant  [ ] Delivery
- **APK Build ID / Version:**
- **Device Model & Android Version:**

#### Workflow Results (Pass / Fail / Blocked)
- Install & Launch:
- Login & Session Restore:
- Core Navigation:
- Order Workflow / OTP:
- Error Handling / Offline Retry:

#### Issues Found (repeat per bug)
1. **Screen / Feature:**
   - **Severity:** [ ] Blocker  [ ] High  [ ] Medium  [ ] Low
   - **Steps to Reproduce:**
   - **Expected Result:**
   - **Actual Result (attach screenshot/screen recording):**
```
