# ZISTI PHASE 5A — DELIVERY PARTNER APP CLOUD INTEGRATION AUDIT

**Date:** 2026-12-23  
**Mode:** Read-Only Inspection (no source, backend, DB, `.env`, or VPS changes)  
**Target Application:** `apps/delivery-app`  
**Cloud Backend Source of Truth:** `/root/zisti-app/backend` (`pm2: zisti-backend`)

---

## 1. Screen-by-Screen Audit

| Screen / Route | Current Implementation | Cloud Backend Match | Status |
|---|---|---|---|
| **Welcome** (`app/index.tsx`) | Login, Register, and `Continue as Guest (DEV) →` gated by `{__DEV__ ? ... : null}`. | N/A | **Guest properly gated to `__DEV__`** |
| **Login & OTP** (`(auth)/login.tsx`, `otp.tsx`) | Calls `/partner/auth/otp/send` & `/partner/auth/otp/verify` via `partnerAuthService.ts`. | Cloud uses `POST /api/auth/login` (password) & `POST /api/auth/verify-otp` (`"123456"` stub, no `/otp/send`). | **Endpoint mismatch** |
| **Register & Recovery** (`(auth)/register.tsx`, `recovery.tsx`) | Calls `/partner/auth/register`. | Cloud uses `POST /api/auth/register` or `POST /api/partners/apply`. | **Endpoint mismatch** |
| **Onboarding & KYC** (`(auth)/onboarding.tsx`, `approval-status.tsx`) | 8-step KYC & document picker calling `/partner/onboarding*` (`onboardingService.ts`). | Cloud only has `POST /api/partners/apply`; no KYC doc upload or draft recovery endpoints. | **Missing on cloud** |
| **Home Dashboard** (`(tabs)/index.tsx`) | Online/offline toggle (`PUT /partner/availability`), active delivery, offers, today's earnings. | Cloud exposes `GET /api/riders/me`, `PATCH /api/riders/status`, `GET /api/riders/orders`. | **Endpoint & method mismatch** |
| **Offer Modal** (`app/offer.tsx`) | Calls `POST /deliveries/offers/:id/{accept,reject}` (`deliveryDispatchService.ts`). | Cloud exposes `POST /api/riders/orders/:id/{accept,reject}`. | **Endpoint mismatch** |
| **Navigation & Complete** (`app/navigation.tsx`, `app/complete.tsx`) | Calls `POST /deliveries/:id/stage` & `complete` (`deliveryStore.ts`). | Cloud exposes `PATCH /api/riders/orders/:id/pickup` (`pickupOtp`) & `PATCH /api/riders/orders/:id/complete` (`deliveryOtp`). | **Endpoint & payload mismatch** |
| **Orders History** (`(tabs)/orders.tsx`) | Calls `GET /deliveries/history`. | No dedicated `/api/riders/orders/history` on cloud (uses `GET /api/riders/orders` if filtered/returned). | **Partial / Missing** |
| **Earnings** (`(tabs)/earnings.tsx`) | Calls `/earnings/summary` & `/earnings` (`partnerEarningsService.ts`). | **None** on cloud `/root/zisti-app/backend`. | **Missing on cloud** |
| **SOS & Support** (`app/sos.tsx`, `app/support.tsx`) | Calls `/partner/support/*` (`partnerSupportService.ts`). | **None** on cloud `/root/zisti-app/backend`. | **Missing on cloud** |
| **Profile** (`(tabs)/profile.tsx`) | Reads `partnerAuthStore` + `onboardingService`. | Cloud exposes `GET /api/auth/me` and `GET /api/riders/me`. | **Endpoint mismatch** |

---

## 2. Existing Services & Stores

- [partnerAuthService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerAuthService.ts) & [partnerSessionStorage.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerSessionStorage.ts): `expo-secure-store` persistence (`zisti_partner_auth_session_v1`), targeting `/partner/auth/*`.
- [onboardingService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/onboardingService.ts): Targets `/partner/onboarding*`.
- [deliveryDispatchService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/deliveryDispatchService.ts): Targets `/partner/availability`, `/deliveries/offers*`, `/deliveries/:id/stage`, `/deliveries/:id/location`, `/deliveries/history`.
- [backgroundLocationService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/backgroundLocationService.ts): `expo-location` + `expo-task-manager` (`ZISTI_DELIVERY_BACKGROUND_LOCATION`), 15s / 25m throttle, uploads to `deliveryDispatchService.uploadLocation`.
- [partnerEarningsService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerEarningsService.ts), [partnerSupportService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/partnerSupportService.ts), [pushNotificationService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/pushNotificationService.ts), [apiClient.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/services/apiClient.ts).
- Stores: [partnerAuthStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/store/partnerAuthStore.ts) and [deliveryStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/delivery-app/store/deliveryStore.ts).

---

## 3. Mock Data & Guest/Demo Authentication Audit

- **Production Guest/Demo Auth Audit:**
  - `app/index.tsx` (lines 22, 77–90): `Continue as Guest (DEV) →` and redirect bypass are gated behind `__DEV__`.
  - `store/partnerAuthStore.ts` (line 66): `loginAsGuest()` returns immediately if `!__DEV__`.
  - `app/(tabs)/_layout.tsx` (line 14): Tab gate requires `(isAuthenticated || (__DEV__ && isGuest)) && partner && canPartnerGoOnDuty(partner.accountStatus)`.
