# ZISTI — COMPLETE FOOD DELIVERY ORDER LIFECYCLE AUDIT

**Date:** 2026-12-26  
**Scope:** Strictly READ-ONLY end-to-end audit across:
- `apps/customer-app`
- `apps/restaurant-app`
- `apps/delivery-app`
- Hosted Web & Admin Portal (`https://app.zisti.in`)
- Cloud Backend & Socket.IO (`https://app.zisti.in/api`, `https://app.zisti.in/socket.io/`)

**Restrictions Observed:** No source files, `.env` files, backend code, or PostgreSQL data were modified. Smart QR was untouched. No APKs were generated.

---

## 1. Executive Summary

At the **source-code, TypeScript, release-bundling, and mocked-integration levels**, all three Zisti mobile apps compile cleanly (`exit 0`) and pass all 17 focused mocked suites (`exit 0`). Core live cloud endpoints (`https://app.zisti.in`, `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/restaurants`, `/api/coupons`, `/api/scratch/current`, `/socket.io/`) are reachable and verified.

However, **Zisti is NOT yet verified for full real-world end-to-end production operation** due to:
1. **Unverified/blocked cross-app order contracts (`BLOCKED` / `PARTIAL`):** `READY_FOR_PICKUP` backend enum support, Restaurant `pickupOtp` exposure (`NOT IMPLEMENTED` in `restaurant-app`, `BLOCKED` on backend), and live end-to-end order execution across `CUSTOMER` -> `PARTNER` -> `RIDER` accounts.
2. **Missing backend features (`NOT IMPLEMENTED`):** Real SMS OTP login/reset, self-service password update (`PATCH /api/users/password` -> `404`), live rider GPS broadcast to Customer Socket.IO rooms, online payment gateway in production (`COD` default), automated refunds, rider KYC upload, and rider earnings/support APIs.
3. **Physical Device & Admin Portal E2E (`BLOCKED`):** No physical Android/iOS device E2E test or authenticated `ADMIN` / `SUPER_ADMIN` portal test has been executed.

---

## 2. Customer Workflow Findings (`apps/customer-app`)

| Feature | Source Code | Mocked Test | Live Backend | Physical Device | Overall Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Registration (Email/Mobile + 8-char Password, no OTP)** | `PASS` | `PASS` | `PASS` (`POST /auth/register` -> `201`) | `NOT VERIFIED` | `PASS` (Code/API) |
| **Email + Password Login** | `PASS` | `PASS` | `PASS` (`POST /auth/login` -> `200`, `401` wrong pw) | `NOT VERIFIED` | `PASS` (Code/API) |
| **Mobile + OTP Login & Forgot Password Reset** | `PASS` (UI/guards) | `PASS` (404 handling) | `NOT IMPLEMENTED` (`POST /auth/otp/send`, `/auth/password/*` -> `404`) | `BLOCKED` | `PARTIAL` |
| **Update Password in Settings (`PATCH /users/password`)** | `PASS` (UI/store) | `PASS` | `NOT IMPLEMENTED` (`PATCH /users/password` -> `404`) | `FAIL` (Live 404 shown in user screenshot) | `PARTIAL` |
| **Guest Browsing & Home Crash Fix** | `PASS` (`AppSidebar.tsx`, `index.tsx`, `CustomerErrorBoundary`) | `PASS` | `PASS` (`GET /restaurants` -> `200`) | `NOT VERIFIED` (Needs new APK install) | `PASS` (Code/API) |
| **Restaurant Discovery, Menu, Search, Reviews** | `PASS` | `PASS` | `PASS` (`GET /restaurants` `200`, `/restaurants/:id` `200`) | `NOT VERIFIED` | `PASS` (Code/API) |
| **Cart, Quote, GST, Coupons** | `PASS` | `PASS` | `PASS` (`GET /coupons` -> `200`; `POST /orders/quote` `BLOCKED` w/o order) | `NOT VERIFIED` | `PASS` (Code) |
| **Checkout & Payment (`COD` vs Online)** | `PASS` (`COD` active; online gateway disabled) | `PASS` | `BLOCKED` (No production test orders) | `NOT VERIFIED` | `PARTIAL` (COD only) |
| **Order Placement, History, Cancel** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live E2E) |
| **Order Tracking & Live Rider GPS** | `PASS` (Socket.IO status/reconnect + 20s poll) | `PASS` | `PARTIAL` (Socket.IO `200`; rider GPS broadcast `NOT IMPLEMENTED`) | `NOT VERIFIED` | `PARTIAL` |
| **Scratch & Win (`GET /scratch/current`, `/scratch/claim`)** | `PASS` | `PASS` | `PASS` (`GET /scratch/current` -> `200`, claim `BLOCKED` w/o 4 orders) | `NOT VERIFIED` | `PASS` (Code/API) |
| **Meal Pass & Bulk Packages** | `PARTIAL` (Local stores only) | `PASS` | `NOT IMPLEMENTED` | `NOT VERIFIED` | `PARTIAL` |

