# Zisti Phase 3A — Customer App Cloud Integration Plan

**Application:** `apps/customer-app`  
**Cloud Backend:** `/root/zisti-app/backend` (`pm2: zisti-backend`)  
**Mode:** Read-Only Inspection & Integration Blueprint

---

## 1. Customer App Screens & Mock Data Inventory

| Screen / Store | Current Data Source | Mock / Dev Fixture Usage |
|---|---|---|
| `app/index.tsx`, `(auth)/*`, `services/authService.ts`, `store/authStore.ts` | `EXPO_PUBLIC_AUTH_API_URL` / `EXPO_PUBLIC_API_URL` | `otp.tsx` prefill `['4','8','2','1']` gated behind `__DEV__`. |
| `app/(tabs)/index.tsx` (Home) | `MOCK_RESTAURANTS` (`@zisti/shared`) | **Production uses `MOCK_RESTAURANTS`.** |
| `app/(tabs)/search.tsx` (Search) | `MOCK_RESTAURANTS` (`@zisti/shared`) | **Production uses `MOCK_RESTAURANTS`.** |
| `app/restaurant/[id].tsx` | `MOCK_RESTAURANTS` (`@zisti/shared`) | **Production uses `MOCK_RESTAURANTS`**; reviews fallback under `__DEV__`. |
| `app/dish/[restaurantId]/[itemId].tsx` | `MOCK_RESTAURANTS` (`@zisti/shared`) | **Production uses `MOCK_RESTAURANTS`.** |
| `components/PromoHeroBanner.tsx`, `app/cart.tsx` | `MOCK_COUPONS` (`@zisti/shared`) | Gated behind `__DEV__`. |
| `app/checkout.tsx`, `store/orderStore.ts`, `services/orderService.ts` | `EXPO_PUBLIC_ORDERS_API_URL` / `EXPO_PUBLIC_API_URL` | `MOCK_ACTIVE_ORDER` & `'4821'` OTP gated behind `__DEV__`. |
| `store/addressStore.ts` | Local Zustand only | `DEV_SAMPLE_ADDRESSES` gated behind `__DEV__`. |
| `app/(tabs)/orders.tsx`, `app/tracking/[orderId].tsx`, `services/realtimeTrackingService.ts` | `orderService` + `realtimeTrackingService` | Simulated GPS coords gated behind `__DEV__`. |
| `app/rewards.tsx`, `app/meal-pass.tsx`, `app/(tabs)/profile.tsx`, `app/edit-profile.tsx` | Local Zustand stores | No cloud API calls wired yet. |

---

## 2. Confirmed Cloud API Mapping & Contract Comparison

| Feature | Mobile Target | Cloud Endpoint (`/root/zisti-app/backend`) | Auth | Contract Mismatches & Required Alignment |
|---|---|---|---|---|
| **Register** | `authService.registerCustomer` (`/auth/register`) | `POST /api/auth/register` | Public | Cloud returns `{ token, user }` (`201`) instead of `{ accessToken, user }`; expects `{ name?, email, phone, password }`. |
| **Login** | `authService.loginCustomer` (`/auth/login`) | `POST /api/auth/login` | Public | Matches `{ identifier, password }`; verify response `{ token, user }` vs `{ accessToken, user }`. |
| **Current User** | `authService.fetchAuthenticatedProfile` (`/auth/me`) | `GET /api/auth/me` | Bearer JWT | Matches. |
| **OTP / Forgot / Refresh / Logout** | `/auth/otp/send`, `/auth/otp/verify`, `/auth/password/*`, `/auth/session/refresh`, `/auth/logout` | `POST /api/auth/verify-otp` only (hardcodes `"123456"`) | Public | **Missing on cloud:** `/otp/send`, real OTP generation/SMS, password reset, refresh, and logout routes. |
| **Restaurant Discovery** | Currently `MOCK_RESTAURANTS` | `GET /api/restaurants` (`?page,limit,lat,lng,search,diet,veg,cuisine,category,sort`) | Public | Cloud dish image field is `image` (`Dish.image`), restaurant image is `image` (`Restaurant.image`), availability is `inStock` vs mobile `imageUrl` / `isAvailable`. |
| **Restaurant Detail & Reviews** | Currently `MOCK_RESTAURANTS` | `GET /api/restaurants/:id`, `GET /api/restaurants/:id/reviews` | Public | Map cloud `image` -> `imageUrl`, `inStock` -> `isAvailable`, `cuisine` -> `cuisines`. |
| **Coupons & Scratch** | Currently `MOCK_COUPONS` / local `rewardsStore` | `GET /api/coupons`, `POST /api/coupons/validate`, `GET /api/scratch/current`, `POST /api/scratch/claim`, `POST /api/scratch/validate` | Public / JWT | Cloud `POST /api/coupons/validate` expects `{ code, cartSubtotal }`. |
| **Profile & Addresses** | Currently local `authStore` / `addressStore` | `GET/PATCH /api/users/profile`, `GET/POST /api/users/addresses`, `PATCH/DELETE /api/users/addresses/:id` | Bearer JWT | Cloud uses `profilePhoto`, `line1`, `line2`, `area`, `city`, `pincode`, `lat`, `lng`, `isDefault`. |
| **Order Quote & Create** | `checkout.tsx` local bill calculation | `POST /api/orders/quote`, `POST /api/orders` | Bearer JWT | Cloud `computeQuote` uses `deliveryFee: 30`, `platformFee: 15`, `gstRate: 0.05` on `(subtotal + deliveryFee + platformFee)`; expects `{ restaurantId, items: [{ dishId, quantity, addons? }], couponCode?, tipAmount?, address }`. |
| **Order History, Detail & Cancel** | `orderService.ts` | `GET /api/orders/my-orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel` | Bearer JWT | Cloud statuses: `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` (generate 4-digit `deliveryOtp` via `randomInt(1000, 10000)`). |
| **Create Review** | Not yet wired | `POST /api/reviews` (`{ orderId, rating, comment? }`) | JWT (`CUSTOMER`) | Only allowed when order status is `DELIVERED` and not yet reviewed. |

