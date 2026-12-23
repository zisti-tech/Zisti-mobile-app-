# ZISTI PHASE 4A — RESTAURANT APP CLOUD INTEGRATION AUDIT

**Date:** 2026-12-23  
**Mode:** Read-Only Inspection (no source, backend, DB, `.env`, or VPS changes)  
**Target Application:** `apps/restaurant-app`  
**Cloud Backend Reference:** `/root/zisti-app/backend` (`pm2: zisti-backend`, `dist/index.js`)

---

## 1. Screen-by-Screen Audit

| Screen / Route | Current Implementation | Mock / Local Dependencies | Cloud Readiness |
|---|---|---|---|
| **Login** (`app/login.tsx`) | Calls `restaurantStore.loginWithCredentials` → `restaurantAuthService.login` (`/restaurant/auth/login`). Enforces `emailVerified` & `registrationStatus === 'APPROVED'`. | None | **Path & response mismatch** vs cloud `/api/auth/login` (`{ token, user }`). |
| **Sign Up** (`app/signup.tsx`) | Calls `/restaurant/auth/register`. | None | **Path mismatch** vs cloud `/api/auth/register` or `/api/partners/apply`. |
| **Restaurant Registration** (`app/restaurant-registration.tsx`) | 4-step form (`Restaurant Info`, `Owner Details`, `Location`, `Review & Submit`) calling `/restaurant/registration`. | Pre-fills `partner` fields | **Path & contract mismatch** vs public `POST /api/partners/apply`. |
| **Email Verification / Forgot & Reset Password** (`email-verification.tsx`, `forgot-password.tsx`, `reset-password.tsx`) | Calls `/restaurant/auth/email/*` and `/restaurant/auth/password/*`. | None | **Blocked** — cloud backend has no email/SMTP provider and no self-service email verification or password reset endpoints. |
| **Registration Status** (`registration-status.tsx`) | Calls `/restaurant/registration/status`. | None | **Partial** — cloud has `GET /api/restaurants/my-restaurant` for approved `PARTNER` users, but no applicant-status endpoint for pending/rejected partners. |
| **Dashboard** (`app/(tabs)/index.tsx`) | Reads `partner`, `orders`, `analytics`, `baselineCompletedOrders` from `useRestaurantStore`. | `MOCK_RESTAURANT_*` | **Unwired** — needs `/api/restaurants/my-restaurant`, `/my-orders`, `/my-payout-summary`. |
| **Orders & Kitchen** (`app/(tabs)/orders.tsx`) | Filters `orders` by stage (`INCOMING`, `PREPARING`, `READY_FOR_PICKUP`, `COMPLETED`, `CANCELLED`). | `MOCK_RESTAURANT_ORDERS` | **Unwired** — needs `GET /api/restaurants/my-orders` and `PATCH /api/orders/:id/{status,handover,complete}`. |
| **Menu Management** (`app/(tabs)/menu.tsx`) | Toggles availability, adds/edits dishes in Zustand only (`item-${Date.now()}`). | `MOCK_RESTAURANT_MENU` | **Unwired** — needs `POST /api/restaurants/dishes`, `PATCH/DELETE /api/restaurants/dishes/:id`. |
| **Availability** (`app/availability.tsx`) | Toggles `partner.isOnline`, prep time, hours, busy mode in Zustand only. | `MOCK_RESTAURANT_PARTNER` | **Unwired** — needs `PATCH /api/restaurants/my-restaurant/status` & `PATCH /api/restaurants/my-restaurant`. |
| **Settings & Profile** (`app/settings.tsx`) | Edits `partner` details in Zustand; calls `logoutPartner`. | `MOCK_RESTAURANT_PARTNER` | **Unwired** — needs `GET/PATCH /api/restaurants/my-restaurant`. |
| **Reviews** (`app/reviews.tsx`) | Displays `reviews` and mutates `reply` locally via `replyToReview`. | `MOCK_RESTAURANT_REVIEWS` | **Partial** — cloud supports `GET /api/restaurants/:id/reviews`, but has **no review reply endpoint**. |
| **Payouts** (`app/payouts.tsx`) | Computes summary from `MOCK_RESTAURANT_PAYOUTS`. | `MOCK_RESTAURANT_PAYOUTS` | **Partial** — cloud provides `GET /api/restaurants/my-payout-summary`, not itemized payout history records. |
| **Analytics** (`app/analytics.tsx`) | Displays `todayRevenue`, `weekRevenue`, `monthRevenue`, `hourlyOrders`, `topDishes`. | `MOCK_RESTAURANT_ANALYTICS` | **Missing endpoint** — cloud has no dedicated analytics breakdown endpoint (`hourlyOrders`, `topDishes`). |
| **More** (`app/(tabs)/more.tsx`) | Navigation hub to Analytics, Payouts, Reviews, Availability, Settings. | Reads `partner` | Ready once underlying screens are wired. |

