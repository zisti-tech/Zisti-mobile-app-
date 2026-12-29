# ZISTI — Automated Three-App Device QA Report (`zisti_qa_avd`)

**Date:** 2026-12-28  
**Emulator Used:** Clean dedicated AVD `zisti_qa_avd` (`android-34`, `google_apis;arm64-v8a`, `emulator-5556`, resized to `720x1600` / `320dpi`). **`cvirms_test_avd` was NOT touched.**  
**Safety Compliance:** Zero production orders, zero payments, zero production DB writes/migrations, zero PM2/VPS commands, zero changes to OTP/Smart QR/CVIRMS, and zero EAS signing/build changes.  
**Honesty Notice:** Emulator tests **do not** prove physical-device hardware behaviour (real GPS chip, thermal/OEM background limits, push delivery, real camera/touch). No physical Android device was attached.

---

## 1. Test Environment & Build Honesty Note

- **Installed APKs tested on `zisti_qa_avd`:** Existing pre-built APKs from Desktop (`/Users/sujithd.n/Desktop/zisti-customer.apk`, `zisti-restaurant.apk`, `zisti-delivery.apk`, built Dec 23–25 pointing to `https://app.zisti.in/api`). Used strictly for **read-only UI, navigation, permission, offline-resilience, and crash/logcat verification** (zero orders/accounts created).
- **Local NDK APK Recompilation of Dec 28 source (`BLOCKED`):** Full local Gradle/CMake C++ compilation of `apps/customer-app` under Rosetta 2 `darwin-x86_64` NDK on this **8 GB RAM** MacBook triggered heavy swap thrashing (`490M+` swapins/swapouts with 10 simultaneous `clang++` processes) and was stopped cleanly (`apps/customer-app/android/` removed). The Dec 28 source fixes (`idempotencyKey`, `OUT_FOR_DELIVERY`, `latitude`/`longitude`, `EXPIRED`) were verified via TypeScript, 17 focused mobile regression suites, `expo export --platform android`, and the isolated PostgreSQL 18 backend/E2E suite (`vitest run`).

---

## 2. Per-App Native Emulator QA Results (`PASS` / `FAIL` / `BLOCKED`)

### A. Customer App (`com.zisti.customer`)
| Test Case | Status | Evidence / Screenshot |
|---|---|---|
| Install & launch (`com.zisti.customer/.MainActivity`) | `PASS` | Installed cleanly; 0 `ReactNativeJS:E` / `AndroidRuntime:E` errors |
| Onboarding screen (`Sign Up`, `Log In`, `Continue as Guest →`) | `PASS` | [cust_clean.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/cust_clean.png) |
| Location permission grant (`ACCESS_FINE_LOCATION`, GPS set `12.9719, 77.6412`) | `PASS` | Granted via `pm grant`; `emu geo fix` `OK` |
| Guest login → Home screen (no white screen / no `status` crash) | `PASS` | [cust_guest_home.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/cust_guest_home.png) — renders header, search, hero banner, Scratch & Win banner, Meal Pass carousel, categories, bottom tabs |
| Offline network interruption (`svc wifi/data disable` + pull-to-refresh) | `PASS` | [cust_offline.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/cust_offline.png) — 0 JS/native crashes; UI stayed intact |
| Minor UI polish finding on `360dp` (`720x1600`) | `FAIL` (Minor) | Hero banner headline/subtitle truncate (`"Fresh Indian M..."`, `"Prepared hot by local kitc..."`) in `cust_guest_home.png` |
| Live checkout / order placement / tracking on emulator UI | `BLOCKED` | Disabled against prod API (no prod orders allowed) and local NDK build of Dec 28 source blocked by 8 GB RAM swap thrashing |

### B. Restaurant App (`com.zisti.restaurant`)
| Test Case | Status | Evidence / Screenshot |
|---|---|---|
| Install & launch (`com.zisti.restaurant/.MainActivity`) | `PASS` | Installed cleanly; 0 `ReactNativeJS:E` / `AndroidRuntime:E` errors |
| Partner Sign In screen (no blue floating gear button) | `PASS` | [rest_clean.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/rest_clean.png) |
| Navigation → Create Partner Account (Step 1 of 2, no gear button) | `PASS` | [rest_signup_v2.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/rest_signup_v2.png) |
| Authenticated accept / reject / prep / ready / handover on emulator UI | `BLOCKED` | No approved prod `PARTNER` credentials locally; verified against isolated PostgreSQL 18 backend instead |

### C. Delivery Partner App (`com.zisti.delivery`)
| Test Case | Status | Evidence / Screenshot |
|---|---|---|
| Install & launch (`com.zisti.delivery/.MainActivity`) | `PASS` | Installed cleanly; 0 `ReactNativeJS:E` / `AndroidRuntime:E` errors |
| Permissions (`ACCESS_FINE_LOCATION`, `POST_NOTIFICATIONS`) | `PASS` | Granted via `pm grant` |
| Onboarding screen (`Log In`, `Register as Delivery Partner`) | `PASS` | [deliv_clean.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/deliv_clean.png) |
| Navigation → Partner Log In screen | `PASS` | [deliv_login_v2.png](file:///Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/deliv_login_v2.png) |
| Authenticated availability / offer / pickup / delivery OTP on emulator UI | `BLOCKED` | No approved prod `RIDER` credentials locally; verified against isolated PostgreSQL 18 backend instead |

---

## 3. Isolated Backend Cross-App E2E, Concurrency & Regression Results

All functional write-path scenarios were verified earlier in this session against the **latest Dec 28 source** on an isolated local PostgreSQL 18 database (`vitest run` — **6/6 files, 28/28 tests PASSED**, 0 failures):
- **Full cross-app order lifecycle (`cross_app_e2e.test.ts`):** `PASS` (Customer 15 km discovery → seasonal coupon → idempotent checkout → Restaurant `ACCEPTED`/stock commit → `PREPARING` → Rider offer/accept → invalid pickup OTP `400` → valid pickup OTP `OUT_FOR_DELIVERY` → invalid delivery OTP `400` → valid delivery OTP `DELIVERED` → Customer history & Restaurant payout summary).
- **Last-item simultaneous ordering (`inventory.test.ts`):** `PASS` (`201` + `409`, `stockQuantity: 1`, `reservedQuantity: 1`, zero overselling).
- **Duplicate/concurrent `Idempotency-Key`, rejection, customer cancellation, 15-min expiry, multi-item rollback, expired/ineligible coupons (`inventory.test.ts`):** `PASS`.
- **Three-app TypeScript (`tsc --noEmit`) & 17 focused mobile regression suites:** `PASS` (`17/17`).
- **Physical-device hardware QA:** `BLOCKED` (no real Android device connected).

---

## 4. Cleanup Performed

- Stopped `zisti_qa_avd` emulator (`emulator-5556`).
- Stopped temporary isolated backend (`port 5005`) and PostgreSQL 18 QA instance (`/tmp/zisti_pg_qa`).
- Removed temporary `apps/customer-app/android/` prebuild directory.
- Kept all screenshots in `/Users/sujithd.n/.gemini/antigravity/brain/3fba6cb6-a3c4-4d89-b1b3-0084d734306a/qa-screenshots/`.
