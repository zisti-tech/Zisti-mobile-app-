# Zisti Cloud Backend API Contract Matrix (`/root/zisti-app/backend`)

**Inspected Server Process:** `zisti-backend` (`pm2`, cwd: `/root/zisti-app/backend`, entry: `dist/index.js`)  
**Database:** PostgreSQL via Prisma (`@prisma/client ^6.19.3`)  
**Models:** `User`, `Address`, `PartnerApplication`, `Restaurant`, `Dish`, `Order`, `OrderItem`, `ScratchReward`, `Coupon`, `Review`, `Rider`

---

## A. Observed Cloud Endpoints by Domain

| Domain | Method & Path | Auth / Role | Mobile Consumer | Implementation Status on Cloud |
|---|---|---|---|---|
| **Auth** | `POST /api/auth/register` | Public (rate-limited) | Customer, Restaurant | **IMPLEMENTED** |
| **Auth** | `POST /api/auth/login` | Public (rate-limited) | All 3 Apps | **IMPLEMENTED** |
| **Auth** | `POST /api/auth/verify-otp` | Public (rate-limited) | Customer, Delivery | **PARTIAL** — Hardcodes `otp === "123456"`; no `/otp/send` or SMS provider |
| **Auth** | `GET /api/auth/me` | `authMiddleware` | All 3 Apps | **IMPLEMENTED** |
| **Auth** | `POST /api/auth/password/forgot`, `/reset`, `/email/verify`, `/refresh`, `/logout` | N/A | Customer, Restaurant | **MISSING** on cloud |
| **Users** | `GET/PATCH /api/users/profile` | `authMiddleware` | Customer | **IMPLEMENTED** |
| **Users** | `GET/POST /api/users/addresses`, `PATCH/DELETE /api/users/addresses/:id` | `authMiddleware` | Customer | **IMPLEMENTED** |
| **Partners** | `POST /api/partners/apply` | Public (10/hr limit) | Restaurant, Delivery | **PARTIAL** — Queues `SendPartnerCredentials` to `p-queue` `console.log` stub (no email/SMS) |
| **Partners** | `GET /api/partners/applications`, `PATCH /api/partners/applications/:id` | `ADMIN` / `SUPER_ADMIN` | Admin Portal | **IMPLEMENTED** |
| **Restaurants** | `GET /api/restaurants`, `GET /api/restaurants/:id` | Public | Customer | **IMPLEMENTED** |
| **Restaurants** | `GET/PATCH /api/restaurants/my-restaurant`, `PATCH /my-restaurant/status` | `PARTNER` | Restaurant | **IMPLEMENTED** |
| **Restaurants** | `GET /api/restaurants/my-payout-summary`, `GET /api/restaurants/my-orders` | `PARTNER` | Restaurant | **IMPLEMENTED** |
| **Restaurants** | `POST /api/restaurants/dishes`, `PATCH/DELETE /api/restaurants/dishes/:id` | `PARTNER` | Restaurant | **IMPLEMENTED** (no image upload endpoint on cloud; Cloudinary keys in `.env` unused in routes) |
| **Restaurants** | `GET /api/restaurants/:id/reviews` | Public | Customer, Restaurant | **IMPLEMENTED** |
| **Reviews** | `POST /api/reviews` | `CUSTOMER` | Customer | **IMPLEMENTED** (no restaurant reply endpoint exists) |
| **Coupons & Scratch** | `GET /api/coupons`, `POST /api/coupons/validate`, `GET /api/scratch/current`, `POST /api/scratch/claim`, `POST /api/scratch/validate` | Public / `authMiddleware` | Customer | **IMPLEMENTED** |
| **Orders** | `POST /api/orders/quote`, `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/:id` | `authMiddleware` | Customer | **IMPLEMENTED** |
| **Orders** | `PATCH /api/orders/:id/cancel`, `POST /api/orders/:id/cancel` | `authMiddleware` / `CUSTOMER` | Customer | **IMPLEMENTED** |
| **Orders** | `PATCH /api/orders/:id/status`, `/handover`, `/complete` | `PARTNER` | Restaurant | **IMPLEMENTED** (generates 4-digit `pickupOtp` & `deliveryOtp` on order) |
| **Riders** | `GET /api/riders/me`, `PATCH /api/riders/status`, `PATCH /api/riders/location` | `RIDER` | Delivery | **IMPLEMENTED** |
| **Riders** | `GET /api/riders/orders`, `POST /api/riders/orders/:id/accept`, `POST /api/riders/orders/:id/reject`, `PATCH /api/riders/orders/:id/pickup`, `PATCH /api/riders/orders/:id/complete` | `RIDER` | Delivery | **IMPLEMENTED** (lacks earnings, payouts, KYC docs, push tokens, SOS/support) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/*` | `ADMIN` / `SUPER_ADMIN` | Admin Portal | **IMPLEMENTED** (includes `assign-rider`, `reset-password`, `restaurant-requests`) |
