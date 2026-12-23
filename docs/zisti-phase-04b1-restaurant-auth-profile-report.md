# ZISTI PHASE 4B.1 — RESTAURANT AUTHENTICATION & PROFILE INTEGRATION REPORT

**Date:** 2026-12-23  
**Scope:** `apps/restaurant-app` only (no backend, DB, `.env`, Customer App, or Delivery App modifications)  
**Reference:** `docs/zisti-phase-04a-restaurant-integration-audit.md`

---

## 1. Files Changed

### Created
- [restaurantProfileService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/services/restaurantProfileService.ts) — `fetchMyRestaurant`, `updateMyRestaurant`, and `mapCloudRestaurantToPartnerProfile` for `GET/PATCH /api/restaurants/my-restaurant`.
- [run_restaurant_4b1_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_restaurant_4b1_tests.cjs) — Phase 4B.1 automated tests covering auth adapter, role validation, SecureStore persistence/expiry, `/partners/apply`, approval status, `my-restaurant` profile, and protected layout gating.

### Modified
- [restaurantAuthService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/services/restaurantAuthService.ts) — Aligned endpoints to `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/partners/apply`, and `GET /api/restaurants/my-restaurant`; added `adaptCloudAuthResponse` (`{ token, user }` → `{ accessToken, partner }`) and strict `PARTNER` role enforcement.
- [restaurantStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/store/restaurantStore.ts) — Replaced production `MOCK_RESTAURANT_PARTNER` default with `EMPTY_PARTNER_PROFILE` (mock retained only under `__DEV__ && !getRestaurantAuthApiBaseUrl()`), wired session validation via `GET /auth/me`, live approval status check, duplicate-submission guard on registration, and `loadMyRestaurantProfile` / `saveMyRestaurantProfile`.
- [settings.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/app/settings.tsx) — Wired `loadMyRestaurantProfile()` on mount with loading/error/retry state, and wired `handleSaveProfile` to `saveMyRestaurantProfile()`.

---

## 2. Endpoints Integrated

| Feature | Method & Cloud Path | Mobile Caller | Auth |
|---|---|---|---|
| Partner Login | `POST /api/auth/login` | `restaurantAuthService.login` | Public |
| Owner Sign Up | `POST /api/auth/register` | `restaurantAuthService.registerOwner` | Public |
| Session Check | `GET /api/auth/me` | `restaurantAuthService.fetchMe` | Bearer JWT |
| Partner Application | `POST /api/partners/apply` | `restaurantAuthService.submitRegistration` | Public / Optional JWT |
| Approval Status | `GET /api/restaurants/my-restaurant` | `restaurantAuthService.fetchRegistrationStatus` | Bearer JWT (`PARTNER`) |
| Restaurant Profile | `GET /api/restaurants/my-restaurant` | `restaurantProfileService.fetchMyRestaurant` | Bearer JWT (`PARTNER`) |
| Update Profile | `PATCH /api/restaurants/my-restaurant` | `restaurantProfileService.updateMyRestaurant` | Bearer JWT (`PARTNER`) |

---

## 3. Authentication Implementation

- `adaptCloudAuthResponse()` maps cloud `{ token, user }` into `{ accessToken, emailVerified, registrationStatus, partner }`.
- Rejects non-`PARTNER` roles (`CUSTOMER`, `RIDER`) with `UNAUTHORIZED` in both `adaptCloudAuthResponse()` and `fetchMe()`.
- Persists sessions in `expo-secure-store` via `restaurantSessionStorage.ts`, checking `expiresAt` on load and calling `GET /api/auth/me` on `restoreSession()` when an API URL is configured.
- Fails closed with `SERVICE_UNAVAILABLE` when `EXPO_PUBLIC_RESTAURANT_API_URL` / `EXPO_PUBLIC_API_URL` is missing, and never logs tokens or credentials.

---

## 4. Partner Registration & Approval Status

- `submitRegistration()` submits trimmed restaurant, owner, and address fields with `type: 'RESTAURANT'` to `POST /api/partners/apply`, guarded against duplicate in-flight submissions in `restaurantStore.ts`.
- `fetchRegistrationStatus()` checks `GET /api/restaurants/my-restaurant`: `200 OK` confirms `'APPROVED'` and hydrates `partner`; `404` maps to `'PENDING_REVIEW'`; `401`/`403` triggers `UNAUTHORIZED` sign-out.
- `app/(tabs)/_layout.tsx` continues to block unauthenticated, unverified, and non-`APPROVED` users from entering operational tabs.

---

## 5. Restaurant Profile Integration

- `restaurantProfileService.ts` maps cloud restaurant records (`id`, `name`, `ownerName`, `phone`, `email`, `area`/`address`, `city`, `cuisines`, `isOpen`, `prepTimeMins`, `openingHours`, `closingHours`, `image`) to `RestaurantPartnerProfile`.
- `settings.tsx` fetches the latest profile on mount and persists edits via `PATCH /api/restaurants/my-restaurant`.

---

## 6. Tests & Actual Results

All checks ran after the final edit:

| Check | Command | Result |
|---|---|---|
| Restaurant App TypeScript | `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile | `npx tsc --strict ... --outDir /tmp/zisti_4b1_check ...` | **Passed** (0 errors) |
| Phase 4B.1 integration tests | `node .../scratch/run_restaurant_4b1_tests.cjs` | **Passed** (all assertions passed) |

---

## 7. Remaining Limitations

- **Phase 2B Postponed:** Email verification, password reset, token refresh, and server-side logout endpoints remain unimplemented on the cloud backend and are intentionally deferred.
- **Pending/Rejected Applicant Status:** Cloud has no dedicated `GET /api/partners/my-application` endpoint for unapproved applicants; `404` from `my-restaurant` is treated as `PENDING_REVIEW`.
- **Operational Data (Orders, Menu, Payouts, Reviews):** Still mock-backed until **Phase 4B.2 / 4B.3**.
