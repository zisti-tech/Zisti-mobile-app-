# Zisti Restaurant App — Cloud Backend Integration Audit

**Mobile App:** `apps/restaurant-app`  
**Cloud Backend Inspected:** `/root/zisti-app/backend` (`pm2: zisti-backend`, `dist/index.js`)  
**Mode:** Read-Only Inspection

---

## 1. Current Local State & Configuration
- **TypeScript (`npx tsc -p apps/restaurant-app/tsconfig.json --noEmit`):** Passed (0 errors).
- **Environment Configuration:** No `.env` file exists in `apps/restaurant-app`; `EXPO_PUBLIC_RESTAURANT_API_URL` is unset.
- **Auth Layer:** `services/restaurantAuthService.ts` + `services/restaurantSessionStorage.ts` (`expo-secure-store`) fail closed with `SERVICE_UNAVAILABLE` when `EXPO_PUBLIC_RESTAURANT_API_URL` is missing, and `(tabs)/_layout.tsx` enforces `isAuthenticated`, `emailVerified`, and `registrationStatus === 'APPROVED'`.
- **Operational Layer:** `store/restaurantStore.ts` still holds `MOCK_RESTAURANT_*` fixtures for `orders`, `menu`, `payouts`, `reviews`, and `analytics` with no HTTP client wired.

---

## 2. Screen-to-Endpoint Integration Matrix

