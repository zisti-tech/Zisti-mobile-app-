# ZISTI — Prompt 3: Final QA & Android Production Release Report

**Date:** 2026-12-28  
**Workspace:** `/Users/sujithd.n/Desktop/Zisti` & `/Users/sujithd.n/Desktop/zisti-food-backend-dev`  
**EAS Account / Owner:** `sujith.d.n` (`Admin` on `sujith22s-team`)  
**API Target:** `https://app.zisti.in/api`

---

## 1. Android `.aab` Build Status & Deliverables

### Existing Signed Production `.aab` Files (Built `2026-12-28 10:27 IST`, `versionCode: 3`)

These three signed production `.aab` files were built and verified earlier today (`zipfile.ZipFile.testzip()` -> `bad: None`):

| App | Package ID | Version / Build | EAS Build ID | Verified Desktop Path | Size |
|---|---|---|---|---|---|
| **Customer App** | `com.zisti.customer` | `1.0.0` (`versionCode: 3`) | `13bb29df-7d83-4a0f-8ee4-0705c357b97c` | `/Users/sujithd.n/Desktop/zisti-customer-v1.0.0-vc3.aab` | 62 MB |
| **Restaurant App** | `com.zisti.restaurant` | `1.0.0` (`versionCode: 3`) | `9f91ae59-87dd-4aef-b11c-a2966fabbb20` | `/Users/sujithd.n/Desktop/zisti-restaurant-v1.0.0-vc3.aab` | 53 MB |
| **Delivery Partner App** | `com.zisti.delivery` | `1.0.0` (`versionCode: 3`) | `662400c9-8095-4b57-a4e2-090656619147` | `/Users/sujithd.n/Desktop/zisti-delivery-v1.0.0-vc3.aab` | 57 MB |

### New `versionCode: 4` Builds (Including Prompt 2 Fixes) — `BLOCKED`

- **Reason:** EAS returned:  
  `This account has used its Android builds from the Free plan this month, which will reset in 3 days (on Fri Jan 01 2027).` (`https://expo.dev/accounts/sujith22s-team/settings/billing`)
- **Local Gradle Fallback:** `BLOCKED` — Android Studio / Android SDK (`adb`, `emulator`) are not installed on this MacBook.
- **Note:** `app.json` in all three apps is already bumped to `versionCode: 4`, ready to build immediately once the EAS quota resets (Jan 1, 2027) or the `sujith22s-team` plan is upgraded.

---

## 2. Final QA & Cross-App E2E Test Results

### A. Isolated PostgreSQL 18 Backend + Cross-App E2E Suite (`vitest run` — **6/6 files, 28/28 tests PASSED**)

| Scenario | Test File | Result |
|---|---|---|
| Complete E2E lifecycle (Customer places order -> Restaurant accepts -> Prepares -> Rider accepts -> Pickup OTP -> Delivery OTP -> Delivered -> Customer history & Restaurant payout summary) | `tests/cross_app_e2e.test.ts` | `PASS` |
| Simultaneous last-item ordering (`stockQuantity: 1`, 2 concurrent customers -> `201` + `409`, zero overselling) | `tests/inventory.test.ts` | `PASS` |
| Restaurant rejection & 15-minute `PLACED` expiry (`expirePlacedOrders`) | `tests/inventory.test.ts` | `PASS` |
| Customer cancellation (`PLACED` allowed + stock released; `ACCEPTED` blocked `400`; `restockConfirmed` pre-prep cancel restores stock) | `tests/inventory.test.ts`, `tests/orders.test.ts` | `PASS` |
| Duplicate requests & idempotency (`Idempotency-Key` concurrent & sequential replay `200`, transaction rollback on multi-item stock failure) | `tests/inventory.test.ts` | `PASS` |
| Seasonal coupon fetch, min-order eligibility (`400` below `minOrderValue`), and expired coupon rejection (`400`) | `tests/inventory.test.ts`, `tests/cross_app_e2e.test.ts` | `PASS` |
| Incorrect pickup OTP & incorrect delivery OTP verification (`400`) | `tests/cross_app_e2e.test.ts` | `PASS` |
| Authentication, RBAC (`CUSTOMER`, `PARTNER`, `RIDER`, `ADMIN`, `SUPER_ADMIN`) & rider waterfall dispatch | `tests/security.test.ts`, `tests/rider.test.ts` | `PASS` |
| Server-side quote & GST/fee pricing calculations | `tests/pricing.test.ts` | `PASS` |

### B. Mobile Static, Bundle & Regression Checks

| App | `tsc --noEmit` | `expo config --type public` | `expo export --platform android` | Focused Mocked Suites |
|---|---|---|---|---|
| **Customer App** (`com.zisti.customer`) | `PASS` | `PASS` | `PASS` | `PASS` (7/7) |
| **Restaurant App** (`com.zisti.restaurant`) | `PASS` | `PASS` | `PASS` | `PASS` (4/4) |
| **Delivery Partner App** (`com.zisti.delivery`) | `PASS` | `PASS` | `PASS` | `PASS` (5/5) + `phase_07d_reliability` (1/1) |

---

## 3. Open Defects & Release Blockers

1. **EAS Monthly Free-Plan Quota Exhausted (`BLOCKED` for `versionCode: 4` `.aab`s):** `sujith22s-team` reached its monthly Free-plan Android build limit; `versionCode: 3` `.aab`s are on Desktop, while `versionCode: 4` (with Prompt 2 fixes) awaits quota reset on **2027-01-01** or plan upgrade.
2. **Physical Device / Emulator Native UI QA (`BLOCKED`):** `adb` and Android `emulator` are not installed locally, and no physical device is attached.
3. **Live VPS Database Migration (`BLOCKED` by Safety Rules):** Live VPS (`https://app.zisti.in/api`) still uses the pre-inventory schema (`zisti-schema-readonly.prisma`) until the owner deploys `zisti-food-backend-dev` and applies the Prisma migration.
4. **OTP / Password Reset Endpoints (`BLOCKED`):** Live VPS returns `404` on `/auth/otp/*`, `/auth/password/*`, and `/users/password` (OTP module paused).

---

## 4. Explicit Release Recommendation (`PASS` / `FAIL` / `BLOCKED`)

| Application | Code & Local Verification | `.aab` Artifact Status | Play Store Production Release Recommendation |
|---|---|---|---|
| **Customer App** (`com.zisti.customer`) | `PASS` | `versionCode: 3` on Desktop (`versionCode: 4` `BLOCKED` by EAS quota) | **`BLOCKED`** — Rebuild `versionCode: 4` after EAS quota reset/upgrade, deploy backend inventory migration, and run physical-device smoke QA before Play Console rollout. |
| **Restaurant App** (`com.zisti.restaurant`) | `PASS` | `versionCode: 3` on Desktop (`versionCode: 4` `BLOCKED` by EAS quota) | **`BLOCKED`** — `versionCode: 4` contains the `OUT_FOR_DELIVERY` handover fix (`versionCode: 3` used `handoverOrder()` without `pickupOtp`); rebuild `versionCode: 4` + run device smoke QA before Play Console rollout. |
| **Delivery Partner App** (`com.zisti.delivery`) | `PASS` | `versionCode: 3` on Desktop (`versionCode: 4` `BLOCKED` by EAS quota) | **`BLOCKED`** — `versionCode: 4` contains `latitude/longitude` pickup coordinate & `EXPIRED` status fixes; rebuild `versionCode: 4` + run device GPS/OTP smoke QA before Play Console rollout. |
