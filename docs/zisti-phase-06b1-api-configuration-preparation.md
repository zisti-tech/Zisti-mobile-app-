# ZISTI PHASE 6B.1 — API CONFIGURATION PREPARATION

**Date:** 2026-12-23  
**Mode:** Inspection Only (no `.env`, `eas.json`, source, backend, or Nginx modifications)  
**Confirmed Cloud API Base URL:** `https://app.zisti.in/api`

---

## 1. Exact Environment Variable Names per App

| App | Primary Variable | Optional / Service-Specific Overrides | Resolution Behavior |
|---|---|---|---|
| **Customer App** (`apps/customer-app`) | `EXPO_PUBLIC_API_URL` | `EXPO_PUBLIC_AUTH_API_URL`, `EXPO_PUBLIC_ORDERS_API_URL`, `EXPO_PUBLIC_REALTIME_TRACKING_URL` | `getCustomerApiUrl()` (`utils/apiConfig.ts`) returns override if set, else `EXPO_PUBLIC_API_URL`. |
| **Restaurant App** (`apps/restaurant-app`) | `EXPO_PUBLIC_RESTAURANT_API_URL` or `EXPO_PUBLIC_API_URL` | None | `getRestaurantAuthApiBaseUrl()` (`services/restaurantAuthService.ts`) checks `EXPO_PUBLIC_RESTAURANT_API_URL` first, then `EXPO_PUBLIC_API_URL`. |
| **Delivery App** (`apps/delivery-app`) | `EXPO_PUBLIC_API_URL` | `EXPO_PUBLIC_DELIVERY_API_URL`, `EXPO_PUBLIC_PARTNER_AUTH_API_URL`, `EXPO_PUBLIC_PARTNER_ONBOARDING_API_URL` (unused on cloud) | `getDeliveryApiUrl()` (`utils/apiConfig.ts`) returns override if set, else `EXPO_PUBLIC_API_URL`. |

All three apps can target the same cloud backend (`https://app.zisti.in/api`) using `EXPO_PUBLIC_API_URL`.

---

## 2. Socket.IO Configuration & Path Findings

- **Current Mobile Behavior (`apps/customer-app/services/orderSocketService.ts`):**
  - `getOrderSocketBaseUrl()` strips trailing `/api` from `EXPO_PUBLIC_API_URL`:
    - `https://app.zisti.in/api` → `https://app.zisti.in`
  - `io(baseUrl, options)` connects using the default Socket.IO handshake path **`/socket.io/`** at `https://app.zisti.in/socket.io/`.
- **Important Unresolved Issue to Verify:**
  - `https://app.zisti.in` also serves the Zisti web frontend via Nginx, with `/api` proxied to `zisti-backend`.
  - Before live Socket.IO order tracking is tested, verify whether Nginx proxies `/socket.io/` (or `/api/socket.io/`) to `zisti-backend`. If Nginx only proxies `/api/`, Socket.IO connections to `https://app.zisti.in/socket.io/` will not reach the Node backend.

---

## 3. Missing Configuration & EAS Status

- **Missing `.env` Files:** None of `apps/customer-app`, `apps/restaurant-app`, or `apps/delivery-app` currently has a local `.env` file.
- **EAS Configuration (`eas.json`):**
  - `apps/customer-app/eas.json`: Present (`development`, `preview` APK, `production` profiles). Does not yet define `env.EXPO_PUBLIC_API_URL` per profile.
  - `apps/delivery-app/eas.json`: Present (`development`, `preview` APK, `production` profiles). Does not yet define `env.EXPO_PUBLIC_API_URL` per profile.
  - `apps/restaurant-app/eas.json`: **Missing** (not created in this inspection phase).

---

## 4. Exact Recommended Local `.env` Entries (Do Not Commit)

### `apps/customer-app/.env`
```env
EXPO_PUBLIC_API_URL=https://app.zisti.in/api
```

### `apps/restaurant-app/.env`
```env
EXPO_PUBLIC_API_URL=https://app.zisti.in/api
EXPO_PUBLIC_RESTAURANT_API_URL=https://app.zisti.in/api
```

### `apps/delivery-app/.env`
```env
EXPO_PUBLIC_API_URL=https://app.zisti.in/api
EXPO_PUBLIC_DELIVERY_API_URL=https://app.zisti.in/api
```

---

## 5. Unresolved Issues

1. **Socket.IO Nginx Route:** Confirm whether `https://app.zisti.in/socket.io/` is proxied to `zisti-backend` in Nginx before live Socket.IO verification.
2. **Restaurant `eas.json`:** Needs to be created when preparing EAS builds in a later step.
3. **EAS Profile Env Vars:** For EAS cloud builds (`preview` / `production`), `EXPO_PUBLIC_API_URL` (and app aliases) will need to be configured in `eas.json` or EAS Secrets.