---

## 3. Restaurant Workflow Findings (`apps/restaurant-app`)

| Feature | Source Code | Mocked Test | Live Backend | Physical Device | Overall Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth (`PARTNER` role), Onboarding, Approval Status** | `PASS` | `PASS` | `BLOCKED` (No approved `PARTNER` credentials) | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Dashboard, 20s Silent Polling & Retry Banner** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `PASS` (Code) |
| **Incoming Orders, Accept (`ACCEPTED`), Reject (`CANCELLED`)** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Preparation -> `READY_FOR_PICKUP` -> Handover** | `PARTIAL` (`advanceOrderStage` sends `READY_FOR_PICKUP`) | `PASS` | `BLOCKED` (Backend enum support unverified) | `NOT VERIFIED` | `BLOCKED` |
| **Pickup OTP (`pickupOtp`) Visibility** | `NOT IMPLEMENTED` (`OrderCard.tsx` / `restaurantOrderService.ts`) | N/A | `BLOCKED` (Backend exposure unverified) | `NOT VERIFIED` | `FAIL` / `BLOCKED` |
| **Menu Management & Outlet Availability** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Earnings / Payouts & Order History** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |

---

## 4. Delivery Partner Workflow Findings (`apps/delivery-app`)

| Feature | Source Code | Mocked Test | Live Backend | Physical Device | Overall Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Registration, Login (`RIDER` role), Approval** | `PASS` (Password box fixed) | `PASS` | `BLOCKED` (No approved `RIDER` credentials; KYC upload `NOT IMPLEMENTED`) | `NOT VERIFIED` | `PARTIAL` / `BLOCKED` |
| **Availability (`GET /riders/me`, `PATCH /riders/status`)** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Offers, Assignment, Accept/Reject** | `PASS` | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Pickup OTP (`PATCH /riders/orders/:id/pickup`)** | `PASS` (`{ pickupOtp }`, `/^\d{4}$/`) | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **GPS Upload (`PATCH /riders/location`) & Background Task** | `PASS` | `PASS` | `BLOCKED` (Uploaded to server, not broadcast to customer) | `NOT VERIFIED` | `PARTIAL` |
| **Delivery OTP (`PATCH /riders/orders/:id/complete`) & History** | `PASS` (`{ deliveryOtp }`, `/^\d{4}$/`) | `PASS` | `BLOCKED` | `NOT VERIFIED` | `BLOCKED` (Live) |
| **Earnings & Support** | `PASS` (Safe disabled UI) | `PASS` | `NOT IMPLEMENTED` (`/earnings`, `/partner/support/*` absent) | `NOT VERIFIED` | `NOT IMPLEMENTED` |

---

## 5. Admin and Super Admin Findings

- **Hosted Bundle (`https://app.zisti.in`):** Public HTML preloads `/assets/admin-portal-CNidn7AJ.js` (`VERIFIED`).
- **Admin Endpoints (`/api/admin/*`):** Probing `/admin/stats`, `/admin/users`, `/admin/partners`, `/admin/riders`, `/admin/orders`, `/admin/coupons`, `/admin/refunds`, `/admin/analytics` returned `HTTP 401` unauthenticated (`VERIFIED`, behind auth middleware).
- **Functional Verification (`ADMIN` / `SUPER_ADMIN`):** `BLOCKED` — no `ADMIN` or `SUPER_ADMIN` credentials and no `/root/zisti-app/backend` source access are available to verify approval, suspension, refund, coupon, or RBAC flows live.

---

## 6. Complete Order Lifecycle Diagram

```mermaid
flowchart LR
  C1["Customer Checkout\nPOST /api/orders/quote\nPOST /api/orders -> PLACED"] --> R1["Restaurant Poll\nGET /restaurants/my-orders"]
  R1 --> R2["Restaurant Accept\nPATCH /orders/:id/status\nACCEPTED / PREPARING"]
  R2 --> R3["Restaurant Ready (UNVERIFIED)\nPATCH /orders/:id/status\nREADY_FOR_PICKUP"]
  R3 --> R4["Handover (GAP: no pickupOtp UI)\nPATCH /orders/:id/handover"]
  R2 --> D1["Rider Offers\nGET /riders/orders\nPOST /riders/orders/:id/accept"]
  D1 --> D2["Rider Pickup\nPATCH /riders/orders/:id/pickup\n{ pickupOtp }"]
  D2 --> D3["In Transit\nOUT_FOR_DELIVERY\nPATCH /riders/location"]
  D3 --> D4["Rider Complete\nPATCH /riders/orders/:id/complete\n{ deliveryOtp } -> DELIVERED"]
  D4 --> S1["Customer Socket.IO\norder_status_updated / rider_assigned\n(No live GPS broadcast)"]
```

