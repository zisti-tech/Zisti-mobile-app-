# ZISTI — Final Three Remaining Verification Tasks Report

**Date:** 2026-12-28  
**Production Target:** `https://app.zisti.in` / `https://app.zisti.in/api`  
**Local Backend Reference:** `/Users/sujithd.n/Desktop/zisti-food-backend-dev`  
**Production Schema Reference (Read-Only):** `/Users/sujithd.n/Desktop/zisti-schema-readonly.prisma`

---

## 1. Physical-Device QA Reports

**Environment Check (`2026-12-28`):**
- `which adb` -> `adb not found`
- `which emulator` -> `emulator not found`
- `/Applications/Android Studio.app` is present, but Android SDK platform-tools/emulator are not configured on `PATH` and **no physical Android device is connected**.

Because no physical Android/iOS device is available, **all physical-device UI tests are `BLOCKED`** (emulator tests are never substituted for physical-device tests).

### 1A. Customer App Physical-Device QA (`apps/customer-app`, `com.zisti.customer`)
| Test Area | Result | Notes |
|---|---|---|
| Login & Registration UI | `BLOCKED` | No physical Android device / `adb` available |
| Location / GPS Permission & 15 km Discovery | `BLOCKED` | No physical Android device / `adb` available |
| Cart, Seasonal Coupons & Checkout Placement | `BLOCKED` | No physical Android device / `adb` available |
| Live Order Tracking, Notifications & Recovery | `BLOCKED` | No physical Android device / `adb` available |

### 1B. Restaurant App Physical-Device QA (`apps/restaurant-app`, `com.zisti.restaurant`)
| Test Area | Result | Notes |
|---|---|---|
| Partner Login & Profile | `BLOCKED` | No physical Android device / `adb` available |
| Menu & Inventory Controls | `BLOCKED` | No physical Android device / `adb` available |
| Incoming Orders, Accept/Reject & Handover | `BLOCKED` | No physical Android device / `adb` available |
| Network Interruption & App Recovery | `BLOCKED` | No physical Android device / `adb` available |

### 1C. Delivery Partner App Physical-Device QA (`apps/delivery-app`, `com.zisti.delivery`)
| Test Area | Result | Notes |
|---|---|---|
| Rider Login, Online Toggle & GPS Permission | `BLOCKED` | No physical Android device / `adb` available |
| Delivery Offer Acceptance & Navigation | `BLOCKED` | No physical Android device / `adb` available |
| Pickup OTP & Delivery OTP (incl. Invalid OTP) | `BLOCKED` | No physical Android device / `adb` available |
| Background Location, Notifications & Recovery | `BLOCKED` | No physical Android device / `adb` available |

---

## 2. Production Database Compatibility Report (Read-Only Diff)

Compared `/Users/sujithd.n/Desktop/zisti-schema-readonly.prisma` (production) against `/Users/sujithd.n/Desktop/zisti-food-backend-dev/prisma/schema.prisma` (locally tested):

| Schema Element | Production (`zisti-schema-readonly.prisma`) | Local Tested (`prisma/schema.prisma`) | Compatibility & Impact |
|---|---|---|---|
| `enum OrderStatus` | `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` | Adds `READY_FOR_PICKUP`, `REJECTED`, `EXPIRED` | Additive enum values; safe for existing rows |
| `enum InventoryReservationStatus` | Absent | `RESERVED`, `COMMITTED`, `RELEASED`, `RESTORED` | New enum; no impact on existing tables |
| `Dish` columns | `inStock Boolean @default(true)` | Adds `trackInventory Boolean @default(false)`, `stockQuantity Int @default(0)`, `reservedQuantity Int @default(0)` | **Safe:** `trackInventory` defaults to `false`, so existing dishes remain orderable immediately after migration |
| `Order` columns & constraints | No `idempotencyKey` or reason columns | Adds `rejectionReason?`, `cancellationReason?`, `expiryReason?`, `idempotencyKey?`, `@@unique([userId, idempotencyKey])` | Nullable columns + unique index on `(userId, idempotencyKey)` (PostgreSQL allows multiple `NULL`s) |
| `InventoryReservation` | Absent | New table with `@@unique([orderId, dishId])`, `@@index([status, expiresAt])`, `@@index([dishId])`, `onDelete: Restrict` | Additive table; `Restrict` prevents accidental `Order`/`Dish` deletion |
| `InventoryAdjustmentLog` | Absent | New audit table with `@@index([dishId, createdAt])`, `@@index([adminUserId, createdAt])`, `onDelete: Restrict` | Additive table; preserves audit trail |

### Migration Risks, Backup & Rollback
- **Risks:**
  1. `ALTER TYPE "OrderStatus" ADD VALUE ...` must run outside a multi-statement transaction on older PostgreSQL versions or via Prisma's generated migration SQL.
  2. Existing `Dish` rows will have `stockQuantity = 0` and `trackInventory = false` until partners/admins set opening stock and enable `trackInventory = true`.