---

## 2. Mock Data Inventory

All mock data in `apps/restaurant-app` is centralized in [restaurantStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/store/restaurantStore.ts):
- `MOCK_RESTAURANT_PARTNER` (line 127)
- `MOCK_RESTAURANT_ORDERS` (line 128)
- `MOCK_RESTAURANT_MENU` (line 129)
- `MOCK_RESTAURANT_PAYOUTS` (line 130)
- `MOCK_RESTAURANT_REVIEWS` (line 131)
- `MOCK_RESTAURANT_ANALYTICS` (line 132)
- Local `acceptOrder` hardcodes fallback rider name `'Vikram Singh'` (line 428).
- Local `addDish` generates `item-${Date.now()}` IDs and Unsplash fallback URLs (lines 483–491).
- Local `replyToReview` mutates mock reviews in memory (lines 511–517).

---

## 3. Existing Services & Stores

- [restaurantAuthService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/services/restaurantAuthService.ts): Uses `EXPO_PUBLIC_RESTAURANT_API_URL || EXPO_PUBLIC_API_URL`, rejects `localhost` in production, fails closed with `SERVICE_UNAVAILABLE` when unset. Currently targets `/restaurant/auth/*` and `/restaurant/registration*`.
- [restaurantSessionStorage.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/services/restaurantSessionStorage.ts): Uses `expo-secure-store` (`zisti_restaurant_auth_session_v1`) with expiry checking.
- [restaurantStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/restaurant-app/store/restaurantStore.ts): Single Zustand store combining auth/session state and un-persisted mock operational state. No `apiClient` or operational HTTP service exists yet.

---

## 4. Confirmed Cloud Endpoint Mappings

| Domain | Cloud Endpoint | Auth / Role | Mobile Target |
|---|---|---|---|
| **Auth** | `POST /api/auth/login` | Public | `restaurantAuthService.login` |
| **Auth** | `POST /api/auth/register` | Public | `restaurantAuthService.registerOwner` |
| **Auth** | `GET /api/auth/me` | Bearer JWT | Session restoration / role check (`PARTNER`) |
| **Onboarding** | `POST /api/partners/apply` | Public (10/hr limit) | `restaurant-registration.tsx` |
| **Profile** | `GET /api/restaurants/my-restaurant` | `PARTNER` | Dashboard, Settings, Availability |
| **Profile** | `PATCH /api/restaurants/my-restaurant` | `PARTNER` | Settings, Availability |
| **Status** | `PATCH /api/restaurants/my-restaurant/status` | `PARTNER` | Online/Offline toggle |
| **Menu** | `POST /api/restaurants/dishes` | `PARTNER` | `addDish` |
| **Menu** | `PATCH /api/restaurants/dishes/:id` | `PARTNER` | `updateDish`, `toggleDishAvailability` |
| **Menu** | `DELETE /api/restaurants/dishes/:id` | `PARTNER` | Dish deletion |
| **Orders** | `GET /api/restaurants/my-orders` | `PARTNER` | Dashboard & Orders tabs |
| **Order Actions** | `PATCH /api/orders/:id/status` | `PARTNER` | Accept (`ACCEPTED`) / Prepare (`PREPARING`) / Reject (`CANCELLED`) |
| **Order Handover** | `PATCH /api/orders/:id/handover` | `PARTNER` | Handover to rider (`pickupOtp` verification) |
| **Order Complete** | `PATCH /api/orders/:id/complete` | `PARTNER` | Completion (where applicable) |
| **Payouts** | `GET /api/restaurants/my-payout-summary` | `PARTNER` | `payouts.tsx` |
| **Reviews** | `GET /api/restaurants/:id/reviews` | Public | `reviews.tsx` |