---

## 7. Backend API and Socket.IO Verification

- **Verified Live (`https://app.zisti.in`):** `GET /` (`200`), `GET /api/auth/me` (`401`), `GET /api/restaurants` (`200`), `GET /api/coupons` (`200`), `GET /socket.io/?EIO=4&transport=polling` (`200`).
- **Verified Live Missing (`404`):** `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `POST /api/auth/password/forgot`, `POST /api/auth/password/reset`, `PATCH /api/users/password`.
- **Socket.IO Rooms & Events (`VERIFIED FROM SOURCE`):** Customer emits `join_customer` (`userId`), listens for `order_status_updated` and `rider_assigned`. Restaurant and Delivery apps do not use Socket.IO; backend does not broadcast rider GPS coordinates to `customer_${userId}`.

---

## 8. Payment and Refund Findings

- **Payment (`PARTIAL`):** `COD` is the active default in `apps/customer-app/app/checkout.tsx`; online payment gateway (`IS_PAYMENT_GATEWAY_CONFIGURED`) is disabled in production.
- **Refunds (`BLOCKED` / `NOT IMPLEMENTED`):** No mobile refund-tracking or automated payment-gateway refund integration exists; order cancellation uses `PATCH /api/orders/:id/cancel`.

---

## 9. Security Findings (`PASS` on Mobile Client)

- **Role Isolation:** `CUSTOMER` JWT rejected with `HTTP 403` on `/api/restaurants/my-orders` and `/api/riders/orders` (`LIVE VERIFIED`).
- **Token Storage & Production Safety:** `expo-secure-store` across all 3 apps; `__DEV__`-gated mock data/OTP fallbacks; no hardcoded production credentials or direct DB connections in mobile code.

---

## 10. All Missing and Incomplete Functionality

1. **Backend:** SMS OTP login/reset routes, `PATCH /api/users/password`, live rider GPS Socket.IO broadcast, rider KYC upload, rider earnings/support APIs, verified `READY_FOR_PICKUP` & `pickupOtp` contract.
2. **Restaurant App:** `pickupOtp` display on `OrderCard.tsx` (`NOT IMPLEMENTED`).
3. **Customer App:** Online payment gateway (`COD` only), cloud-backed Meal Pass / Bulk Packages.

---

## 11. Prioritized Implementation Roadmap

1. **Verify Backend Order & OTP Contracts (`CRITICAL`):** Inspect `/root/zisti-app/backend` (or test with approved accounts) to confirm `READY_FOR_PICKUP` and `pickupOtp` exposure, and display `pickupOtp` in `apps/restaurant-app`.
2. **Add Missing Customer Auth Endpoints on Cloud Backend (`HIGH`):** Implement `PATCH /api/users/password`, `/api/auth/otp/send`, `/api/auth/otp/verify`, `/api/auth/password/forgot`, and `/api/auth/password/reset` in `/root/zisti-app/backend`.
3. **Execute Live Cross-App E2E Order & Physical Device QA (`HIGH`):** Run one full test order across `CUSTOMER`, `PARTNER`, `RIDER`, and `ADMIN` on physical Android/iOS devices.
4. **Enable Online Payments, Refunds & Live Rider GPS Broadcast (`MEDIUM`):** Integrate Razorpay/Stripe gateway + webhook refunds and emit rider GPS coordinates to `customer_${userId}`.

---

## 12. Exact Tests Executed and Results

- **TypeScript (`VERIFIED FROM SOURCE`, Exit Code `0`):**
  - `npx tsc -p apps/customer-app/tsconfig.json --noEmit` (`0`)
  - `npx tsc -p apps/restaurant-app/tsconfig.json --noEmit` (`0`)
  - `npx tsc -p apps/delivery-app/tsconfig.json --noEmit` (`0`)
- **All 17 Focused Mocked Suites (`MOCKED TEST`, Exit Code `0`):**
  - `run_customer_3b1_tests.cjs` – `run_customer_3b4_tests.cjs`, `run_customer_guest_fix_tests.cjs`, `run_customer_dual_auth_tests.cjs`, `run_customer_scratch_fix_tests.cjs`
  - `run_restaurant_4b1_tests.cjs` – `run_restaurant_4b4_tests.cjs`
  - `run_delivery_5b1_tests.cjs` – `run_delivery_5b5b_tests.cjs`
  - `run_phase_07d_reliability_tests.cjs`
- **Live Read-Only Cloud Checks (`LIVE VERIFIED`, Exit Code `0`):**
  - `https://app.zisti.in` -> `200`, `/api/auth/me` -> `401`, `/api/restaurants` -> `200`, `/api/coupons` -> `200`, `/socket.io/?EIO=4&transport=polling` -> `200`, `/api/admin/*` -> `401`.
