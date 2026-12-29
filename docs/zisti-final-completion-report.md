# ZISTI — Final Completion Report: Android QA, Production Readiness & Release

**Date:** 2026-12-28  
**Workspaces:** `/Users/sujithd.n/Desktop/Zisti` & `/Users/sujithd.n/Desktop/zisti-food-backend-dev`  
**Production Target:** `https://app.zisti.in/api`

---

## Executive Status Matrix (`PASS` / `FAIL` / `BLOCKED`)

| Phase | Requirement | Status | Evidence |
|---|---|---|---|
| **Phase 1** | Android SDK, `ANDROID_HOME`, `PATH`, `adb`, Java, `aapt2` configured | `PASS` | `ANDROID_HOME=/opt/homebrew/share/android-commandlinetools` in `~/.zshrc`; `adb 37.0.3`, `Java 21.0.6`, `aapt2 2.20` verified |
| **Phase 1** | Connected physical Android devices (`adb devices -l`) | `BLOCKED` | `List of devices attached` is empty; only `cvirms_test_avd` (CVIRMS, off-limits) exists |
| **Phase 2** | Three-app TypeScript (`tsc --noEmit`) & 17 mocked regression suites | `PASS` | `THREE_APPS_TSC_OK`, `MOBILE_17_SUMMARY: PASS=17 FAIL=0` |
| **Phase 2** | Isolated local PostgreSQL 18 backend & cross-app E2E suite (`vitest run`) | `PASS` | `6/6` test files, `28/28` tests passed (`cross_app_e2e.test.ts`, `inventory.test.ts`, `security.test.ts`, `rider.test.ts`, `orders.test.ts`, `pricing.test.ts`) |
| **Phase 2** | Physical-device UI QA (Customer, Restaurant, Delivery Partner) | `BLOCKED` | No physical Android device attached |
| **Phase 3** | Production vs local Prisma schema diff, migration SQL & backup/rollback plan | `PASS` | 88-line `prisma migrate diff` SQL generated; `trackInventory=false` default verified |
| **Phase 3** | 20-dish opening-stock verification & admin stock-entry checklist | `PASS` | All 20 live dishes enumerated from `GET https://app.zisti.in/api/restaurants`; `0/20` tracked (`trackInventory=false`) |
| **Phase 3** | Production DB migration execution & stock writes | `BLOCKED` | Awaiting explicit owner approval (prohibited without approval) |
| **Phase 4** | Production health, Socket.IO, public & auth-guarded read-only checks | `PASS` | `/`, `/api/health`, `/api/restaurants`, `/api/coupons`, `/socket.io/` -> `HTTP 200`; `/api/auth/me`, `/api/orders/my-orders`, `/api/restaurants/my-orders`, `/api/riders/orders`, `/api/admin/dashboard` -> `HTTP 401` |
| **Phase 4** | Live production E2E test order | `BLOCKED` | Awaiting explicit owner approval & dedicated test accounts |
| **Phase 5** | All 3 apps at `versionCode: 4`, `autoIncrement: false`, `appVersionSource: "local"` | `PASS` | Verified in `app.json` & `eas.json` for Customer, Restaurant, Delivery |
| **Phase 5** | Play Console live `versionCode` check | `BLOCKED` | No Play Console API/session configured locally (highest EAS `.aab` so far is `vc3`) |
| **Phase 5** | EAS quota check & `versionCode: 4` `.aab` build | `BLOCKED` | `sujith22s-team` Free-plan Android quota exhausted until **Fri Jan 01 2027** |

---

## Phase 1 — Android Environment

- Configured `~/.zshrc` with:
  - `ANDROID_HOME=/opt/homebrew/share/android-commandlinetools`
  - `ANDROID_SDK_ROOT=/opt/homebrew/share/android-commandlinetools`
  - `PATH` including `platform-tools`, `emulator`, and `build-tools/36.0.0` (latest installed)
- Verified tools: `adb 1.0.41 (37.0.3-16887417)`, `Java 21.0.6`, `aapt2 2.20-15087165`.
- `adb devices -l`: **0 physical devices attached**. `cvirms_test_avd` left untouched per CVIRMS restriction.

---

## Phase 3 — Production Migration SQL (Review-Only) & 20-Dish Opening-Stock Checklist

Generated via `prisma migrate diff` from `zisti-schema-readonly.prisma` to `zisti-food-backend-dev/prisma/schema.prisma`:
- Adds `OrderStatus` values: `READY_FOR_PICKUP`, `REJECTED`, `EXPIRED`.
- Adds `InventoryReservationStatus` enum (`RESERVED`, `COMMITTED`, `RELEASED`, `RESTORED`).
- Adds `Dish.trackInventory` (`DEFAULT false`), `Dish.stockQuantity` (`DEFAULT 0`), `Dish.reservedQuantity` (`DEFAULT 0`).
- Adds `Order.rejectionReason`, `Order.cancellationReason`, `Order.expiryReason`, `Order.idempotencyKey`, and `@@unique([userId, idempotencyKey])`.
- Creates `InventoryReservation` (`@@unique([orderId, dishId])`, `onDelete: Restrict`) and `InventoryAdjustmentLog` (`onDelete: Restrict`).
- **Backup before migration:** `pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > zisti_pre_inventory_backup_$(date +%Y%m%d_%H%M%S).dump`
- **Rollback:** Revert backend code and restore from `pg_dump` snapshot (`pg_restore`).

