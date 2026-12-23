# ZISTI — PHASE 1: BASELINE PROJECT DISCOVERY REPORT

**Date:** 2026-12-23  
**Scope:** Strictly read-only baseline discovery across Zisti Web (`https://app.zisti.in`), Mobile (`apps/customer-app`, `apps/restaurant-app`, `apps/delivery-app`), and Cloud Backend (`https://app.zisti.in/api`).  
**Safety Compliance:** Smart QR / Scanner QR was untouched. No secrets, passwords, tokens, or database credentials are exposed.

---

## 1. Repositories & Applications Identified

### Local Workspace (`/Users/sujithd.n/Desktop/Zisti`)
- **Mobile Applications (Expo SDK `~58.0.25`, React Native `0.88.1`):**
  - `apps/customer-app` (`@zisti/customer-app`, `com.zisti.customer`, EAS `@sujith22s-team/zisti-customer`)
  - `apps/restaurant-app` (`@zisti/restaurant-app`, `com.zisti.restaurant`, EAS `@sujith22s-team/zisti-restaurant`)
  - `apps/delivery-app` (`@zisti/delivery-app`, `com.zisti.delivery`, EAS `@sujith22s-team/zisti-delivery`)
- **Shared Packages:** `packages/shared`, `packages/mock-backend`
- **Local Backend Scaffold:** `apps/backend` (separate Delivery backend scaffold; **not** the live cloud Zisti backend).

### Hosted Cloud Applications
- **Cloud Web App:** `https://app.zisti.in` (`HTTP 200`, `nginx/1.24.0 (Ubuntu)`, Vite/React SPA serving customer, partner portal, and admin portal bundles). Web source (`/var/www/zisti`) is not in this local workspace.
- **Cloud Backend & Database:** `https://app.zisti.in/api` (reverse-proxied to `/root/zisti-app/backend`, PM2 `zisti-backend`, Prisma + PostgreSQL). Direct VPS SSH (`root@191.215.60.73`) is `BLOCKED` (`Permission denied (publickey,password)`).

---

## 2. Cloud API & Database Integration Baseline

- **REST API Connectivity (`LIVE VERIFIED`):** `GET https://app.zisti.in/api/auth/me` returns `HTTP 401 {"error":"Unauthorized"}`.
- **Socket.IO Connectivity (`LIVE VERIFIED` in Phase 6B.3):** `https://app.zisti.in/socket.io/` responds `HTTP 200` on polling and upgrades to `websocket`.
- **Mobile API Configuration (`VERIFIED FROM SOURCE`):** All three mobile apps configure `EXPO_PUBLIC_API_URL=https://app.zisti.in/api` in `.env.local` and `eas.json` (`development`, `preview`, `production`).

---

## 3. Authentication Architecture & Roles

| Role | Target App(s) | Current Auth Endpoints (`DOCUMENTATION ONLY` / `VERIFIED FROM SOURCE`) | Gaps for Phase 2 |
| :--- | :--- | :--- | :--- |
| **`CUSTOMER`** | `apps/customer-app`, Web | `POST /api/auth/register`, `POST /api/auth/login` (`{ identifier, password }`), `GET /api/auth/me` | Cloud returns `{ token, user }`. Missing: unique `username` generation, temporary password workflow, password change/reset endpoints, real OTP send/verify, session refresh/invalidation. |
| **`PARTNER`** | `apps/restaurant-app`, Web Partner Portal | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/partners/apply` | Enforces `PARTNER` role on mobile. |
| **`RIDER`** | `apps/delivery-app` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/riders/apply` | Enforces `RIDER` role on mobile. |
| **`ADMIN`** | Web Admin Portal | Web admin portal chunk (`/assets/admin-portal-CNidn7AJ.js`) | Not implemented in mobile apps (by design). |

---

## 4. API Contracts Between Mobile and Web

- **Shared Origin & Auth:** Both Web (`https://app.zisti.in`) and Mobile (`EXPO_PUBLIC_API_URL=https://app.zisti.in/api`) target the same `/api` backend.
- **Customer Flow Contracts Wired in Mobile (`VERIFIED FROM SOURCE`):**
  - Catalogue: `GET /api/restaurants`, `GET /api/restaurants/:id`, `GET /api/restaurants/:id/reviews`
  - Cart/Checkout: `POST /api/orders/quote`, `POST /api/coupons/validate`, `POST /api/orders`
  - Orders/Tracking: `GET /api/orders/my-orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`, Socket.IO (`join_customer`, `order_status_updated`, `rider_assigned`)
  - Profile/Rewards: `GET/PATCH /api/users/profile`, `GET/POST/PATCH/DELETE /api/users/addresses*`, `/api/scratch/*`, `POST /api/reviews`
- **Restaurant & Delivery Flow Contracts Wired in Mobile (`VERIFIED FROM SOURCE`):**
  - Restaurant: `GET /api/restaurants/my-restaurant`, `GET /api/restaurants/my-orders`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/handover`, `GET /api/restaurants/my-payout-summary`
  - Delivery: `GET /api/riders/me`, `PATCH /api/riders/status`, `GET /api/riders/orders`, `POST /api/riders/orders/:id/accept|reject`, `PATCH /api/riders/orders/:id/pickup|complete`, `PATCH /api/riders/location`

---

## 5. Incomplete Features, Existing Bugs & Baseline Blockers

1. **OTP & Temporary Username/Password Fallback (`HIGH`):** Cloud backend lacks real OTP delivery, unique username + temporary password generation, password change, and password reset/recovery endpoints (and cloud backend source is not in this local workspace).
2. **Guest Login Preview APK White Screen (`FIXED IN CODE`, `PENDING NEW BUILD`):** Fixed `currentCard.piecesUnlocked` crash in `apps/customer-app/app/(tabs)/index.tsx` and added `CustomerErrorBoundary` in `apps/customer-app/app/_layout.tsx`. Existing installed APK predates this fix; new build is blocked by EAS Free-plan monthly Android quota (`resets Fri Jan 01 2027` unless upgraded or built locally after installing Android SDK).
3. **Cross-App Order Contract Uncertainties (`HIGH`):** `READY_FOR_PICKUP` transition support and `pickupOtp` visibility in `GET /api/restaurants/my-orders` remain unverified without cloud backend source or approved test accounts.
4. **Live Rider GPS Broadcast (`LOW` / `NOT IMPLEMENTED`):** Cloud backend does not broadcast rider GPS coordinates to the Customer Socket.IO room.
5. **Cloud Backend / Staging / Test Account Access (`BLOCKED`):**
   - `/root/zisti-app/backend` and `/var/www/zisti` require authorized access (VPS SSH failed with `Permission denied`).
   - Dedicated test accounts (`CUSTOMER`, approved `PARTNER`, approved `RIDER`, `ADMIN`) are unavailable for live Phase 4/5/10 testing.
   - No isolated staging environment is available yet for Phase 6 load/stress testing.
