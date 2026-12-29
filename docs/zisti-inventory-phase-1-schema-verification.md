# ZISTI — PHASE 1: ACTUAL PRISMA SCHEMA VERIFICATION

**Date:** 2026-12-26  
**Compared Documents:**
1. Actual read-only schema: `/Users/sujithd.n/Desktop/zisti-schema-readonly.prisma`
2. Phase 1 proposal: `docs/zisti-inventory-phase-1-schema-proposal.md`

**Mode:** Strictly documentation-only review (no edits to `zisti-schema-readonly.prisma`, no application code edits, no database/migration/PM2/VPS commands, no OTP or Smart QR access).

---

## 1. Actual Schema Findings (`VERIFIED FROM ~/Desktop/zisti-schema-readonly.prisma`)

- **Datasource & Generator:** PostgreSQL (`DATABASE_URL`), `prisma-client-js`.
- **Scalar ID & Naming Conventions:**
  - Every model uses `id String @id @default(uuid())`.
  - No `@@map` or `@map` directives exist; PostgreSQL tables and columns use exact Prisma PascalCase/camelCase identifiers (e.g., `"Dish"`, `"Order"`, `"OrderItem"`, `"User"`).
  - Existing models use `createdAt DateTime @default(now())` without `updatedAt`.
- **Existing Enums:**
  - `UserRole`: `CUSTOMER`, `PARTNER`, `RIDER`, `ADMIN`, `SUPER_ADMIN`
  - `PartnerRole`: `RESTAURANT`, `RIDER`
  - `ApplicationStatus`: `PENDING`, `APPROVED`, `REJECTED`
  - `OrderStatus`: `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`
- **Relevant Models & Relations:**
  - **`Dish`:** `id`, `restaurantId` (`@@index([restaurantId])`), `restaurant` (default `Restrict`), `name`, `description?`, `price Float`, `image?`, `isVeg Boolean @default(true)`, `category String`, `rating Float @default(0)`, `inStock Boolean @default(true)`, `orderItems OrderItem[]`.
  - **`Order`:** `id`, `userId`, `user`, `restaurantId`, `restaurant`, `totalAmount Float`, `tipAmount Float @default(0)`, `status OrderStatus @default(PLACED)`, `address String`, `couponCode?`, `pickupOtp?`, `deliveryOtp?`, `riderId?`, `rider?`, `dispatchStatus String @default("NONE")`, `assignedAt?`, `offeredAt?`, `createdAt`, `items OrderItem[]`, `review Review?`. Indexes: `[userId]`, `[restaurantId]`, `[status]`, `[createdAt]`. *(Note: `Order` has no `cancellationReason` or `rejectionReason` column.)*
  - **`OrderItem`:** `id`, `orderId`, `order` (default `Restrict`), `dishId`, `dish` (default `Restrict`), `quantity Int`, `price Float`, `addons String?`. Indexes: `[orderId]`, `[dishId]`.
  - **Delete Rules:** `OrderItem`, `Order`, `Dish`, `ScratchReward`, `PartnerApplication` all use default `Restrict`/`NO ACTION`; only `Address` and `Review` use `onDelete: Cascade`.

---

## 2. Proposal Compatibility Table

| Proposal Item | Compatibility | Finding |
| :--- | :--- | :--- |
| **`String @id @default(uuid())` on new models** | **Compatible** | Matches all 10 existing models in `zisti-schema-readonly.prisma`. |
| **`Dish.stockQuantity` & `Dish.reservedQuantity` (`Int @default(0)`)** | **Partially Compatible** | Types match, but `inStock = true` dishes default to `0` if enforced immediately without opening-stock backfill or a tracking flag. |
| **`InventoryReservation` model & `@@unique([orderId, dishId])`** | **Adjustment Needed** | Missing inverse `reservations InventoryReservation[]` on `Order`; `onDelete: Cascade` on `Order` conflicts with `OrderItem`'s `Restrict` rule. |
| **`InventoryAdjustmentLog` model** | **Adjustment Needed** | `adminUserId` lacked a `@relation` to `User` (`User.id`), and `Dish` lacked the inverse `inventoryAdjustments InventoryAdjustmentLog[]` relation. |
| **PostgreSQL `CHECK` constraints** | **Compatible (with quoting)** | Raw SQL migration must quote `"Dish"`, `"stockQuantity"`, `"reservedQuantity"`, `"InventoryReservation"`, `"quantity"` to match unmapped PascalCase/camelCase identifiers. |
| **`OrderStatus`: `REJECTED`, `EXPIRED`, `READY_FOR_PICKUP`** | **Enum Change Required** | Confirmed: **none** of `REJECTED`, `EXPIRED`, or `READY_FOR_PICKUP` exist in `enum OrderStatus` today. |

---

## 3. Required Corrections to Phase 1 Proposal