- **Mock Fixtures:** `DEV_PREVIEW` / `MOCK_DELIVERY_PARTNER` / `MOCK_ACTIVE_ORDER` were previously cleaned up in Task 06R; production builds start unauthenticated (`partner: null`, `activeDelivery: null`).

---

## 4. Authentication, Registration & KYC Gaps

1. **Auth Route Mismatch:** Mobile calls `/partner/auth/otp/send`, `/partner/auth/otp/verify`, `/partner/auth/register`, `/partner/auth/refresh`, `/partner/auth/logout`. Cloud exposes `POST /api/auth/login` (password-based returning `{ token, user }`), `POST /api/auth/register`, `GET /api/auth/me`, and `POST /api/partners/apply` (`type: 'RIDER'`).
2. **Role Requirement:** Cloud uses role `'RIDER'` on `/api/riders/*` endpoints; mobile must validate `user.role === 'RIDER'` and adapt `{ token, user }` cleanly.
3. **KYC & Document Upload:** Cloud has no `/partner/onboarding*` or document upload endpoints — only basic `POST /api/partners/apply`.

---

## 5. Confirmed Cloud Endpoint Mapping (`/root/zisti-app/backend`)

| Feature | Cloud Endpoint | Auth / Role | Current Mobile Call |
|---|---|---|---|
| **Login** | `POST /api/auth/login` | Public | `POST /partner/auth/otp/verify` |
| **Register** | `POST /api/auth/register` | Public | `POST /partner/auth/register` |
| **Session Check** | `GET /api/auth/me` | Bearer JWT | `GET /partner/auth/session` |
| **Rider Application** | `POST /api/partners/apply` | Public | `POST /partner/onboarding/submit` |
| **Rider Profile** | `GET /api/riders/me` | `RIDER` | `GET /partner/availability` |
| **Online / Offline** | `PATCH /api/riders/status` | `RIDER` | `PUT /partner/availability` |
| **Rider GPS** | `PATCH /api/riders/location` | `RIDER` | `POST /deliveries/:id/location` |
| **Assigned / Available Orders** | `GET /api/riders/orders` | `RIDER` | `GET /deliveries/offers` & `/active` |
| **Accept Order** | `POST /api/riders/orders/:id/accept` | `RIDER` | `POST /deliveries/offers/:id/accept` |
| **Reject Order** | `POST /api/riders/orders/:id/reject` | `RIDER` | `POST /deliveries/offers/:id/reject` |
| **Pickup Order** | `PATCH /api/riders/orders/:id/pickup` | `RIDER` | `POST /deliveries/:id/stage` |
| **Complete Order** | `PATCH /api/riders/orders/:id/complete` | `RIDER` | `POST /deliveries/:id/stage` |

---

## 6. Order Lifecycle, GPS & Socket.IO Findings

- **Order Lifecycle:** Cloud supports `accept`, `reject`, `pickup` (with `pickupOtp`), and `complete` (with customer `deliveryOtp`) under `/api/riders/orders/:id/*`.
- **GPS & Socket.IO:**
  - `backgroundLocationService.ts` tracks foreground/background coordinates via `expo-location` + `expo-task-manager`, currently posting `POST /deliveries/:id/location` instead of cloud `PATCH /api/riders/location`.
  - Cloud backend `rider.controller.ts` does **not** currently broadcast live rider GPS coordinates to `customer_${userId}` via Socket.IO (confirmed in Phase 3A), and `apps/delivery-app` has no `socket.io-client` dependency.

---

## 7. Missing Backend Capabilities on Cloud

- **Earnings & Payouts:** No `/api/riders/earnings*` or `/api/riders/payouts*` endpoints on cloud.
- **KYC Documents:** No multi-step onboarding draft or document upload routes on cloud.
- **Push Notifications, SOS & Support:** No rider push token registration, SOS emergency, or support ticket endpoints on cloud.
- **OTP SMS Delivery:** No `/partner/auth/otp/send` or SMS provider on cloud (Phase 2B deferred).

---

## 8. Integration Roadmap (Phase 5B)

1. **Phase 5B.1 — Rider Auth, Application & Profile:**
   - Align `partnerAuthService.ts` & `partnerAuthStore.ts` to `POST /api/auth/login` (`{ token, user }` adapter + `RIDER` role check), `GET /api/auth/me`, `POST /api/partners/apply`, and `GET /api/riders/me`.
2. **Phase 5B.2 — Rider Status, Orders, Lifecycle & GPS:**
   - Align `deliveryDispatchService.ts` & `backgroundLocationService.ts` to `PATCH /api/riders/status`, `PATCH /api/riders/location`, `GET /api/riders/orders`, `POST /api/riders/orders/:id/{accept,reject}`, and `PATCH /api/riders/orders/:id/{pickup,complete}`.
3. **Phase 5B.3 — Honest Unavailable States & Tests:**
   - Gate unsupported cloud features (earnings, payouts, KYC docs, push tokens, SOS/support) with clean unavailable/empty states without inventing endpoints or mock data, and add Phase 5B unit/integration tests.

---

## 9. Verification Results (Phase 5A)

- `npx tsc -p apps/delivery-app/tsconfig.json --noEmit`: **Passed** (0 errors).
- Existing Delivery App unit tests (`find apps/delivery-app -name "*.test.*" -o -name "*.spec.*"`): **0 test files found** in `apps/delivery-app`.
- Production guest/demo auth audit: **Passed** — `loginAsGuest()` and `Continue as Guest (DEV) →` are strictly gated behind `__DEV__` in `app/index.tsx`, `app/(tabs)/_layout.tsx`, and `store/partnerAuthStore.ts`.
