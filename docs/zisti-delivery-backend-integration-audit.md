# Zisti Delivery Partner App — Cloud Backend Integration Audit

**Mobile App:** `apps/delivery-app`  
**Local Delivery Backend:** `apps/backend` (29/29 tests passing)  
**Cloud Backend Inspected:** `/root/zisti-app/backend` (`pm2: zisti-backend`, `dist/index.js`)  
**Mode:** Read-Only Inspection

---

## 1. Current Local State & Configuration
- **TypeScript (`npx tsc -p apps/delivery-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **Environment Configuration:** No `.env` file exists in `apps/delivery-app`; `EXPO_PUBLIC_DELIVERY_API_URL` is unset.
- **Architectural Split:** `apps/delivery-app` was built to talk to `apps/backend` (`/api/v1/partner/*`, `/api/v1/deliveries/*`, `/api/v1/earnings/*`), whereas the **cloud VPS backend** (`/root/zisti-app/backend`) exposes `/api/auth/*`, `/api/partners/apply`, and `/api/riders/*`.

---

## 2. Screen-to-Endpoint Integration Matrix

| Screen / Feature | Existing Implementation | Cloud Backend Endpoint (`/root/zisti-app/backend`) | Local `apps/backend` Endpoint | Contract Status | Missing / Mismatch | Recommended Change |
|---|---|---|---|---|---|---|
| **Guest Login** (`app/index.tsx`, `partnerAuthStore.ts`) | `loginAsGuest()` sets `accountStatus: 'APPROVED'` **without `__DEV__` guard** | N/A | N/A | **SECURITY BLOCKER** | Unguarded guest bypass allows entering `/(tabs)` in production! | **P0:** Gate `Continue as Guest →` / `loginAsGuest()` behind `__DEV__` or remove before release. |
| **Login & OTP** (`(auth)/login.tsx`, `otp.tsx`, `register.tsx`) | Calls `/partner/auth/otp/send`, `/partner/auth/otp/verify`, `/partner/auth/register` | `POST /api/auth/login`, `POST /api/auth/verify-otp` (`"123456"`), `POST /api/partners/apply` | `/api/v1/partner/auth/*` (Implemented) | **MISMATCH** | Cloud has no `/partner/auth/otp/send`, no SMS provider, and hardcoded `"123456"` OTP. | Either deploy `apps/backend` for riders + configure SMS, OR adapt cloud `/api/auth/*` + `/api/partners/apply` with real OTP. |
| **Onboarding & KYC** (`(auth)/onboarding.tsx`, `onboardingService.ts`) | Calls `/partner/onboarding*` + doc uploads | `POST /api/partners/apply` (basic application only) | `/api/v1/partner/onboarding*` (Implemented) | **MISMATCH** | Cloud backend lacks multi-step KYC draft recovery and private document upload endpoints. | Use `apps/backend` for rider KYC/onboarding or port KYC endpoints to cloud. |
| **Availability** (`(tabs)/index.tsx`, `deliveryStore.ts`) | Calls `GET/PUT /partner/availability` | `GET /api/riders/me`, `PATCH /api/riders/status` | `/api/v1/partner/availability` | **MISMATCH** | Different URL paths & HTTP methods (`PUT` vs `PATCH`). | Align adapter or route target depending on chosen backend topology. |
| **Offers & Dispatch** (`app/offer.tsx`, `navigation.tsx`, `complete.tsx`) | Calls `/deliveries/offers*`, `/deliveries/:id/status`, `/deliveries/:id/complete` | `GET /api/riders/orders`, `POST /api/riders/orders/:id/accept`, `POST /api/riders/orders/:id/reject`, `PATCH /api/riders/orders/:id/pickup`, `PATCH /api/riders/orders/:id/complete` | `/api/v1/deliveries/*` | **MISMATCH** | Cloud uses `pickupOtp` on `/pickup` and `deliveryOtp` on `/complete` under `/api/riders/orders/:id/*`. | Align endpoint paths/payloads or bridge `apps/backend` with cloud orders. |
| **Background & Foreground GPS** (`backgroundLocationService.ts`) | `expo-location` + `expo-task-manager` posting to `/deliveries/:id/location` | `PATCH /api/riders/location` | `/api/v1/deliveries/:id/location` | **MISMATCH** | Endpoint path & method differ (`POST` vs `PATCH /api/riders/location`). | Align GPS upload endpoint to target backend. |
| **History, Earnings, Push & SOS/Support** (`orders.tsx`, `earnings.tsx`, `sos.tsx`, `support.tsx`) | Calls `/deliveries/history`, `/earnings/*`, `/partner/notifications/token`, `/partner/support/*` | **None** on cloud `/root/zisti-app/backend` | Implemented in `apps/backend` | **MISSING ON CLOUD** | Cloud backend has no rider earnings, payouts, push token, or SOS/support ticket endpoints. | Keep `apps/backend` as the Delivery Partner backend (and sync dispatch with cloud) OR port these modules to cloud. |

---

## 3. Critical Blockers for Delivery Partner App
1. **P0 Security Blocker — Unguarded `loginAsGuest()`:** `app/index.tsx` and `partnerAuthStore.ts` allow unauthenticated users to enter `/(tabs)` with `accountStatus: 'APPROVED'` in production builds.
2. **Backend Topology Decision Required:** `apps/delivery-app` matches `apps/backend` (`/api/v1/*`) 100%, while `/root/zisti-app/backend` (`/api/riders/*`) only covers basic rider status, location, and order accept/reject/pickup/complete—missing KYC docs, earnings, payouts, push tokens, and SOS/support.
3. **Unconfigured `EXPO_PUBLIC_DELIVERY_API_URL`:** Required in `apps/delivery-app` to connect to either `apps/backend` or cloud.
