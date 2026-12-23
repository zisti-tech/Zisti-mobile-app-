# Zisti Task 06A — Delivery Partner Backend Inspection & Alignment Report

> **Scope:** Strictly read-only inspection of `apps/delivery-app`, `apps/backend`, and `packages/mock-backend` to plan the **Zisti Delivery Partner Backend only**.

---

## 1. Existing Architecture Overview

- **Mobile Client (`apps/delivery-app`):** Expo SDK 58 / React Native 0.88.1 app using Expo Router, Zustand stores (`partnerAuthStore.ts`, `deliveryStore.ts`), `expo-secure-store` for session persistence, and `expo-location` + `react-native-maps` for foreground GPS and mapping.
- **Production Backend Foundation (`apps/backend`):** Express 4.21 + TypeScript 5.7 + PostgreSQL (`pg` 8.13) + `zod` 3.24 + `helmet` + `cors` + `dotenv`. Currently contains only the core foundation (`healthRoutes`, `env.ts`, `migrator.ts`, `errorHandler.ts`, `0001_initial_migrations_table.sql`, and `foundation.test.mjs`).
- **Legacy Mock Backend (`packages/mock-backend`):** Local Node HTTP + JSON/mock server serving Customer/Restaurant/legacy mock flows (e.g., hardcoded `activeOrder` with `otp: '4821'`). Excluded from production use and left untouched.

---

## 2. Files Inspected

- **`apps/delivery-app`:**
  - `services/partnerAuthService.ts`, `services/partnerSessionStorage.ts`, `services/onboardingService.ts`
  - `store/partnerAuthStore.ts`, `store/deliveryStore.ts`
  - `utils/partnerAuthValidation.ts`, `utils/onboardingValidation.ts`, `utils/ordersListHelpers.ts`, `utils/earningsHelpers.ts`, `utils/profileHelpers.ts`
  - `app/(tabs)/index.tsx`, `app/(tabs)/orders.tsx`, `app/(tabs)/earnings.tsx`, `app/(tabs)/profile.tsx`
  - `app/offer.tsx`, `app/navigation.tsx`, `app/complete.tsx`, `app/_layout.tsx`
- **`apps/backend`:**
  - `package.json`, `src/app.ts`, `src/config/env.ts`, `src/routes/index.ts`, `src/routes/healthRoutes.ts`
  - `src/database/migrator.ts`, `src/middleware/errorHandler.ts`, `test/foundation.test.mjs`
- **`packages/mock-backend`:**
  - `src/index.js`

---

## 3. Frontend-to-Backend Requirement Matrix

| Operation | Frontend File | Service / Store Function | Expected Request Fields | Expected Response Fields | Auth | Current Status | Missing Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Partner Registration | `app/(auth)/register.tsx`, `services/partnerAuthService.ts` | `partnerAuthStore.register()` -> `partnerAuthService.registerPartner()` | `name`, `phone`, `email?` | `partner?`, `message?` | Public | Client validation + API call ready; fails closed (`SERVICE_UNAVAILABLE`) | `POST /api/v1/partner/auth/register` |
| Send / Verify OTP | `app/(auth)/login.tsx`, `otp.tsx`, `services/partnerAuthService.ts` | `sendOtp()`, `verifyOtp()` | `phone`; `phone`, `otp` | `expiresInSeconds`; `accessToken`, `refreshToken?`, `expiresAt?`, `partner` | Public | Cooldown/expiry/attempts client-guarded; fails closed | `POST /api/v1/partner/auth/otp/send`, `/otp/verify` |
| Account Recovery & Me & Logout | `app/(auth)/recovery.tsx`, `approval-status.tsx`, `profile.tsx` | `requestRecovery()`, `refreshAccountStatus()`, `logout()` | `identifier`; Bearer token | `partner`; `message` | Public / Bearer JWT | SecureStore persistence implemented; remote calls fail closed | `/recovery`, `/me`, `/logout` |
| Onboarding Draft, Docs, Submit, Status, Resubmit | `app/(auth)/onboarding.tsx`, `services/onboardingService.ts` | `saveOnboardingDetails()`, `uploadPartnerDocument()`, `submitOnboarding()`, `fetchOnboardingStatus()`, `resubmitCorrectedDocuments()` | Personal, vehicle, DL, bank, `FormData(slot, file)` | `documentId`, `status`, `accountStatus`, `reasons[]` | Bearer JWT | Full UI & validation implemented; returns `ENDPOINT_NOT_CONFIGURED` | `/api/v1/partner/onboarding/*` + private storage + admin review |
| Online / Offline Availability | `app/(tabs)/index.tsx`, `store/deliveryStore.ts` | `toggleDuty()` | `isOnline` | `isOnline`, `updatedAt` | `APPROVED` Partner | Local state toggle only (blocked in prod unless `APPROVED`) | `GET/PATCH /api/v1/partner/availability` |
| Delivery Offers | `app/offer.tsx`, `store/deliveryStore.ts` | `acceptOffer()`, `declineOffer()` | `offerId` | Assignment details | `APPROVED` Partner | UI & expiry countdown ready; `__DEV__` mock only | `GET /deliveries/offers/pending`, `POST .../accept`, `.../decline` |
| Active Delivery & Stage Updates | `app/navigation.tsx`, `store/deliveryStore.ts` | N/A (store lacks remote stage API call) | `orderId`, `status` | Updated assignment | Assigned Partner | UI & stage labels ready; no remote stage service yet | `GET /deliveries/active`, `POST /deliveries/:orderId/stage` |
| Live GPS Updates | `app/navigation.tsx` | `expo-location` `watchPositionAsync` | `orderId`, `latitude`, `longitude`, `accuracyMeters`, `recordedAt` | `accepted`, `recordedAt` | `APPROVED` Partner | Foreground GPS works locally; no upload service | `POST /api/v1/deliveries/location` |
| Delivery OTP Verification | `app/complete.tsx`, `store/deliveryStore.ts` | `completeDelivery(enteredOtp)` | `otp` (calls `/deliveries/:orderId/complete`) | `verified`, `message?` | Assigned Partner | Fails closed (`BACKEND_UNAVAILABLE`) in `!__DEV__` | `POST /api/v1/deliveries/verify-otp` (and alias) |
| Orders History | `app/(tabs)/orders.tsx`, `utils/ordersListHelpers.ts` | `useDeliveryStore` (`activeDelivery`, `earningsHistory`) | `period?`, pagination | `active`, `completed[]`, `cancelled[]` | Bearer JWT | UI & deduplication ready; empty in `!__DEV__` | `GET /api/v1/deliveries/history` |
| Earnings & Payouts & Bank | `app/(tabs)/earnings.tsx`, `utils/earningsHelpers.ts` | `buildEarningsViewModel()` | `period=TODAY\|WEEK\|MONTH` | `RemoteEarningsPayload`, `PayoutSummary`, masked bank | Bearer JWT | Honest `UNAVAILABLE` UI ready; no API client yet | `GET /api/v1/earnings`, `GET /api/v1/payouts` |
| Profile, SOS, Support, Insurance | `app/(tabs)/profile.tsx`, `utils/profileHelpers.ts` | `buildProfileViewModel()` | SOS coords/note, ticket body | Profile/docs/bank, `incidentId`, policy | Bearer JWT | Honest unavailable alerts & SOS confirmation ready | `GET/PATCH /partner/profile`, `/partner/support/*` |