| Screen / Feature | Existing Implementation | Cloud Backend Endpoint | Auth / Role | Contract Status | Missing / Mismatch | Mock Dependencies | Recommended Change |
|---|---|---|---|---|---|---|---|
| **Login** (`app/login.tsx`) | Calls `/restaurant/auth/login` | `POST /api/auth/login`, `GET /api/auth/me` | Public / JWT | **MISMATCH** | Mobile calls `/restaurant/auth/login`; cloud exposes `/api/auth/login` + `/api/auth/me`. | None | Update `restaurantAuthService.login` to `/auth/login` (with base URL `/api`) and verify `PARTNER` role. |
| **Sign Up & Partner Application** (`signup.tsx`, `restaurant-registration.tsx`) | Calls `/restaurant/auth/register` & `/restaurant/registration` | `POST /api/partners/apply` | Public | **MISMATCH** | Cloud uses `POST /api/partners/apply` (public, rate-limited 10/hr) and admin approval (`PATCH /api/partners/applications/:id`). | None | Map partner registration flow to `POST /api/partners/apply`. |
| **Email Verification & Password Reset** (`email-verification.tsx`, `forgot-password.tsx`, `reset-password.tsx`) | Calls `/restaurant/auth/email/*` & `/restaurant/auth/password/*` | **None** (`SendPartnerCredentials` queue only logs + sleeps 2s) | N/A | **MISSING** | **Cloud backend has NO email provider (Nodemailer/Resend/SES), NO email verification endpoint, and NO password reset endpoint.** `admin.routes.ts` only has admin-triggered `PATCH /api/admin/users/:id/reset-password`. | None | Implement real email provider + forgot/reset password & verification on cloud, OR remove email-verification gate when using admin-issued credentials. |
| **Registration Status** (`registration-status.tsx`) | Calls `/restaurant/registration/status` | `GET /api/restaurants/my-restaurant` (for approved partners) | JWT (`PARTNER`) | **PARTIAL** | No public/applicant status endpoint for unapproved partners exists on cloud. | None | Add `GET /api/partners/my-application` or gate login until `APPROVED`. |
| **Dashboard & Orders** (`(tabs)/index.tsx`, `(tabs)/orders.tsx`) | Mutates `MOCK_RESTAURANT_ORDERS` in Zustand | `GET /api/restaurants/my-orders`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/handover`, `PATCH /api/orders/:id/complete` | JWT (`PARTNER`) | **UNWIRED** | Mobile has no HTTP client for restaurant orders or stage transitions. | `MOCK_RESTAURANT_ORDERS` | Build `restaurantOperationsService.ts` wired to `/restaurants/my-orders` and `/orders/:id/*`. |
| **Menu Management** (`(tabs)/menu.tsx`, `MenuItemEditorModal.tsx`) | Mutates `MOCK_RESTAURANT_MENU` in Zustand | `POST /api/restaurants/dishes`, `PATCH /api/restaurants/dishes/:id`, `DELETE /api/restaurants/dishes/:id` | JWT (`PARTNER`) | **UNWIRED** | Mobile has no HTTP calls for dishes; also **no Cloudinary upload endpoint** exists on cloud routes despite Cloudinary keys in `.env`. | `MOCK_RESTAURANT_MENU` | Wire dish CRUD to `/restaurants/dishes*` and add signed image upload endpoint if device photo upload is needed. |
| **Availability & Profile** (`availability.tsx`, `settings.tsx`) | Mutates `MOCK_RESTAURANT_PARTNER` in Zustand | `GET /api/restaurants/my-restaurant`, `PATCH /api/restaurants/my-restaurant`, `PATCH /api/restaurants/my-restaurant/status` | JWT (`PARTNER`) | **UNWIRED** | Mobile does not fetch or persist profile/online status to cloud. | `MOCK_RESTAURANT_PARTNER` | Wire `getMyRestaurant`, `updateMyRestaurant`, and `toggleMyRestaurantStatus`. |
| **Payouts & Analytics** (`payouts.tsx`, `analytics.tsx`) | Reads `MOCK_RESTAURANT_PAYOUTS` & `MOCK_RESTAURANT_ANALYTICS` | `GET /api/restaurants/my-payout-summary` | JWT (`PARTNER`) | **PARTIAL** | Cloud has `/my-payout-summary`, but **no dedicated analytics breakdown endpoint** (`hourlyOrders`, `topDishes`) was observed in `restaurant.routes.ts`. | `MOCK_RESTAURANT_PAYOUTS`, `MOCK_RESTAURANT_ANALYTICS` | Wire `GET /api/restaurants/my-payout-summary` and derive/add analytics endpoint. |
| **Reviews** (`reviews.tsx`) | Reads `MOCK_RESTAURANT_REVIEWS`; `replyToReview` is local | `GET /api/restaurants/:id/reviews` | Public | **PARTIAL** | **No review-reply endpoint exists** in `review.routes.ts` or `restaurant.routes.ts`. | `MOCK_RESTAURANT_REVIEWS` | Fetch `GET /api/restaurants/:id/reviews` and add `POST /api/reviews/:id/reply` on cloud (or hide reply UI until supported). |

---

## 3. `SendPartnerCredentials` Queue Investigation
- Inspected `/root/zisti-app/backend/src/controllers/partner.controller.ts` (line 138) and `/root/zisti-app/backend/src/utils/queue.ts`.
- **Finding:** `addNotificationJob("SendPartnerCredentials", data)` uses `p-queue` in-memory, logs `[Queue] Processing job: SendPartnerCredentials ...` to stdout, waits `2000ms` (`setTimeout`), and finishes **without sending any email or SMS**. No email/SMTP/Resend/SendGrid package exists in `/root/zisti-app/backend/package.json`.

---

## 4. Critical Blockers for Restaurant App
1. **No Real Email Delivery (`SendPartnerCredentials` is a `console.log` stub):** Temporary partner credentials, email verification, and forgot-password emails cannot be delivered yet.
2. **Route Path Mismatches (`/restaurant/auth/*` vs `/api/auth/*` & `/api/partners/apply`):** `restaurantAuthService.ts` paths do not match cloud `auth.routes.ts` / `partner.routes.ts`.
3. **Operational Screens Unwired (`MOCK_RESTAURANT_*`):** Orders, Menu, Availability, Profile, Payouts, Analytics, and Reviews have no HTTP service integration yet.
4. **Missing `eas.json` & explicit `expo-secure-store` plugin** in `apps/restaurant-app`.
