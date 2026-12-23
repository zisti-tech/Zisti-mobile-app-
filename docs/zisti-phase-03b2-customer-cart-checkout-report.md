# ZISTI PHASE 3B.2 — CUSTOMER CART, PRICING & CHECKOUT REPORT

**Date:** 2026-12-23  
**Scope:** `apps/customer-app` only (no backend, DB, `.env`, Restaurant App, or Delivery App modifications)  
**Backend Reference:** Existing Zisti cloud backend (`/root/zisti-app/backend`)

---

## 1. Files Created & Modified

### Created
- [couponService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/couponService.ts) — Cloud coupon listing (`GET /api/coupons`), validation (`POST /api/coupons/validate`), and `mapCloudCouponToCoupon` adapter.
- [addressService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/addressService.ts) — Cloud address CRUD (`GET/POST/PATCH/DELETE /api/users/addresses*`) and `mapCloudAddressToLocal` adapter.
- [run_customer_3b2_tests.cjs](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/scratch/run_customer_3b2_tests.cjs) — Phase 3B.2 automated test script (in scratch directory, testing adapters, unconfigured fail-closed behavior, mocked API flows, and screen wiring).

### Modified
- [orderService.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/services/orderService.ts) — Added `requestOrderQuote` (`POST /api/orders/quote`), `createCloudOrder` (`POST /api/orders`), `ServerOrderQuote`, and `CreateCloudOrderResultData`.
- [addressStore.ts](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/store/addressStore.ts) — Added `fetchAddressesRemote`, `saveAddressRemote`, `deleteAddressRemote`, `isLoading`, and `error` state.
- [cart.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/cart.tsx) — Wired `couponService.fetchActiveCoupons()` on mount and `couponService.validateCoupon()` before applying coupons when `getCustomerApiUrl()` is configured.
- [checkout.tsx](file:///Users/sujithd.n/Desktop/Zisti/apps/customer-app/app/checkout.tsx) — Wired `requestOrderQuote` (`serverQuote` / `effectivePricing`), `fetchAddressesRemote`, `saveAddressRemote`, and `createCloudOrder` (using server-returned `order.id`, `order.deliveryOtp`, `order.totalAmount`, `quote`), and bound Bill Summary rows (`itemTotal`, `discount`, `deliveryFee`, `platformFee`, `taxes`, `grandTotal`) and the bottom Pay CTA to `effectivePricing`.

---

## 2. Confirmed Endpoint Mappings

| Feature | Method & Cloud Path | Mobile Caller | Auth Required |
|---|---|---|---|
| Price Quote | `POST /api/orders/quote` | `requestOrderQuote` (`orderService.ts`) | Yes (`auth: true`) |
| Create Order | `POST /api/orders` | `createCloudOrder` (`orderService.ts`) | Yes (`auth: true`) |
| List Coupons | `GET /api/coupons` | `couponService.fetchActiveCoupons` (`couponService.ts`) | Optional |
| Validate Coupon | `POST /api/coupons/validate` | `couponService.validateCoupon` (`couponService.ts`) | Yes (`auth: true`) |
| List Addresses | `GET /api/users/addresses` | `addressService.fetchAddresses` (`addressService.ts`) | Yes (`auth: true`) |
| Create Address | `POST /api/users/addresses` | `addressService.createAddress` (`addressService.ts`) | Yes (`auth: true`) |
| Update Address | `PATCH /api/users/addresses/:id` | `addressService.updateAddress` (`addressService.ts`) | Yes (`auth: true`) |
| Delete Address | `DELETE /api/users/addresses/:id` | `addressService.deleteAddress` (`addressService.ts`) | Yes (`auth: true`) |

---

## 3. Request / Response Structures

### `POST /api/orders/quote`
- **Request:** `{ restaurantId: string, items: [{ dishId: string, quantity: number, addons?: string[] | null }], couponCode?: string, tipAmount?: number }`
- **Response (`ServerOrderQuote`):** `{ subtotal, deliveryFee, platformFee, gst, discount, tipAmount, totalAmount, items: [{ dishId, quantity, price }] }`

### `POST /api/orders`
- **Request:** `{ restaurantId: string, items: [{ dishId: string, quantity: number, addons?: string[] | null }], address: string, couponCode?: string, tipAmount?: number }`
- **Response (`CreateCloudOrderResultData`):** `{ order: { id, totalAmount, tipAmount?, status, address, couponCode?, deliveryOtp? }, quote?: ServerOrderQuote }`

### `GET /api/coupons` & `POST /api/coupons/validate`
- **`GET /api/coupons`:** Returns `CloudCouponRecord[]` (`{ id, code, discountType, discountValue, minOrderValue, maxDiscount?, expiresAt? }`).
- **`POST /api/coupons/validate`:** Request `{ code: string, cartSubtotal: number }`; Response `{ valid?: boolean, code?: string, kind?: string, discountAmount?: number }`.

### `/api/users/addresses`
- **`GET`:** Returns `CloudAddressRecord[]` or `{ addresses: CloudAddressRecord[] }`.
- **`POST`:** Sends `{ label, line1, city, pincode, lat, lng, isDefault }` and maps returned `CloudAddressRecord` to `CustomerDeliveryAddress`.

---

## 4. Cart & Server-Side Pricing

- `checkout.tsx` triggers `refreshQuote()` (`POST /api/orders/quote`) whenever `restaurant?.id`, `items`, or validated coupon changes, using `SelectedCustomisation.optionName` for `addons`.
- `effectivePricing` uses `serverQuote` fields (`subtotal`, `deliveryFee`, `platformFee`, `gst`, `discount`, `totalAmount`) whenever a server quote is present, and all Bill Summary rows + the bottom Pay CTA read from `effectivePricing`.
- When `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_ORDERS_API_URL` is unset, `requestOrderQuote` and `createCloudOrder` return `ENDPOINT_NOT_CONFIGURED` cleanly without fabricating server quotes or production orders.

---

## 5. Address & Coupon Integration

- **Coupons (`cart.tsx`):** Fetches active coupons via `couponService.fetchActiveCoupons()` on mount when `getCustomerApiUrl()` is configured, and validates entered/selected coupon codes via `couponService.validateCoupon({ code, cartSubtotal })` before applying them to the cart store.
- **Addresses (`addressStore.ts`, `checkout.tsx`):** Loads saved customer addresses via `fetchAddressesRemote()` on checkout mount and persists newly added addresses via `saveAddressRemote()` (`POST /api/users/addresses`), falling back gracefully on local/dev-only usage when unconfigured.

---

## 6. Order Placement & Security

- `checkout.tsx` formats the selected `CustomerDeliveryAddress` into a non-empty `address` string and calls `createCloudOrder(...)`.
- Uses only the server-returned `order.id`, `order.totalAmount`, `order.deliveryOtp` (never generated on the client in production), and `quote` pricing.
- Sets `status: 'ORDER_PLACED'` matching `@zisti/shared`'s `OrderStatus`, clears the cart on success, and navigates to `/tracking/[orderId]`.
- Fails closed with an explicit error banner/alert if the cloud order endpoint rejects the request or is unconfigured in production (`!__DEV__`).

---

## 7. Tests & Actual Results

All checks ran after the final edit to `checkout.tsx`:

| Check | Command | Result |
|---|---|---|
| Customer App TypeScript | `npx tsc -p apps/customer-app/tsconfig.json --noEmit` | **Passed** (0 errors) |
| Strict CommonJS compile of services | `npx tsc --strict ... --outDir /tmp/zisti_3b2_check ...` | **Passed** (0 errors) |
| Existing unit tests | `node --test apps/customer-app/test/*.test.mjs` | **Passed** (18/18 tests across 3 suites) |
| Phase 3B.2 integration tests | `node .../scratch/run_customer_3b2_tests.cjs` | **Passed** (all assertions passed) |
| Phase 3B.1 regression tests | `node .../scratch/run_customer_3b1_tests.cjs` | **Passed** (all assertions passed) |

---

## 8. Unsupported Operations / Blockers

- Payment gateway (Razorpay/UPI) order & signature verification is not wired into `checkout.tsx` yet (cloud `POST /api/orders` creates the order directly without a separate payment intent step).
- `EXPO_PUBLIC_API_URL` is intentionally not hardcoded or written to `.env` in this phase.

---

## 9. Remaining Integration Work (Phase 3B.3+)

1. **Order Tracking & Order History:** Connect `tracking/[orderId].tsx` and `orders` screens to `GET /api/orders` and `GET /api/orders/:id` (plus order cancellation if supported).
2. **Customer Profile & Wallet/Reviews:** Connect profile updates, saved favourites, and order reviews to cloud endpoints.
3. **End-to-End Physical Device Verification:** Test against the live cloud backend once `EXPO_PUBLIC_API_URL` is configured for Expo Go.