### Admin Opening-Stock Checklist (All 20 Live Dishes — `trackInventory=false` by default)

| # | Restaurant | Dish | Dish ID | Live `inStock` | Post-Migration `trackInventory` | Admin Action |
|---|---|---|---|---|---|---|
| 1 | Indiranagar Cafe | Avocado Sourdough Toast | `fcdf96b0-48e2-4f0d-a6fc-9cd203962c68` | `true` | `false` (default) | Set opening stock before enabling |
| 2 | Indiranagar Cafe | Blueberry Cheesecake Slice | `39cb13e4-51fa-49d2-a831-d9232fed6099` | `true` | `false` (default) | Set opening stock before enabling |
| 3 | Indiranagar Cafe | South Indian Filter Coffee | `07ffd76c-4e7d-495a-9aaf-4256b537ad31` | `true` | `false` (default) | Set opening stock before enabling |
| 4 | Spicy Biryani House | Chicken Dum Biryani | `22222222-2222-4222-8222-222222222101` | `true` | `false` (default) | Set opening stock before enabling |
| 5 | Spicy Biryani House | Hyderabadi Veg Biryani | `22222222-2222-4222-8222-222222222102` | `true` | `false` (default) | Set opening stock before enabling |
| 6 | Spicy Biryani House | Mirchi Ka Salan | `22222222-2222-4222-8222-222222222104` | `true` | `false` (default) | Set opening stock before enabling |
| 7 | Spicy Biryani House | Mutton Ghee Roast Biryani | `22222222-2222-4222-8222-222222222103` | `true` | `false` (default) | Set opening stock before enabling |
| 8 | Pizza Corner | Cheesy Garlic Breadsticks | `22222222-2222-4222-8222-222222222204` | `true` | `false` (default) | Set opening stock before enabling |
| 9 | Pizza Corner | Farmhouse Pizza | `22222222-2222-4222-8222-222222222202` | `true` | `false` (default) | Set opening stock before enabling |
| 10 | Pizza Corner | Margherita Pizza | `22222222-2222-4222-8222-222222222201` | `true` | `false` (default) | Set opening stock before enabling |
| 11 | Pizza Corner | Spicy Pepperoni Pizza | `22222222-2222-4222-8222-222222222203` | `true` | `false` (default) | Set opening stock before enabling |
| 12 | Koramangala Burgers | Classic Smash Chicken Burger | `adae0e01-f348-4652-a9c8-9012c8caaae4` | `true` | `false` (default) | Set opening stock before enabling |
| 13 | Koramangala Burgers | Crispy Paneer Burger | `ca1db283-53db-4887-a82c-eb93a0799bad` | `true` | `false` (default) | Set opening stock before enabling |
| 14 | Koramangala Burgers | Peri-Peri Loaded Fries | `6dd55ae1-bc66-4f05-bbf5-00adc809f008` | `true` | `false` (default) | Set opening stock before enabling |
| 15 | Kachohalli Darshini | Filter Coffee | `3b8c7ef0-e67b-4229-927c-c0f8a858048f` | `true` | `false` (default) | Set opening stock before enabling |
| 16 | Kachohalli Darshini | Idli Vada Combo | `ab9d7723-d2d0-49f7-aaea-80a40f54af57` | `true` | `false` (default) | Set opening stock before enabling |
| 17 | Kachohalli Darshini | Masala Dosa | `04efec4e-ab18-47a4-a593-fde69e721217` | `true` | `false` (default) | Set opening stock before enabling |
| 18 | Herohalli Biryani Point | Chicken Biryani | `f918c408-3262-41ab-8b45-1e230aaabbf9` | `true` | `false` (default) | Set opening stock before enabling |
| 19 | Herohalli Biryani Point | Gobi Manchurian | `e1b0decb-6ae4-4ae3-a795-c103a3e3fbed` | `true` | `false` (default) | Set opening stock before enabling |
| 20 | Herohalli Biryani Point | Mutton Biryani | `73f72551-0917-4082-88c3-0e59cba28c24` | `true` | `false` (default) | Set opening stock before enabling |

---

## Phase 5 — Verified `.aab` Paths & `versionCode: 4` Readiness

- **Release Folder Prepared for `versionCode: 4`:** `/Users/sujithd.n/Desktop/Zisti-Release-v1.0.0-vc4/` ([build-and-verify-vc4.sh](file:///Users/sujithd.n/Desktop/Zisti-Release-v1.0.0-vc4/build-and-verify-vc4.sh)) — ready to execute on **Fri Jan 01 2027** (when EAS Free-plan quota resets) or immediately upon EAS Starter upgrade.
- **Verified Existing Signed `.aab` Files (`versionCode: 3`, `jarsigner -verify` -> `jar verified.`):**
  - Customer (`com.zisti.customer`): `/Users/sujithd.n/Desktop/zisti-customer-v1.0.0-vc3.aab` (62 MB, Build `13bb29df-7d83-4a0f-8ee4-0705c357b97c`)
  - Restaurant (`com.zisti.restaurant`): `/Users/sujithd.n/Desktop/zisti-restaurant-v1.0.0-vc3.aab` (53 MB, Build `9f91ae59-87dd-4aef-b11c-a2966fabbb20`)
  - Delivery Partner (`com.zisti.delivery`): `/Users/sujithd.n/Desktop/zisti-delivery-v1.0.0-vc3.aab` (57 MB, Build `662400c9-8095-4b57-a4e2-090656619147`)