1. **Add Missing Inverse Relations:**
   - Add `inventoryReservations InventoryReservation[]` to `Order`.
   - Add `inventoryAdjustments InventoryAdjustmentLog[]` to `Dish`.
   - Add `inventoryAdjustments InventoryAdjustmentLog[] @relation("AdminInventoryAdjustments")` to `User` and bind `InventoryAdjustmentLog.adminUserId` -> `User.id` (`onDelete: Restrict`).
2. **Align `InventoryReservation -> Order` `onDelete` Rule:**
   - Change `onDelete: Cascade` to `onDelete: Restrict` on `InventoryReservation.order` so `Order` deletion behavior matches `OrderItem` and preserves audit/financial integrity.
3. **Add Safe Legacy-Dish Tracking Flag (or Nullable Stock):**
   - Because existing `Dish` rows have `inStock = true` and no `stockQuantity`, either add `trackInventory Boolean @default(false)` on `Dish` (so existing `inStock = true` dishes continue ordering until partners set `stockQuantity`) OR perform an owner-approved opening-stock backfill before enabling reservation enforcement.
4. **Explicitly Account for `OrderStatus` Enum Expansion:**
   - Decide whether to add `REJECTED`, `EXPIRED`, `READY_FOR_PICKUP` to `enum OrderStatus` (note: `apps/restaurant-app` already sends `READY_FOR_PICKUP`, which is currently absent from `OrderStatus`!).

---

## 4. Proposed Final Prisma Model Snippets (Draft — Not Applied)

```prisma
enum InventoryReservationStatus {
  RESERVED
  COMMITTED
  RELEASED
  RESTORED
}

// Additions to existing User model:
//   inventoryAdjustments InventoryAdjustmentLog[] @relation("AdminInventoryAdjustments")

// Additions to existing Order model:
//   inventoryReservations InventoryReservation[]

// Additions to existing Dish model:
//   stockQuantity         Int                      @default(0)
//   reservedQuantity      Int                      @default(0)
//   trackInventory        Boolean                  @default(false)
//   reservations          InventoryReservation[]
//   inventoryAdjustments  InventoryAdjustmentLog[]

model InventoryReservation {
  id          String                     @id @default(uuid())
  orderId     String
  dishId      String
  quantity    Int
  status      InventoryReservationStatus @default(RESERVED)
  reservedAt  DateTime                   @default(now())
  expiresAt   DateTime
  committedAt DateTime?
  releasedAt  DateTime?
  restoredAt  DateTime?
  createdAt   DateTime                   @default(now())
  updatedAt   DateTime                   @updatedAt

  order       Order                      @relation(fields: [orderId], references: [id], onDelete: Restrict)
  dish        Dish                       @relation(fields: [dishId], references: [id], onDelete: Restrict)

  @@unique([orderId, dishId])
  @@index([status, expiresAt])
  @@index([dishId, status])
  @@index([orderId])
}

model InventoryAdjustmentLog {
  id            String   @id @default(uuid())
  dishId        String
  adminUserId   String
  deltaQuantity Int
  previousStock Int
  newStock      Int
  reason        String
  createdAt     DateTime @default(now())

  dish          Dish     @relation(fields: [dishId], references: [id], onDelete: Restrict)
  adminUser     User     @relation("AdminInventoryAdjustments", fields: [adminUserId], references: [id], onDelete: Restrict)

  @@index([dishId, createdAt])
  @@index([adminUserId, createdAt])
}
```

---

## 5. Migration Risks

1. **PostgreSQL `OrderStatus` Enum Irreversibility:** `ALTER TYPE "OrderStatus" ADD VALUE` cannot be rolled back inside a standard PostgreSQL transaction and cannot be removed without recreating the enum type.
2. **Unquoted Identifier Failure:** Because existing models use PascalCase/camelCase without `@@map`/`@map`, any unquoted SQL in `CHECK` constraints or `UPDATE` statements will fail in PostgreSQL (`dish` vs `"Dish"`).
3. **Zero-Stock Outage Risk:** If `stockQuantity Int @default(0)` is enforced without `trackInventory` or opening-stock backfill, all existing `inStock = true` dishes will immediately appear out of stock (`0`).

---

## 6. Remaining Owner Decisions (Required Before Phase 2)

1. **Opening-Stock Strategy:** Approve `trackInventory Boolean @default(false)` for gradual partner opt-in vs. a bulk opening-stock backfill value for existing `inStock = true` dishes.
2. **`OrderStatus` Enum Additions:** Approve adding `REJECTED`, `EXPIRED`, and `READY_FOR_PICKUP` to `enum OrderStatus` (resolving the existing `READY_FOR_PICKUP` gap with `apps/restaurant-app`).
3. **Order Reason Fields:** Confirm whether `Order` should also add optional `cancellationReason String?` / `rejectionReason String?` columns when `REJECTED` or `EXPIRED` is recorded.
