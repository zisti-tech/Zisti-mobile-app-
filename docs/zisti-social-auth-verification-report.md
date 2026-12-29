# ZISTI — Google Sign-In & Apple Sign-In Verification Report

**Date:** 2026-12-28  
**Devices / Platforms Checked:**
- **Android Emulator:** `zisti_qa_avd` (Android 14 / API 34, `arm64-v8a`, Expo Go SDK 58)
- **iOS Simulator / Device:** **Unavailable** (`xcrun simctl list devices available` returned 0 devices; no physical iOS device connected)
- **Backend Verification:** Isolated local PostgreSQL 18 + `/Users/sujithd.n/Desktop/zisti-food-backend-dev` (`vitest run`: 7/7 files, 32/32 tests passed) + read-only live endpoint checks (`https://app.zisti.in/api`)

---

## 1. Customer App (`apps/customer-app`, `com.zisti.customer`)

### A. Google Sign-In — Overall Status: **`FAIL` / `BLOCKED` (UI Stub Only; OAuth SDK & Client IDs Missing)**

| Check | Platform / Device | Result | Evidence |
|---|---|---|---|
| Button visibility & tap behavior | Android (`zisti_qa_avd`) | `PASS` (UI only) | Button visible on `login.tsx` ([expogo_cust_login_screen.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/expogo_cust_login_screen.png)); tapping shows `"Google Sign-In Unavailable"` alert (not treated as auth success) |
| Native Google OAuth SDK & Expo plugins | Android & iOS | `FAIL` | No `@react-native-google-signin/google-signin`, `expo-auth-session`, or Google Expo config plugin installed in `package.json` / `app.json` |
| Google OAuth Client IDs & Redirect URIs | Android & iOS | `BLOCKED` | `EXPO_PUBLIC_GOOGLE_CLIENT_ID` is unset in `.env.local` and `eas.json` |
| Google account picker / OAuth callback / session persistence | Android & iOS | `BLOCKED` | No client OAuth flow wired in `login.tsx` (`handleSocialLogin` is an alert stub) |
| Backend endpoint `POST /api/auth/google` (validation, invalid token `401`, unconfigured `500`, multi-audience support) | Isolated QA Backend + Live Read-Only | `PASS` | `tests/social_auth.test.ts` (`400` empty credential, `500` unconfigured `GOOGLE_CLIENT_ID`, `401` malformed JWT); live `POST https://app.zisti.in/api/auth/google` with `{}` -> `HTTP 400` |
| Live Google ID token verification & new/existing user login | Android & iOS | `BLOCKED` | Requires real Google OAuth client IDs + interactive Google sign-in |

### B. Apple Sign-In — Overall Status: **`FAIL` / `BLOCKED` (Not Implemented on Client or Backend)**

| Check | Platform / Device | Result | Evidence |
|---|---|---|---|
| Button visibility & tap behavior | Android (`zisti_qa_avd`) | `PASS` (UI only) | Apple button renders disabled/unconfigured on `login.tsx` with note `"Social sign-in providers are not configured yet."` |
| Native iOS Apple Sign-In (`expo-apple-authentication`, `usesAppleSignIn: true`) | iOS | `FAIL` | Not installed in `package.json`; `usesAppleSignIn` absent from `app.json`; Apple Service ID / `EXPO_PUBLIC_APPLE_CLIENT_ID` unset |
| Android web-based Apple OAuth flow | Android | `FAIL` | No web-based Apple OAuth flow implemented |
| Backend endpoint `POST /api/auth/apple` | Isolated QA Backend + Live Read-Only | `FAIL` | Not implemented (`tests/social_auth.test.ts` and live `POST https://app.zisti.in/api/auth/apple` both return `HTTP 404 Route not found`) |
| iOS Simulator / physical iOS device test | iOS | `BLOCKED` | 0 available iOS simulators and no physical iOS device attached |

---

## 2. Restaurant App (`apps/restaurant-app`, `com.zisti.restaurant`)

### A. Google Sign-In — Overall Status: **`BLOCKED` / Not Implemented**
- **Tested Platform:** Source inspection + `zisti_qa_avd` Android 14 ([rest_clean.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/rest_clean.png))
- **Result:** No Google Sign-In UI button, no Google OAuth SDK/plugin, no `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, and backend `POST /api/auth/google` creates new users strictly with `role: CUSTOMER` (not `PARTNER`). Restaurant authentication uses Email/Mobile + Password only.

### B. Apple Sign-In — Overall Status: **`BLOCKED` / Not Implemented**
- **Tested Platform:** Source inspection + `zisti_qa_avd` Android 14 (iOS Simulator unavailable)
- **Result:** No Apple Sign-In UI button, no `expo-apple-authentication`, no `usesAppleSignIn` capability, and no backend Apple auth endpoint (`HTTP 404`).

---

## 3. Delivery Partner App (`apps/delivery-app`, `com.zisti.delivery`)

### A. Google Sign-In — Overall Status: **`BLOCKED` / Not Implemented**
- **Tested Platform:** Source inspection + `zisti_qa_avd` Android 14 ([deliv_login_v2.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/deliv_login_v2.png))
- **Result:** No Google Sign-In UI button, no Google OAuth SDK/plugin, no `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, and backend `POST /api/auth/google` assigns `role: CUSTOMER` for new accounts (not `RIDER`). Delivery authentication uses Email/Mobile + Password only.

### B. Apple Sign-In — Overall Status: **`BLOCKED` / Not Implemented**
- **Tested Platform:** Source inspection + `zisti_qa_avd` Android 14 (iOS Simulator unavailable)
- **Result:** No Apple Sign-In UI button, no `expo-apple-authentication`, no `usesAppleSignIn` capability, and no backend Apple auth endpoint (`HTTP 404`).

---

## 4. Safe Local Fixes Applied & Verified

1. **Backend Multi-Audience Google Token Support:** Updated `googleAuth()` in [auth.controller.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/src/controllers/auth.controller.ts#L197-L212) to support comma-separated `GOOGLE_CLIENT_ID` values (Web + Android + iOS client IDs) in `verifyIdToken({ audience })`.
2. **Customer App Response Normalizer & Copy Fix:**
   - Added `/auth/google` to `normalizeAuthSessionPayload` paths in [authService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/authService.ts#L114-L120).
   - Fixed outdated alert copy in [login.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/(auth)/login.tsx#L168-L173) (removed `"once the Zisti backend is deployed"`).
3. **Isolated Backend Test Coverage:** Added [social_auth.test.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/tests/social_auth.test.ts) — all **7/7 backend test files (32/32 tests)** and Customer App `tsc --noEmit` passed.