---

## 3. Realtime Tracking (`Socket.IO`) Details
- **Server Setup (`/root/zisti-app/backend/src/index.ts`):** `new Server(server, ...)` on the root HTTP origin of `EXPO_PUBLIC_API_URL` (strip trailing `/api`).
- **Room Joining:** Client emits `"join_customer"` with `userId` → server joins room `customer_${userId}` (no Socket.IO handshake auth middleware currently present).
- **Emitted Customer Events:**
  - `"rider_assigned"` (when rider accepts order)
  - `"order_status_updated"` (`{ orderId, status, restaurantId }`)
- **Gap:** `rider.controller.ts` does not yet emit live rider GPS coordinates to `customer_${userId}`, so `realtimeTrackingService.ts` should subscribe to `"order_status_updated"` / `"rider_assigned"` and keep live rider GPS map marker honestly unavailable until coordinate broadcast is added.

---

## 4. Required Local Code Changes (Implementation Order)
1. **API Client & Auth Adapter (`services/apiClient.ts` / `authService.ts`):** Support cloud `{ token, user }` response shape alongside `{ accessToken, user }`, using `getCustomerApiUrl()` (`EXPO_PUBLIC_API_URL`).
2. **Catalogue Service (`services/catalogueService.ts`):** Fetch `GET /api/restaurants`, `GET /api/restaurants/:id`, and `GET /api/restaurants/:id/reviews`, mapping `image` → `imageUrl` and `inStock` → `isAvailable`, and replace `MOCK_RESTAURANTS` in `(tabs)/index.tsx`, `(tabs)/search.tsx`, `restaurant/[id].tsx`, and `dish/[restaurantId]/[itemId].tsx`.
3. **Profile, Addresses, Coupons & Scratch Services:** Wire `addressStore.ts`, `edit-profile.tsx`, `cart.tsx`, and `rewards.tsx` to `/api/users/*`, `/api/coupons*`, and `/api/scratch/*`.
4. **Checkout & Orders (`checkout.tsx`, `orderService.ts`, `(tabs)/orders.tsx`):** Wire `POST /api/orders/quote` for authoritative totals, `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`, and `POST /api/reviews`.
5. **Socket.IO Tracking Adapter:** Wire `realtimeTrackingService.ts` to `join_customer`, `order_status_updated`, and `rider_assigned`.

---

## 5. Verification Results (Current Local Checks)
- `npx tsc -p apps/customer-app/tsconfig.json --noEmit`: **Passed (0 errors)**.
- `node --test apps/customer-app/test/*.test.mjs`: **18/18 passed across 3 suites**.
- **Testing Plan for Phase 3B (Implementation):** Unit tests for cloud-to-mobile DTO mappers (`image`→`imageUrl`, `inStock`→`isAvailable`, `{ token, user }`, `computeQuote` totals), mock-free production `index.tsx`/`search.tsx` scans, and TypeScript checks.