---

## 4. Backend Foundation Assessment (`apps/backend`)

- **Implemented:**
  - `src/app.ts`: Express app with `helmet`, `cors`, `express.json({ limit: '1mb' })`, `requestLogger`, `/health`, `/api/v1`, `notFoundHandler`, `createErrorHandler`.
  - `src/config/env.ts`: `zod`-validated env including `DATABASE_URL`, `JWT_SECRET` (>=32 chars in prod), `SMS_PROVIDER*`, and `PRIVATE_STORAGE_*`.
  - `src/database/pool.ts` & `migrator.ts`: PostgreSQL pool and transactional SQL migration runner (`0001_initial_migrations_table.sql`).
  - `test/foundation.test.mjs`: Automated tests for env validation and health endpoints.
- **Missing Modules:** All Delivery Partner business modules (`auth`, `profile`, `onboarding`, `availability`, `deliveries`, `location`, `verify-otp`, `earnings`, `payouts`, `support`, JWT auth middleware, admin RBAC middleware, and SMS/storage adapters).

---

## 5. Risks, Contract Mismatches & Dependencies

1. **Error Payload Shape Mismatch:** `apps/backend/src/middleware/errorHandler.ts` returns `{ success: false, error: { code, message } }`, whereas `partnerAuthService.ts` currently reads top-level `data.error` (as string), `data.code`, and `data.message`. When backend integration begins, `partnerAuthService.ts` / `onboardingService.ts` should unwrap nested `data.error.code` and `data.error.message` (or backend should align cleanly).
2. **Delivery Completion Path Alignment:** `deliveryStore.ts` calls `POST /deliveries/:orderId/complete`, while the proposed contract defines `POST /api/v1/deliveries/verify-otp` (supporting an alias or updating `deliveryStore.ts` during integration prevents mismatch).
3. **External Cloud Integration Pending:** Customer/Restaurant cloud webhook URLs, auth secrets, and order payload formats are pending external specification.

---

## 6. Recommended Implementation Sequence

1. **Task 06B — Database Schema & Migrations:** Add PostgreSQL migrations (`partners`, `partner_sessions`, `partner_vehicles`, `partner_documents`, `delivery_assignments`, `delivery_location_history`, `delivery_events`, `delivery_otp_attempts`, `partner_earnings`, `partner_payouts`).
2. **Task 06C — Partner Auth & Session Module:** Implement `/api/v1/partner/auth/*`, JWT middleware, OTP provider interface, and rate limiting.
3. **Task 06D — Onboarding, KYC & Admin Approval:** Implement `/api/v1/partner/onboarding/*`, private file upload adapter, and admin review endpoints.
4. **Task 06E — Availability, Dispatch, GPS & Delivery OTP:** Implement `/api/v1/partner/availability`, `/api/v1/deliveries/*`, `/api/v1/deliveries/location`, and `/api/v1/deliveries/verify-otp`.
5. **Task 06F — Earnings, Payouts, Profile & Support:** Implement `/api/v1/partner/profile`, `/api/v1/earnings`, `/api/v1/payouts`, and `/api/v1/partner/support/*`.
6. **Task 06G — Frontend Wiring & Customer/Restaurant Webhook Adapter:** Wire `apps/delivery-app` env URLs and connect the external Customer/Restaurant cloud webhook adapter once specs are provided.
