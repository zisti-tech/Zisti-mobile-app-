# Zisti Customer App — Cloud Backend Integration Audit

**Mobile App:** `apps/customer-app`  
**Cloud Backend Inspected:** `/root/zisti-app/backend` (`pm2: zisti-backend`, `dist/index.js`)  
**Mode:** Read-Only Inspection

---

## 1. Current Local State & Configuration
- **TypeScript (`npx tsc -p apps/customer-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **Unit Tests (`node --test apps/customer-app/test/*.test.mjs`):** 18/18 passed across 3 suites.
- **Environment Configuration:** No `.env` file exists in `apps/customer-app`. `EXPO_PUBLIC_AUTH_API_URL`, `EXPO_PUBLIC_ORDERS_API_URL`, `EXPO_PUBLIC_REALTIME_TRACKING_URL`, `EXPO_PUBLIC_RAZORPAY_KEY_ID`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, `EXPO_PUBLIC_APPLE_CLIENT_ID`, `EXPO_PUBLIC_SUPPORT_URL`, and `EXPO_PUBLIC_LEGAL_URL` are unset.
- **Token Storage:** Uses `expo-secure-store` via `services/sessionStorage.ts`; `authStore.ts` fails closed when `EXPO_PUBLIC_AUTH_API_URL` is missing.

---

## 2. Screen-to-Endpoint Integration Matrix

| Screen / Feature | Existing Implementation | Cloud Backend Endpoint | Auth / Role | Contract Status | Missing / Mismatch | Mock Dependencies | Recommended Change |
|---|---|---|---|---|---|---|---|
| **Sign Up** (`(auth)/signup.tsx`) | `authService.registerCustomer` calls `POST /auth/register` | `POST /api/auth/register` | Public | **PARTIAL** | Base path `/api` prefix alignment; verify request/response fields (`name`, `email`, `phone`, `password`). | None in prod | Align `EXPO_PUBLIC_AUTH_API_URL` to `/api` and match exact register payload. |
| **Login** (`(auth)/login.tsx`) | `authService.loginCustomer` calls `POST /auth/login` | `POST /api/auth/login` | Public | **PARTIAL** | Verify `identifier` vs `email`/`phone` field names. | None in prod | Align request body field names to cloud `auth.controller.ts`. |
| **Mobile OTP** (`(auth)/otp.tsx`) | Calls `/auth/otp/send` & `/auth/otp/verify` | `POST /api/auth/verify-otp` (no `/otp/send`) | Public | **MISSING / BROKEN** | **Cloud backend has NO `/otp/send` route, NO SMS provider, and `verifyOtp` hardcodes `otp === "123456"`.** | None in prod | Implement real SMS OTP generation/verification on cloud before enabling OTP login. |
| **Forgot / Reset Password** (`(auth)/forgot-password.tsx`) | Calls `/auth/password/forgot` & `/auth/password/reset` | **None** | Public | **MISSING** | Cloud backend has no password reset or email provider. | None | Implement email/OTP password reset endpoints on cloud. |
| **Session Refresh & Logout** (`authStore.ts`) | Calls `/auth/session/refresh`, `/auth/logout`, `/auth/me` | `GET /api/auth/me` only | Bearer JWT | **PARTIAL** | `/auth/session/refresh` and `/auth/logout` do not exist on cloud. | None | Add refresh/revocation or handle JWT expiry re-auth cleanly. |
| **Home & Search** (`(tabs)/index.tsx`, `search.tsx`) | Filters `MOCK_RESTAURANTS` locally | `GET /api/restaurants` | Public | **UNWIRED** | Mobile screens do not call `GET /api/restaurants`. | `MOCK_RESTAURANTS` | Create `restaurantService.ts` and replace `MOCK_RESTAURANTS`. |
| **Restaurant & Dish Details** (`restaurant/[id].tsx`, `dish/...`) | Looks up `MOCK_RESTAURANTS` by ID | `GET /api/restaurants/:id`, `GET /api/restaurants/:id/reviews` | Public | **UNWIRED** | Mobile does not fetch restaurant detail, dishes, or reviews from cloud. | `MOCK_RESTAURANTS` | Fetch `GET /api/restaurants/:id` and `GET /api/restaurants/:id/reviews`. |
| **Coupons & Scratch** (`cart.tsx`, `rewards.tsx`, `PromoHeroBanner.tsx`) | `MOCK_COUPONS` under `__DEV__` | `GET /api/coupons`, `POST /api/coupons/validate`, `GET /api/scratch/current`, `POST /api/scratch/claim`, `POST /api/scratch/validate` | Public / JWT | **UNWIRED** | Mobile does not call `/api/coupons*` or `/api/scratch*`. | `MOCK_COUPONS` (`__DEV__`) | Wire `GET /api/coupons`, `POST /api/coupons/validate`, and `/api/scratch/*`. |
| **Profile & Addresses** (`(tabs)/profile.tsx`, `edit-profile.tsx`, `addressStore.ts`) | Local Zustand state (`DEV_SAMPLE_ADDRESSES` under `__DEV__`) | `GET/PATCH /api/users/profile`, `GET/POST /api/users/addresses`, `PATCH/DELETE /api/users/addresses/:id` | Bearer JWT | **UNWIRED** | Mobile does not call `/api/users/*`. | `DEV_SAMPLE_ADDRESSES` (`__DEV__`) | Wire `addressStore` and `edit-profile` to `/api/users/*`. |
| **Checkout & Orders** (`checkout.tsx`, `(tabs)/orders.tsx`, `orderService.ts`) | `orderService.ts` checks `EXPO_PUBLIC_ORDERS_API_URL` | `POST /api/orders/quote`, `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/:id`, `PATCH/POST /api/orders/:id/cancel` | Bearer JWT (`CUSTOMER`) | **PARTIAL** | Verify exact quote/order payload & Razorpay key (`EXPO_PUBLIC_RAZORPAY_KEY_ID`). | `MOCK_ACTIVE_ORDER` (`__DEV__`) | Wire `POST /api/orders/quote`, `POST /api/orders`, `GET /api/orders/my-orders`, and cancel. |
| **Live Tracking & Reviews** (`tracking/[orderId].tsx`, `realtimeTrackingService.ts`) | `realtimeTrackingService.ts` + foreground `expo-location` | `GET /api/orders/:id`, `socket.io` (`package.json`), `POST /api/reviews` | Bearer JWT (`CUSTOMER`) | **PARTIAL** | Align `realtimeTrackingService.ts` to cloud `socket.io` events; wire `POST /api/reviews`. | Simulated coords (`__DEV__`) | Connect `socket.io` client for live rider coordinates and wire `POST /api/reviews`. |

---

## 3. Critical Blockers for Customer App
1. **Cloud OTP Hardcode (`otp === "123456"`) & Missing SMS/Email Providers:** `auth.controller.ts` accepts `"123456"` with no `/otp/send`, no password reset, and no SMS/email transport.
2. **Static Restaurant Catalogue (`MOCK_RESTAURANTS`):** Home, Search, Restaurant, and Dish screens are not yet wired to `GET /api/restaurants` / `GET /api/restaurants/:id`.
3. **Unconfigured Environment Variables:** All `EXPO_PUBLIC_*` API base URLs are missing in `apps/customer-app`.
