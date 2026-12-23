# ZISTI PHASE 5B.1 — DELIVERY PARTNER AUTHENTICATION & REGISTRATION REPORT

**Date:** 2026-12-23  
**Scope:** `apps/delivery-app` only (no backend, DB, `.env`, Customer App, or Restaurant App modifications)  
**Reference:** `docs/zisti-phase-05a-delivery-integration-audit.md`

---

## 1. Files Created & Modified

### Created
- [run_delivery_5b1_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_delivery_5b1_tests.cjs) — Phase 5B.1 automated tests covering auth adapter, `RIDER` role enforcement, SecureStore persistence/expiry, `/auth/register`, `/partners/apply`, `/auth/me`, `/riders/me`, KYC limitations, guest `__DEV__` gating, and protected tab layout.

### Modified
- [partnerAuthService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerAuthService.ts) — Aligned endpoints to `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/partners/apply`, and `GET /api/riders/me`; added `adaptCloudRiderAuthResponse()` (`{ token, user }` → `{ accessToken, partner }`) and `mapCloudRiderAccountStatus()`.
- [partnerAuthStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/store/partnerAuthStore.ts) — Added `loginWithPassword()`, updated `register()` to call `/auth/register` + `/partners/apply` (`type: 'RIDER'`), added `submitRiderApplication()`, updated `restoreSession()` and `refreshAccountStatus()` to validate via `/auth/me` + `/riders/me`, and cleared invalid/unauthorized sessions safely.
- [onboardingService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/onboardingService.ts) — Restricted `getOnboardingApiBaseUrl()` to `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL` so unimplemented `/partner/onboarding/*` KYC upload routes fail cleanly with `ENDPOINT_NOT_CONFIGURED` instead of calling missing cloud paths.
- [login.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(auth)/login.tsx) — Updated to email/mobile + password login wired to `loginWithPassword()`.
- [register.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/app/(auth)/register.tsx) — Updated to full name, mobile, email, and password registration wired to `register()`.

---

## 2. Confirmed Endpoints

| Feature | Method & Cloud Path | Mobile Caller | Auth |
|---|---|---|---|
| Rider Login | `POST /api/auth/login` | `partnerAuthService.loginWithCredentials` | Public |
| Rider Register | `POST /api/auth/register` | `partnerAuthService.registerPartner` | Public |
| Rider Application | `POST /api/partners/apply` | `partnerAuthService.submitRiderApplication` | Public / Optional JWT |
| Session Check | `GET /api/auth/me` | `partnerAuthService.fetchAuthMe` | Bearer JWT |
| Rider Profile & Approval | `GET /api/riders/me` | `partnerAuthService.fetchRiderProfile` | Bearer JWT (`RIDER`) |

---

## 3. Login, Registration & Role Enforcement

- `adaptCloudRiderAuthResponse()` maps cloud `{ token, user }` to `{ accessToken, partner }` and rejects any non-`RIDER` role (`CUSTOMER`, `PARTNER`, etc.) with `UNAUTHORIZED`.
- `fetchAuthMe()` also enforces `user.role === 'RIDER'`.
- `register()` submits `{ name, phone, email, password, role: 'RIDER' }` to `POST /api/auth/register`, then submits `{ type: 'RIDER', name, ownerName, phone, email }` to `POST /api/partners/apply`, never fabricating approval.

---

## 4. Approval-State & Session Handling

- `fetchRiderProfile()` calls `GET /api/riders/me`:
  - `200 OK` maps the rider's server status (`APPROVED`, `UNDER_REVIEW`, `REJECTED`, `SUSPENDED`).
  - `404` maps to `'UNDER_REVIEW'` (never treats a missing rider profile as `'APPROVED'`).
  - `401` / `403` clears the stored session via `logout()`.
- `app/(tabs)/_layout.tsx` blocks unauthenticated, non-`__DEV__` guest, and non-`APPROVED` riders from accessing operational tabs.
- `logout()` clears local `expo-secure-store` without inventing a cloud logout endpoint.

---

## 5. KYC Limitations & Phase 2B Deferrals

- Cloud `/root/zisti-app/backend` does not provide KYC document upload or multi-step onboarding draft endpoints. `onboardingService.ts` fails closed (`ENDPOINT_NOT_CONFIGURED`) unless `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL` is configured, never fabricating upload success.
- SMS OTP sending/verification, email verification, password reset, and token refresh remain postponed until Phase 2B.

---

## 6. Guest-Access Security Results

- Verified `loginAsGuest()` in `partnerAuthStore.ts` (`if (!__DEV__) return;`), `Continue as Guest (DEV) →` in `app/index.tsx` (`{__DEV__ ? ... : null}`), and `app/(tabs)/_layout.tsx` (`!isAuthenticated && !(__DEV__ && isGuest)`). Guest access is impossible in production builds.

---

## 7. Actual Test Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Delivery App TypeScript | `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile | `npx tsc --strict ... --outDir /tmp/zisti_5b1_check ...` | **Passed** (0 errors) |
| Phase 5B.1 integration tests | `node .../scratch/run_delivery_5b1_tests.cjs` | **Passed** (all assertions passed) |

---

## 8. Remaining Blockers

- **Delivery Dispatch, Lifecycle & GPS:** Still targeting `/partner/availability` and `/deliveries/*` until **Phase 5B.2**.
- **Cloud KYC / Earnings / SOS / Push:** Missing on cloud `/root/zisti-app/backend`.