- **Mandatory Backup Before Migration:**
  `pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > zisti_pre_inventory_backup_$(date +%Y%m%d_%H%M%S).dump`
- **Rollback Steps:**
  1. Stop/revert backend code to the pre-inventory commit.
  2. Restore from the `pg_dump` snapshot (`pg_restore`) if schema rollback is required (preferred over dropping enum values in PostgreSQL).

---

## 3. Opening-Stock Verification Report

Inspected live production catalog via safe read-only `GET https://app.zisti.in/api/restaurants` on `2026-12-28`:

- **Approved Live Restaurants:** `6` (including `Indiranagar Cafe`, `Spicy Biryani House`, etc.)
- **Live Dishes:** `20` total (`inStock: 20`, `outOfStock: 0`)
- **Inventory-Tracked Dishes (`trackInventory === true`):** **`0 / 20`** (`trackInventory`, `stockQuantity`, and `reservedQuantity` are not yet present in the live production schema/API).
- **Action Required After Migration:** For every dish where `trackInventory` will be enabled, an `ADMIN`/`SUPER_ADMIN` must first record an opening physical `stockQuantity` via `setDishPhysicalStock()` before flipping `trackInventory = true` so `inStock: true` dishes are not blocked at `0` stock.

---

## 4. Cross-App End-to-End Production Verification Report

### A. Executed Safe Read-Only Checks (`2026-12-28`)

| Endpoint | Expected | Actual | Result |
|---|---|---|---|
| `GET https://app.zisti.in` | `200` | `HTTP 200` | `PASS` |
| `GET https://app.zisti.in/api/health` | `200` | `HTTP 200` | `PASS` |
| `GET https://app.zisti.in/api/restaurants` | `200` (list) | `HTTP 200` (6 restaurants, 20 dishes) | `PASS` |
| `GET https://app.zisti.in/api/coupons` | `200` (list) | `HTTP 200` (`WELCOME50`, `FEAST20`, `ZISTI100`) | `PASS` |
| `GET https://app.zisti.in/socket.io/?EIO=4&transport=polling` | `200` | `HTTP 200` | `PASS` |
| `GET https://app.zisti.in/api/auth/me` (unauth) | `401` | `HTTP 401` | `PASS` |
| `GET https://app.zisti.in/api/orders/my-orders` (unauth) | `401` | `HTTP 401` | `PASS` |
| `GET https://app.zisti.in/api/restaurants/my-orders` (unauth) | `401` | `HTTP 401` | `PASS` |
| `GET https://app.zisti.in/api/riders/orders` (unauth) | `401` | `HTTP 401` | `PASS` |
| `GET https://app.zisti.in/api/admin/dashboard` (unauth) | `401` | `HTTP 401` | `PASS` |

### B. Safe Production Smoke-Test Plan (`BLOCKED` — Pending Explicit Approval & Test Accounts)

No real orders, payments, or stock mutations were executed. Once approved:
1. **Required Test Accounts:** 1 dedicated `CUSTOMER`, 1 approved `PARTNER` owning a test/sandbox restaurant (`isOnline: true`), and 1 approved `RIDER` (`isOnline: true`, `isAvailable: true`, within 2 km of the test restaurant).
2. **Permissions:** Customer location (`ACCESS_FINE_LOCATION`); Rider location + background location + notifications (`ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `POST_NOTIFICATIONS`).
3. **Smoke Flow (`Customer -> Restaurant -> Delivery Partner -> Customer`):**
   - Customer discovers test restaurant -> applies `WELCOME50` -> places 1 COD/test order (`idempotencyKey` set).
   - Restaurant accepts (`ACCEPTED`) -> marks `PREPARING` -> marks `OUT_FOR_DELIVERY`.
   - Rider receives offer -> accepts -> enters `pickupOtp` -> enters invalid `deliveryOtp` (expect `400`) -> enters valid `deliveryOtp` (`DELIVERED`).
   - Customer verifies order history shows `DELIVERED`.

---

## 5. Exact Remaining Actions Before Play Store Release

1. **Wait for EAS Quota Reset (Fri Jan 01 2027)** or upgrade `sujith22s-team`, then run `/Users/sujithd.n/Desktop/Zisti-Release-v1.0.0-vc4/build-and-verify-vc4.sh` to generate the `versionCode: 4` `.aab`s.
2. **Verify Google Play Console `versionCode`** for `com.zisti.customer`, `com.zisti.restaurant`, and `com.zisti.delivery` is `< 4`.
3. **Take `pg_dump` Backup & Deploy Backend Inventory Migration** to the Zisti VPS (after owner approval), then backfill opening `stockQuantity` before enabling `trackInventory = true`.
4. **Run Physical-Device Smoke QA** on real Android devices for all three `versionCode: 4` builds using dedicated test accounts.
