# Zisti Restaurant App — Task 08 (Authentication, Sign Up & Restaurant Registration) Report

## 1. Existing Backend Endpoint Audit
- Inspected `apps/restaurant-app`, `@zisti/shared`, and `apps/customer-app/services/authService.ts` (read-only).
- **Finding:** `apps/restaurant-app` previously had no `services/` HTTP client and no `.env` / `EXPO_PUBLIC_RESTAURANT_API_URL` configured. In this monorepo, `apps/backend` serves only the Delivery Partner app; the hosted Restaurant backend is external.
- **Endpoint Mapping (`services/restaurantAuthService.ts`):**
  - Login: `POST /restaurant/auth/login`
  - Owner Registration: `POST /restaurant/auth/register`
  - Email Verification: `POST /restaurant/auth/email/verify` & `POST /restaurant/auth/email/resend`
  - Forgot Password: `POST /restaurant/auth/password/forgot`
  - Reset Password: `POST /restaurant/auth/password/reset`
  - Session Refresh: `POST /restaurant/auth/session/refresh`
  - Logout: `POST /restaurant/auth/logout`
  - Restaurant Registration & Status: `POST /restaurant/registration` & `GET /restaurant/registration/status`
- **Fail-Closed Behavior:** When `EXPO_PUBLIC_RESTAURANT_API_URL` is unset, all auth/registration calls fail closed with `SERVICE_UNAVAILABLE` and never simulate success or email delivery.

## 2. Screens Implemented
1. `apps/restaurant-app/app/login.tsx` — Premium Login (removed `RST123` prefill, added email/phone input, password show/hide toggle, Forgot Password & Sign Up links, validation, loading & API error states).
2. `apps/restaurant-app/app/signup.tsx` — Owner Sign Up (`ownerName`, `email`, `phone`, `password`, `confirmPassword`, password rules, terms checkbox, duplicate account handling).
3. `apps/restaurant-app/app/restaurant-registration.tsx` — 4-step Restaurant Registration (Restaurant Info, Owner Details, Location with 6-digit PIN, Review & Submit, progress bar, validation).
4. `apps/restaurant-app/app/forgot-password.tsx` — Email recovery request with neutral confirmation message and retryable error state.
5. `apps/restaurant-app/app/reset-password.tsx` — Deep-link (`?token=...`) or manual token reset + new/confirm password + redirect to `/login`.
6. `apps/restaurant-app/app/email-verification.tsx` — Verification pending screen, 30s resend cooldown, token/link verification, and verified transition.
7. `apps/restaurant-app/app/registration-status.tsx` — `NOT_SUBMITTED`, `PENDING_REVIEW`, `APPROVED`, and `REJECTED` states with pull-to-refresh and resubmit flow.

## 3. Authentication Flow
- App starts unauthenticated (`isAuthenticated: false`) in `store/restaurantStore.ts`.
- `app/_layout.tsx` calls `restoreSession()` on mount to validate any stored `expo-secure-store` session and reject expired/malformed sessions.
- `app/(tabs)/_layout.tsx` enforces authentication (`!isAuthenticated` → `/login`), email verification (`!emailVerified` → `/email-verification`), and approval (`registrationStatus !== 'APPROVED'` → `/registration-status`).

## 4. Registration Flow
- Owner creates account (`signup.tsx`) → verifies email (`email-verification.tsx`) → completes 4-step restaurant registration (`restaurant-registration.tsx`) → tracks approval (`registration-status.tsx`).

## 5. Forgot-Password Email Flow
- `forgot-password.tsx` calls `POST /restaurant/auth/password/forgot` via `requestPasswordResetEmail`.
- On success, displays a neutral confirmation message and allows navigating to `reset-password.tsx` (which also accepts `?token=` deep links) to submit `POST /restaurant/auth/password/reset` and redirect to `/login`.

## 6. Security Implementation
- Removed `isAuthenticated: true` default and `RST123` demo credentials.
- Created `services/restaurantSessionStorage.ts` using `expo-secure-store` (`getItemAsync`, `setItemAsync`, `deleteItemAsync`), rejecting expired sessions (`isSessionExpired`) and clearing storage on logout (`logoutPartner`).
- No passwords or tokens are logged or stored in plaintext.

## 7. API Integration Status
- `services/restaurantAuthService.ts` is implemented and wired to `EXPO_PUBLIC_RESTAURANT_API_URL` with `8000ms` timeout and nested error envelope parsing.
- Live requests against the hosted Restaurant backend are **unverified** until `EXPO_PUBLIC_RESTAURANT_API_URL` is configured with the deployed Restaurant backend URL.

## 8. Tests & Actual Results
- `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit`: **passed (0 errors)**.
- `run_restaurant_task08_tests.cjs`: **passed** (validation helpers, fail-closed `SERVICE_UNAVAILABLE`, SecureStore session persistence & expiry rejection, mocked `409 DUPLICATE_ACCOUNT` & `200` login/logout, and route protection).
- `run_restaurant_task01_tests.cjs` through `run_restaurant_task07_tests.cjs`: **all passed**.
- Live backend & email delivery tests: **not executed** (requires `EXPO_PUBLIC_RESTAURANT_API_URL` pointing to a live Restaurant backend).

## 9. Missing Backend Requirements
- `EXPO_PUBLIC_RESTAURANT_API_URL` environment variable is not yet configured in `apps/restaurant-app`.
- Hosted Restaurant backend must expose the mapped `/restaurant/auth/*` and `/restaurant/registration*` endpoints (or adjust paths in `services/restaurantAuthService.ts` to match deployed routes).

## 10. Remaining Limitations
- Physical-device keyboard/deep-link testing and live end-to-end email delivery testing require configuring `EXPO_PUBLIC_RESTAURANT_API_URL` and testing on iOS/Android devices.
