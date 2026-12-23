# Zisti Delivery Partner — Authentication Configuration Diagnosis

## 1. Exact Root Cause

The message:
> `"Partner authentication service is not configured yet. Please try again after backend deployment."`

is returned by `requestPartnerAuthApi` in `apps/delivery-app/services/partnerAuthService.ts` (lines 20–40) when `getPartnerAuthApiBaseUrl()` evaluates to an empty string `""`.

Three concrete configuration gaps caused this on the physical phone in Expo Go:

1. **Missing `apps/delivery-app/.env`:** No `.env` file exists in `apps/delivery-app/`, so `EXPO_PUBLIC_PARTNER_AUTH_API_URL` and `EXPO_PUBLIC_DELIVERY_API_URL` are both `undefined` in the Expo Go bundle.
2. **Env Var Mismatch Fixed:** `getPartnerAuthApiBaseUrl()` previously checked only `EXPO_PUBLIC_PARTNER_AUTH_API_URL` and did not fall back to `EXPO_PUBLIC_DELIVERY_API_URL`. Updated `getPartnerAuthApiBaseUrl()` to check `EXPO_PUBLIC_PARTNER_AUTH_API_URL || EXPO_PUBLIC_DELIVERY_API_URL || ''`.
3. **Backend Server Not Running (`http://192.168.1.18:4000/api/v1/health`):** Checking port `4000` returned `HEALTH_STATUS:000` (`apps/backend` is not currently started).

---

## 2. Backend Route & Environment Verification

- **Auth Routes Registered (`apps/backend/src/routes/index.ts`):**
  - `GET /api/v1/health`
  - `POST /api/v1/partner/auth/register`
  - `POST /api/v1/partner/auth/otp/send`
  - `POST /api/v1/partner/auth/otp/verify`
  - `POST /api/v1/partner/auth/refresh`
  - `POST /api/v1/partner/auth/logout`
  - `GET /api/v1/partner/auth/session`
- **Backend Startup Requirements (`apps/backend/src/config/env.ts`):**
  - `PORT=4000` (must bind/be reachable on LAN IP `192.168.1.18:4000`, not `127.0.0.1` only)
  - `CORS_ORIGINS` (must include `http://192.168.1.18:8082`)
  - `DATABASE_URL` (PostgreSQL with migrations `0001`–`0008` applied; otherwise partner registration fails with `503 SERVICE_UNAVAILABLE`)
  - `JWT_SECRET` (minimum 32 characters)
  - `PARTNER_BANK_ENCRYPTION_KEY` (32 bytes / 64 hex chars / >= 32 chars)
  - `SMS_PROVIDER` & `SMS_PROVIDER_API_KEY` (required for `/otp/send`; `/register` works without SMS)

---

## 3. Exact Configuration Steps for Physical Phone (Expo Go)

*(Do not use `localhost` or `127.0.0.1` on the phone — use your Mac's LAN IP `192.168.1.18` on the same Wi-Fi network.)*

1. **Create `apps/delivery-app/.env`:**
   ```env
   EXPO_PUBLIC_DELIVERY_API_URL=http://192.168.1.18:4000/api/v1
   EXPO_PUBLIC_PARTNER_AUTH_API_URL=http://192.168.1.18:4000/api/v1
   EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL=http://192.168.1.18:4000/api/v1
   ```
2. **Start `apps/backend` (after configuring `apps/backend/.env` and running `npm run migrate`):**
   ```bash
   cd apps/backend && npm run dev
   ```
3. **Verify Health Endpoint from Mac / Phone Browser:**
   - `http://192.168.1.18:4000/api/v1/health` → should return HTTP `200` `{ "success": true, "status": "ok", ... }`.
4. **Restart Expo Go Dev Server with `--clear` so `EXPO_PUBLIC_*` variables are bundled:**
   ```bash
   cd apps/delivery-app && npx expo start --host lan --port 8082 --clear
   ```
