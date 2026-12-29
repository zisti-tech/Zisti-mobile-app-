# ZISTI — Customer App Google & Apple Sign-In Implementation Report

**Date:** 2026-12-28  
**Scope:** `apps/customer-app` and `/Users/sujithd.n/Desktop/zisti-food-backend-dev` (Customer social auth only).  
**Untouched:** `apps/restaurant-app`, `apps/delivery-app`, Smart QR, CVIRMS, paused OTP module, live VPS, and production DB.

---

## 1. Files Created / Modified

### Backend (`/Users/sujithd.n/Desktop/zisti-food-backend-dev`)
- [prisma/schema.prisma](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/prisma/schema.prisma): Added `googleId String? @unique` and `appleId String? @unique` to `User`.
- [src/services/socialAuth.service.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/src/services/socialAuth.service.ts): Added server-side Google ID token verification (`google-auth-library`, multi-audience support), Apple RS256 identity-token verification against Apple JWKS (`https://appleid.apple.com/auth/keys`) + SHA-256 `nonce` validation, and `authenticateOrCreateSocialCustomer()` (creates/authenticates `CUSTOMER` only, links existing verified emails safely, blocks non-`CUSTOMER` roles with `403`, blocks account takeover with `409`, prevents duplicates via `googleId`/`appleId`).
- [src/controllers/auth.controller.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/src/controllers/auth.controller.ts) & [src/routes/auth.routes.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/src/routes/auth.routes.ts): Wired `POST /api/auth/google` and `POST /api/auth/apple`.
- [tests/social_auth.test.ts](file:///Users/sujithd.n/Desktop/zisti-food-backend-dev/tests/social_auth.test.ts): Isolated PostgreSQL 18 tests for Google & Apple verification, RS256/nonce checks, linking, duplicates, takeover (`409`), and role enforcement (`403`).

### Customer App (`apps/customer-app`)
- [package.json](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/package.json): Installed Expo SDK 58 compatible `expo-auth-session`, `expo-web-browser`, `expo-crypto`, `expo-apple-authentication`.
- [app.json](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app.json): Added `ios.usesAppleSignIn: true` and `expo-apple-authentication` + `expo-web-browser` plugins (preserved `com.zisti.customer`, `versionCode: 4`, EAS projectId).
- [services/socialAuthService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/socialAuthService.ts): Platform-aware Google/Apple OAuth config, cryptographic SHA-256 nonce generation, native iOS Apple Sign-In (`AppleAuthentication.signInAsync`), and secure Android Apple web OAuth (`WebBrowser.openAuthSessionAsync`).
- [services/authService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/authService.ts): Added `loginWithGoogle()`, `loginWithApple()`, and preserved `role` in `normalizeAuthSessionPayload()`.
- [store/authStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/store/authStore.ts) & [utils/authValidation.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/utils/authValidation.ts): Added `loginWithGoogle()` and `loginWithApple()` with secure `expo-secure-store` persistence, logout cleanup, and defense-in-depth `CUSTOMER`-only role check.
- [app/(auth)/login.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/(auth)/login.tsx): Wired `Google.useIdTokenAuthRequest` + native/web Apple Sign-In, loading spinners, cancellation handling, and graceful unconfigured-provider alerts without pretending login succeeded.

---

## 2. Separate Test Results (`PASS` / `FAIL` / `BLOCKED`)

### A. Google Sign-In (`apps/customer-app` + Backend)
| Area | Status | Evidence |
|---|---|---|
| Backend token validation, new `CUSTOMER`, repeat login (no duplicate), existing `CUSTOMER` linking, takeover (`409`), non-`CUSTOMER` block (`403`), invalid JWT (`401`), unconfigured (`500`) | `PASS` | `tests/social_auth.test.ts` on isolated PostgreSQL 18 (`vitest run`: 7/7 files, 31/31 tests passed) |
| Customer App `loginWithGoogle()`, `expo-secure-store` session persistence, `restoreSession()`, `logout()`, missing config detection | `PASS` | `run_customer_social_auth_tests.cjs` (`ALL CUSTOMER SOCIAL AUTH TESTS PASSED`), `tsc --noEmit` (`exit 0`), `expo export --platform android` (`exit 0`) |
| Live Google OAuth account picker & real Google ID token sign-in | `BLOCKED` | Google Cloud OAuth Client IDs (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, backend `GOOGLE_CLIENT_ID`) are not provisioned in this workspace |

### B. Apple Sign-In (`apps/customer-app` + Backend)
| Area | Status | Evidence |
|---|---|---|
| Backend RS256 cryptographic JWKS signature verification, SHA-256 `nonce` verification, new `CUSTOMER`, repeat login without email, takeover (`409`), `RIDER`/`PARTNER` block (`403`), forged key (`401`) | `PASS` | `tests/social_auth.test.ts` on isolated PostgreSQL 18 (`vitest run`: 7/7 files, 31/31 tests passed) |
| Customer App native iOS & Android web cancellation handling (`ERR_REQUEST_CANCELED`, `cancel`), `loginWithApple()`, `CUSTOMER`-only role guard, `401` handling | `PASS` | `run_customer_social_auth_tests.cjs` (`ALL CUSTOMER SOCIAL AUTH TESTS PASSED`), `tsc --noEmit` (`exit 0`), `expo config --type public` (`exit 0`) |
| Live native iOS Apple Sign-In & Android Apple web OAuth redirect | `BLOCKED` | Apple Developer Service ID / redirect URI (`EXPO_PUBLIC_APPLE_SERVICE_ID`, `EXPO_PUBLIC_APPLE_REDIRECT_URI`, backend `APPLE_CLIENT_IDS`) are not provisioned, and 0 iOS Simulators / physical iOS devices are available locally |

### C. Regression Checks (`PASS`)
- **Backend `tsc --noEmit` & `prisma validate`:** `PASS`
- **All 17 Existing Mobile Regression Suites (Customer, Restaurant, Delivery):** `PASS` (`17/17`, `0` failed; email/password login preserved)

---

## 3. Exact Configuration Instructions to Enable Live Google & Apple Sign-In

1. **Google Cloud Console:**
   - Create OAuth 2.0 Client IDs for **Web**, **Android** (`com.zisti.customer` + SHA-1 from your Play Console / EAS keystore), and **iOS** (`com.zisti.customer`).
   - Set in `apps/customer-app` EAS/local env:
     - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>`
     - `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<android-client-id>`
     - `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios-client-id>`
   - Set on backend `.env`:
     - `GOOGLE_CLIENT_ID=<web-client-id>,<android-client-id>,<ios-client-id>`
2. **Apple Developer Portal:**
   - Enable **Sign in with Apple** capability on App ID `com.zisti.customer` (iOS native).
   - For Android web flow, create an Apple **Services ID** (e.g., `in.zisti.customer.web`) and register your HTTPS return URL (e.g., `https://app.zisti.in/auth/apple/callback` redirecting to `zisti://`).
   - Set in `apps/customer-app` EAS/local env:
     - `EXPO_PUBLIC_APPLE_SERVICE_ID=<apple-service-id>`
     - `EXPO_PUBLIC_APPLE_REDIRECT_URI=<registered-https-callback-url>`
   - Set on backend `.env`:
     - `APPLE_CLIENT_IDS=com.zisti.customer,<apple-service-id>`
3. **Database Migration (After Owner Approval):**
   - Apply the Prisma migration adding `User.googleId` and `User.appleId` (`@unique`) to the backend database before enabling live social login.