---

## 5. Request / Response Mismatches & Auth Gaps

1. **Auth Paths & Response Shape:** Mobile calls `/restaurant/auth/login` expecting `{ accessToken, refreshToken, emailVerified, registrationStatus, partner }`. Cloud exposes `POST /api/auth/login` returning `{ token, user }`, with no `refreshToken`, `emailVerified`, or `registrationStatus` fields.
2. **Auth Tab Gate (`(tabs)/_layout.tsx`):** Enforces `emailVerified === true` and `registrationStatus === 'APPROVED'`. Because cloud does not return `emailVerified` or have an email verification endpoint, signing in as an existing `PARTNER` user would trap them on `/email-verification` unless adapted safely in the auth response mapper (checking `GET /api/restaurants/my-restaurant` for approved partner ownership).
3. **Password Reset / Email Verification / Logout / Refresh:** Cloud has no `/password/forgot`, `/password/reset`, `/email/verify`, `/session/refresh`, or `/logout` endpoints.
4. **Partner Application Credentials:** `POST /api/partners/apply` queues `SendPartnerCredentials` to an in-memory `p-queue` `console.log` stub with no email/SMS provider.

---

## 6. Missing Backend Capabilities

- **Review Replies:** No `POST /api/reviews/:id/reply` endpoint exists; `reviews.tsx` reply UI must be disabled/hidden or marked unavailable in production when unsupported.
- **Analytics Breakdown:** No `/api/restaurants/my-analytics` endpoint exists for `hourlyOrders` or `topDishes`; can only be derived from `my-orders` or marked unavailable.
- **Dish Image Upload:** No Cloudinary/multipart image upload route exists on cloud (`POST /api/restaurants/dishes` expects an image URL string).
- **Pending Application Status:** No `GET /api/partners/my-application` endpoint exists for unapproved applicants.

---

## 7. Realtime & Notification Findings

- `apps/restaurant-app` has **no `socket.io-client` dependency** and **no `expo-notifications` dependency** in `package.json`.
- Cloud backend Socket.IO emits `order_status_updated` and `rider_assigned` to `customer_${userId}`; restaurant-side real-time incoming order socket rooms (`restaurant_${restaurantId}`) need verification/polling fallback (`GET /api/restaurants/my-orders` refresh) until restaurant socket events are confirmed.

---

## 8. Integration Roadmap (Phase 4B)

1. **Phase 4B.1 — Auth, Session & Partner Profile:**
   - Align `restaurantAuthService.ts` to `/auth/login`, `/auth/me`, `/partners/apply`, and `/restaurants/my-restaurant` (adapting `{ token, user }` cleanly and verifying `PARTNER` role).
   - Wire `GET/PATCH /api/restaurants/my-restaurant` and `PATCH /api/restaurants/my-restaurant/status`.
2. **Phase 4B.2 — Menu & Orders Integration:**
   - Build `restaurantOperationsService.ts` for `my-orders`, `orders/:id/status`, `orders/:id/handover`, `orders/:id/complete`, and `restaurants/dishes*`.
   - Gate `MOCK_RESTAURANT_*` behind `__DEV__` when unconfigured.
3. **Phase 4B.3 — Payouts, Reviews, Analytics & Tests:**
   - Wire `GET /api/restaurants/my-payout-summary` and `GET /api/restaurants/:id/reviews`.
   - Hide/gate unsupported reply & fabricated analytics in production, and add comprehensive Restaurant App unit tests.

---

## 9. Verification Results (Phase 4A)

- `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit`: **Passed** (0 errors).
- Existing Restaurant App unit tests (`find apps/restaurant-app -name "*.test.*" -o -name "*.spec.*"`): **0 test files found**.
